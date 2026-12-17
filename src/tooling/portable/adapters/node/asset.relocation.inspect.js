import { inspectPortableOutputPath } from '../../../../workspaces/path.portability.js';
import path from 'node:path';
import { lstat, readdir, readFile } from 'node:fs/promises';
import { stableFingerprintBytes, sha256Hex, utf8Bytes } from '../../../../export/package.bytes.js';
import { cleanRelative, projectPortableAssetRelocation } from '../../lineage/asset.relocation.projection.js';
import { projectAssetReferenceRebind } from '../../lineage/asset.reference-rebind.js';

import { LOCAL_REFERENCE_EXCLUDED_TREES as IGNORED, LOCAL_REFERENCE_MAX_TEXT_BYTES as MAX_TEXT_BYTES } from './workspace.referenceInventory.js';
const TEXT_EXT = new Set(['.md','.txt','.json','.jsonc','.js','.mjs','.cjs','.ts','.tsx','.jsx','.html','.htm','.css','.scss','.yaml','.yml','.xml','.svg','.toml','.sh','.ps1']);

/** Local-node inspection, not source/semantic authority: non-text references
 * cannot be inferred. The caller must explicitly accept this format boundary. */
export async function inspectPortableAssetRelocationWorkspace(input={}) {
  const findings=[];
  const root=typeof input.workspaceRoot==='string'&&path.isAbsolute(input.workspaceRoot)?path.resolve(input.workspaceRoot):'';
  const workspaceId=String(input.workspaceId||'').trim();
  const directory=cleanRelative(input.targetDirectory,true);
  const dimension=String(input.lineageDimension||'');
  const requested=Array.isArray(input.assetPaths)?input.assetPaths:[];
  if(!root||!workspaceId||!directory||!requested.length||requested.some(x=>!cleanRelative(x))) return blocked('asset-relocation.inspect.request-unqualified','Require an absolute workspaceRoot, Workspace identity, safe targetDirectory and explicit assetPaths.');
  const assets=[];
  const archive=new Map();
  async function visit(dir='') {
    const abs=dir?path.join(root,dir):root;
    for(const entry of (await readdir(abs,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))) {
      if (IGNORED.has(entry.name))continue;
      const relative=dir?`${dir}/${entry.name}`:entry.name;
      if (!cleanRelative(relative)) {findings.push(`unsafe-path:${relative}`);continue;}
      const stat=await lstat(path.join(root,relative));
      if(stat.isSymbolicLink()){findings.push(`symlink-outside-inventory:${relative}`);continue;}
      if(stat.isDirectory()){await visit(relative);continue;}
      if(!stat.isFile()){findings.push(`special-file:${relative}`);continue;}
      const ext=path.posix.extname(relative).toLowerCase();
      if(!TEXT_EXT.has(ext) && !requested.includes(relative)) continue; // Binary metadata cannot establish path-reference semantics.
      if(stat.size>MAX_TEXT_BYTES && !requested.includes(relative)){findings.push(`text-size-exceeded:${relative}`);continue;}
      archive.set(relative,await readFile(path.join(root,relative)));
    }
  }
  try {
    const rootStat=await lstat(root);
    if (!rootStat.isDirectory()||rootStat.isSymbolicLink())return blocked('asset-relocation.inspect.root-unsafe','Workspace root must be a physical directory.');
    await visit();
  } catch(error) {return blocked('asset-relocation.inspect.workspace-unreadable',String(error?.message||error));}
  const selected=new Set(requested);
  if(selected.size!==requested.length) findings.push('asset-path-duplicate');
  const targetDirectoryEntries=[...archive.keys()].filter(p=>path.posix.dirname(p)===directory);
  // Extra binary target entries must be enumerated without reading their bytes.
  try {
    const entries=await readdir(path.join(root,directory),{withFileTypes:true});
    for(const e of entries) {
      const p=path.posix.join(directory,e.name);
      if(!targetDirectoryEntries.includes(p)) targetDirectoryEntries.push(p);
    }
  }catch(error){if(error?.code!=='ENOENT')findings.push(`target-directory-unreadable:${error?.message||error}`);}
  const targetMap=new Map(requested.map(x=>[x,x]));
  const refs=new Map(requested.map(x=>[x,new Set()]));
  const referenceMaterials=[];
  for(const [relative,bytes] of archive) {
    if (selected.has(relative)) continue;
    const ext=path.posix.extname(relative).toLowerCase();
    if(!TEXT_EXT.has(ext))continue;
    let content;
    try {content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
    catch{findings.push(`invalid-utf8:${relative}`);continue;}
    if(!relative.endsWith('.md')) {
      // Ordinary prose mentioning a basename is not a filesystem reference.
      // A string literal that resolves to the exact asset from THIS source
      // directory is a possible reference and still blocks until qualified.
      if(requested.some(x=>hasResolvableNonMarkdownReference(content,relative,x)))findings.push(`non-markdown-reference-possible:${relative}`);
      continue;
    }
    const projected=projectAssetReferenceRebind({markdown:content,sourcePath:relative,assetPaths:targetMap});
    if(projected.findings.length) findings.push(...projected.findings);
    if(projected.refs.length){referenceMaterials.push({path:relative,markdown:content});for(const r of projected.refs) refs.get(r.assetPath)?.add(relative);}
  }
  for(const assetPath of requested){
    let bytes=archive.get(assetPath);
    if(!bytes) { try {
      const stat=await lstat(path.join(root,assetPath));
      if(!stat.isFile()||stat.isSymbolicLink())throw Error('unsafe-file');
      bytes=await readFile(path.join(root,assetPath));
    }catch { findings.push(`source-unavailable:${assetPath}`);continue; }}
    if(assetPath.endsWith('.trace.md')){findings.push(`artifact-not-binary:${assetPath}`);continue;}
    assets.push({path:assetPath,fingerprint:stableFingerprintBytes(bytes),sha256:sha256Hex(bytes),referencedBy:[...(refs.get(assetPath)||[])].sort()});
  }
  const scanEvidence={ mode:'local-workspace-supported-text-v1', scannedTextFiles:archive.size - assets.length, excludedTrees:[...IGNORED].sort(), boundary:'Checks all enumerated supported UTF-8 text and Markdown links; binary/proprietary metadata or arbitrary runtime references are not certified.' };
  if(findings.length)return blocked('asset-relocation.inspect.references-or-source-uncertain','Workspace inventory cannot be safely projected.',{findings,scanEvidence});
  const projected=projectPortableAssetRelocation({workspaceId,targetDirectory:directory,lineageDimension:dimension,assets,referenceMaterials,targetDirectoryEntries,artifactCreation:input.artifactCreation,representationCoverage:'complete',referenceCoverage:'complete',inspectionMode:scanEvidence.mode});
  if(projected.status==='ready') {
    const lengths=projected.changes.filter(c=>c.pathChanged||c.kind==='artifact-create').map(c=>inspectPortableOutputPath(c.toPath,{absolutePath:path.join(root,c.toPath),kind:'lineage'}));
    const blockedLengths=lengths.filter(x=>x.state==='blocked');
    if(blockedLengths.length)return blocked('portable.output-path.destination-unportable','No asset or artifact may be moved until every proposed destination fits the output budget.',{filenamePortability:blockedLengths,scanEvidence});
    const advice=lengths.filter(x=>x.state==='near-limit');
    if(advice.length)return Object.freeze({...projected,filenamePortability:advice,inspection:scanEvidence});
  }
  return Object.freeze({...projected,inspection:scanEvidence});
  function blocked(code,message,detail={}) {return Object.freeze({schema:'tiinex.portable.asset-relocation-workspace-inspection.v1',status:'blocked',executable:false,findings:[{severity:'error',code,message,...detail}],findingSummary:{error:1,warning:0,total:1}});}
}

/** Only potential resolvable path *tokens* block an asset relocation.
 * Filename substrings in unrelated tests do not establish reference edges.
 * A real non-Markdown edge remains fail-closed until a format-specific rebind
 * can prove it safe. */
export function hasResolvableNonMarkdownReference(content,sourcePath,assetPath) {
  return projectResolvableNonMarkdownReferences(content,sourcePath).has(assetPath);
}
export function projectResolvableNonMarkdownReferences(content,sourcePath) {
  const targets=new Set();
  const sourceDir=path.posix.dirname(sourcePath);
  const literals=/(?:["'`])((?:\\.|[^\\"'`\r\n]){1,1024})(?:["'`])/g;
  for (const match of String(content).matchAll(literals)) {
    let token=match[1].trim();
    if(!token || token.includes('\\') || /[{}<>]/.test(token) || /^[a-z][a-z0-9+.-]*:/i.test(token))continue;
    token=token.replace(/[?#].*$/,'');
    try {token=decodeURIComponent(token);} catch {continue;}
    targets.add(token.replace(/^\/+/,'') );
    if(!token.startsWith('/'))targets.add(path.posix.normalize(path.posix.join(sourceDir,token)));
  }
  return targets;
}
