import path from 'node:path';
import { parseArtifactMarkdown } from '../../../artifacts/artifact.parse.js';
import { stableFingerprintBytes, utf8Bytes } from '../../../export/package.bytes.js';
import { canonicalC14nV2SelfState, sealC14nV2Self } from '../../../integrity/integrity.c14nV2.js';

// Deliberately narrow: only local Markdown inline link destinations can be
// rebound. HTML, code, raw filename mentions, URI schemes and uncertain link
// syntax fail closed rather than being silently left behind.
export function projectAssetReferenceRebind({ markdown, sourcePath, assetPaths }) {
  const text = String(markdown || '');
  const replacements = new Map();
  const findings = [];
  const refs = [];
  const pattern = /!?\[[^\]\r\n]*\]\((<[^>\r\n]*>|(?:\\.|[^)\r\n])*)\)/g;
  for (const match of text.matchAll(pattern)) {
    const link = match[1];
    const wrapped = link.startsWith('<') && link.endsWith('>');
    const body = wrapped ? link.slice(1,-1) : link;
    const [locator,suffix=''] = splitSuffix(body);
    if (!locator || /^(?:[a-z][a-z0-9+.-]*:|\/|\/\/)/i.test(locator)) continue;
    let decoded;
    try { decoded = decodeURIComponent(locator); }
    catch { findings.push(`reference-decode:${sourcePath}`); continue; }
    if (decoded.includes('\\') || decoded.includes('\0')) { findings.push(`reference-unsafe:${sourcePath}`); continue; }
    const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(sourcePath),decoded));
    const destination = assetPaths.get(resolved);
    if (!destination) continue;
    const relative = path.posix.relative(path.posix.dirname(sourcePath), destination) || path.posix.basename(destination);
    // Keep escaped URL representation and any explicit fragment/query.
    const replacement = encodeURI(relative).replace(/#/g,'%23').replace(/\?/g,'%3F') + suffix;
    replacements.set(match.index, { from: match[0], to: match[0].replace(link, wrapped ? `<${replacement}>` : replacement), resolved });
    refs.push(Object.freeze({ assetPath:resolved, sourcePath, before:body, after:replacement }));
  }
  let rebuilt = '', cursor = 0;
  for (const [index, replacement] of [...replacements].sort(([a],[b]) => a-b)) {
    rebuilt += text.slice(cursor,index)+replacement.to;cursor=index+replacement.from.length;
  }
  rebuilt += text.slice(cursor);
  const scrubbed = [...replacements].sort(([a],[b])=>b-a).reduce((s,[index,v])=>s.slice(0,index)+(' '.repeat(v.from.length))+s.slice(index+v.from.length),text);
  // Ambiguous unparsed references must be accounted for by the operator.
  for (const oldPath of assetPaths.keys()) {
    const basename = path.posix.basename(oldPath);
    if (scrubbed.includes(oldPath) || scrubbed.includes(basename) || scrubbed.includes(encodeURI(basename))) {
      findings.push(`reference-unqualified:${sourcePath}:${oldPath}`);
    }
  }
  if (refs.length && sourcePath.endsWith('.trace.md')) {
    if (canonicalC14nV2SelfState(text).state !== 'verified') findings.push(`reference-self-unqualified:${sourcePath}`);
    else if (!findings.length) {
      const sealed = sealC14nV2Self(rebuilt);
      if (sealed.state !== 'sealed' || canonicalC14nV2SelfState(sealed.markdown).state !== 'verified') findings.push(`reference-seal-unqualified:${sourcePath}`);
      else rebuilt = sealed.markdown;
    }
  }
  return Object.freeze({status:findings.length?'blocked':'ready', sourcePath, markdown:rebuilt, refs:Object.freeze(refs), findings:Object.freeze(findings), beforeFingerprint:stableFingerprintBytes(utf8Bytes(text)), afterFingerprint:stableFingerprintBytes(utf8Bytes(rebuilt))});
}
function splitSuffix(s) { const index=s.search(/[?#]/);return index<0?[s]:[s.slice(0,index),s.slice(index)]; }

// A read-only local-reference projection for maintenance. Inline destinations,
// reference definitions and HTML href/src are recognized without attempting to
// rewrite a body or infer semantic equivalence. Repository-root spellings are
// possible local references, not published authority. External URLs are never
// rebound or treated as live local dependencies.
export function inspectLocalMarkdownReferences({markdown='', sourcePath=''}) {
  const text=String(markdown), refs=[];
  const add=(raw,kind)=>{
    const token=String(raw).trim().replace(/^<|>$/g,'');
    if(!token || token.startsWith('#') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(token) || token.includes('::'))return;
    let decoded;
    try{decoded=decodeURIComponent(splitSuffix(token)[0]);}catch{return;}
    if(!decoded || /[\\\u0000-\u001f]/.test(decoded))return;
    const relative=decoded.startsWith('/')?decoded.slice(1):path.posix.normalize(path.posix.join(path.posix.dirname(sourcePath),decoded));
    if(relative && relative!=='..' && !relative.startsWith('../'))refs.push({target:relative,locator:token,kind});
    if(decoded.startsWith('.topics/') && decoded!==relative)refs.push({target:path.posix.normalize(decoded),locator:token,kind:'possible-workspace-root'});
  };
  // Match plain or angle-wrapped destinations, with optional link title.
  for(const m of text.matchAll(/!?\[[^\]\r\n]*\]\(\s*(<[^>\r\n]+>|[^\s)\r\n]+)(?:\s+(?:"[^"\r\n]*"|'[^'\r\n]*'|\([^()\r\n]*\)))?\s*\)/g))add(m[1],'inline-markdown');
  for(const m of text.matchAll(/^ {0,3}\[[^\]\r\n]+\]:\s*(<[^>\r\n]+>|[^\s\r\n]+)(?:\s+.*)?$/gm))add(m[1],'markdown-definition');
  for(const m of text.matchAll(/\b(?:href|src)\s*=\s*(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^\s>]+))/gi))add(m[1]||m[2]||m[3],'html-attribute');
  return refs;
}

// Navigation candidates only: ordinary body links may express use, history,
// comparison or context rather than a formal Parent or semantic dependency.
// Do not include envelope/integrity witnesses as a second review obligation.
export function projectBodyReferenceCandidates({ members, targets, max=20, coverage }) {
  const selected=new Set(targets), rows=[];
  if(!selected.size)return null;
  for(const [sourcePath,content] of members){
    if(!/\.(?:md|markdown)$/i.test(sourcePath))continue;
    const markdown=sourcePath.endsWith('.trace.md')?parseArtifactMarkdown(content).body.text:content;
    const refs=inspectLocalMarkdownReferences({markdown,sourcePath});
    const matches=new Map();
    for(const ref of refs){
      if(ref.target===sourcePath || !selected.has(ref.target))continue;
      if(!matches.has(ref.target))matches.set(ref.target,{target:ref.target,locator:ref.locator,kind:ref.kind});
    }
    if(matches.size)rows.push({path:sourcePath,targets:[...matches.values()].sort((a,b)=>a.target.localeCompare(b.target))});
  }
  rows.sort((a,b)=>a.path.localeCompare(b.path));
  return {coverage,candidateCount:rows.length,candidates:rows.slice(0,max),detailTruncated:rows.length>max,boundary:'Ordinary local Markdown body-reference candidates, not Parent closure, mandatory review, or complete dependency coverage. Inspect relevant actual meaning; a historical reference may need no change, and unlinked or external dependencies can still matter. No automatic rebind or write.'};
}
