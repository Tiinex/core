import path from 'node:path';
import { parseArtifactMarkdown, hasTiinexEnvelopeFirstLine } from '../../../artifacts/artifact.parse.js';
import { replaceQualifiedArtifactBody } from '../../../artifacts/artifact.bodyRevision.js';
import { canonicalC14nV2SelfState } from '../../../integrity/integrity.c14nV2.js';
import { C14N_V2_METHOD_ID } from '../../../integrity/integrity.methodReference.js';
import { classifyParentRecoveryReference, isQualifiedVersionStableParentRecoveryReference } from '../../../lineage/parentRecoveryReference.js';
import { cleanRelative } from './asset.relocation.projection.js';
import { inspectLocalMarkdownReferences } from './asset.reference-rebind.js';
import { inspectPortableLineageIntegrity } from './lineage.integrity.plan.js';
import { applyStructureAwareLineageMutation } from './lineage.integrity.apply.structure.js';
import { rewriteParentBinding } from './lineage.maintenance.projection.js';

// Single-Workspace semantic maintenance projection. The caller supplies real
// body drafts and decisions about retained value/Parent meaning. This is not
// Reduction eligibility, and it never declares arbitrary loss harmless.
export function projectLocalWorkspaceMaintenance({ members, request }) {
  const findings=[], original=new Map(), texts=new Map(members);
  const issue=(code,path,detail={})=>findings.push({severity:'error',code:`portable.maintain.${code}`,path,...detail});
  const parseTrace=(p,text)=>{
    // Outside the owned .topics surface, a trace-shaped fixture/example may
    // deliberately be incomplete. Keep its exact text in the reference
    // inventory; it is not editable semantic material. Malformed owned
    // traces remain a blocker, and valid traces still participate in closure.
    const unrecognized=()=>{if(p.startsWith('.topics/'))issue('unrecognized-trace',p);return null;};
    if(!hasTiinexEnvelopeFirstLine(text)) return unrecognized();
    const parsed=parseArtifactMarkdown(text);
    if(!parsed.envelope.current.schema.id.startsWith('tiinex.') || !parsed.envelope.current.createdAt || !parsed.body.title) return unrecognized();
    return {path:p,text,parsed,localParent:localParentPath(p,parsed),self:canonicalC14nV2SelfState(text).state};
  };
  for(const [p,text] of members)if(p.endsWith('.trace.md')){const a=parseTrace(p,text);if(a)original.set(p,a);}
  const removal=new Map(request.remove.map(x=>[x.path,x]));
  const revision=new Map(request.revise.map(x=>[x.path,x]));
  const reviewed=new Set(request.review);
  const isOwnedTrace=p=>p.startsWith('.topics/')&&p.endsWith('.trace.md');
  const editableTrace=p=>isOwnedTrace(p)&&original.has(p)&&original.get(p).self==='verified';
  // Formal handoff and schema/workspace authority paths are not a simple
  // body maintenance route. Use their actual dedicated owner workflows.
  const protectedTrace=p=>/^\.topics\/(?:\.schemas|\.workspaces)\//.test(p)||original.get(p)?.parsed.envelope.current.schema.id==='tiinex.handoff.v1';
  for(const row of removal.values()){
    const p=row.path;
    if(!editableTrace(p)||protectedTrace(p)) issue('removal-not-qualified-local-trace',p);
    if(revision.has(p)||reviewed.has(p))issue('conflicting-disposition',p);
    if(row.keep && (row.keep===p || removal.has(row.keep) || !editableTrace(row.keep)))issue('retained-owner-unqualified',p,{keep:row.keep});
  }
  for(const row of revision.values()){
    const p=row.path;
    if(removal.has(p))issue('conflicting-disposition',p);
    if(row.text!==undefined){
      if(!members.has(p)||p.endsWith('.trace.md')||!/(?:\.md|\.markdown)$/i.test(p)||hasTiinexEnvelopeFirstLine(members.get(p))||/^\.topics\/(?:\.schemas|\.workspaces)\//.test(p)||hasTiinexEnvelopeFirstLine(row.text))issue('ordinary-markdown-revision-unqualified',p);
      else texts.set(p,row.text);
      continue;
    }
    if(!editableTrace(p)||protectedTrace(p))issue('revision-not-qualified-local-trace',p);
    if(Object.hasOwn(row,'parent')&&row.parent!==null&&(row.parent===p||removal.has(row.parent)||!editableTrace(row.parent)))issue('replacement-parent-unqualified',p,{parent:row.parent});
  }
  for(const p of reviewed)if(!editableTrace(p)||removal.has(p))issue('review-path-unqualified',p);
  const inspect=values=>inspectPortableLineageIntegrity({files:[...values].filter(([p])=>original.has(p)).map(([p,content])=>({path:p,content,sourceMode:'portable-node-local'}))});
  const before=inspect(members), beforeByPath=new Map(before.artifacts.map(a=>[a.path,a]));
  for(const p of original.keys())if(!beforeByPath.has(p))issue('trace-not-indexed',p);
  // Existing unrelated issues are visible and do not become semantic approval.
  const baselineFindings=before.artifacts.filter(a=>a.state!=='healthy').map(a=>({path:a.path,state:a.state}));
  if(findings.length)return {status:'blocked',findings,baselineFindings};

  // The actual inspector resolution also covers historical local encodings.
  // Refuse to strand one even when it cannot be rewritten by the simple path.
  for(const [p,a] of original){
    const resolved=beforeByPath.get(p)?.exactParent.path;
    if(resolved&&original.has(resolved)&&!externalPinnedParent(a.parsed)&&!a.localParent)a.localParent=resolved;
  }
  const desiredParent=new Map();
  for(const [p,a] of original){
    if(removal.has(p)){texts.delete(p);continue;}
    const r=revision.get(p);
    desiredParent.set(p,r&&Object.hasOwn(r,'parent')?r.parent:a.localParent);
    if(a.localParent && removal.has(a.localParent) && !(r&&Object.hasOwn(r,'parent'))){
      issue('surviving-child-needs-parent-decision',p,{removedParent:a.localParent,candidateParent:removal.get(a.localParent).keep||null});
    }
  }
  if(findings.length)return {status:'blocked',findings,baselineFindings};

  // Only the affected local closure is considered for rewriting; unrelated
  // pre-existing cycles, external links and diagnostics are not repaired.
  const children=new Map();
  for(const [p,parent] of desiredParent)if(parent){const list=children.get(parent)||[];list.push(p);children.set(parent,list);}
  const affected=new Set([...revision.keys()].filter(p=>original.has(p))), queue=[...affected,...removal.keys()];
  for(let i=0;i<queue.length;i++)for(const child of children.get(queue[i])||[])if(!affected.has(child)){affected.add(child);queue.push(child);}
  const finalized=new Set(), visiting=new Set();
  const operations=new Map();
  function finalize(p){
    if(!affected.has(p)||finalized.has(p))return texts.get(p);
    if(visiting.has(p)){issue('parent-cycle',p);return null;}
    visiting.add(p);
    const old=original.get(p), r=revision.get(p), parent=desiredParent.get(p), parentChanged=Boolean(r&&Object.hasOwn(r,'parent')&&r.parent!==old.localParent);
    let markdown=old.text, parentText;
    if(parent){parentText=finalize(parent);if(!parentText){issue('parent-unavailable-in-result',p,{parent});visiting.delete(p);return null;}}
    try{
      if(old.self!=='verified')throw Error('preimage-self-unqualified');
      if(r?.body!==undefined)markdown=replaceQualifiedArtifactBody(old.parsed,r.body);
      const parentBytesChanged=Boolean(parent&&parentText!==original.get(parent)?.text);
      if(parentChanged){
        if(!canonicalLocalParent(old))throw Error('existing-parent-not-canonical-local-or-root');
        const rewritten=rewriteParentBinding(markdown,p,parent?{path:parent,markdown:parentText}:null,{preservePrimaryMethodReference:true});
        if(!rewritten.ok)throw Error(rewritten.reason);
        assertParentOnlyChange(markdown,rewritten.markdown);
        markdown=rewritten.markdown;
      }else if(parentBytesChanged){
        if(!canonicalLocalParent(old))throw Error('local-parent-witness-not-canonical');
        const digest=canonicalC14nV2SelfState(parentText);
        if(digest.state!=='verified')throw Error('changed-parent-self-unqualified');
        const rewritten=applyStructureAwareLineageMutation({markdown,target:old.parsed.envelope.parent.trace,digest:digest.declaredValue,parentPath:parent});
        if(!rewritten.ok)throw Error(rewritten.blockers.join(','));
        markdown=rewritten.markdown;
      }
      if(markdown!==old.text){
        if(!editableTrace(p)||protectedTrace(p))throw Error('affected-trace-outside-simple-maintenance');
        if(!r&&!reviewed.has(p))issue('descendant-semantic-review-required',p,{parent});
        const parsed=parseArtifactMarkdown(markdown);
        if(canonicalC14nV2SelfState(markdown).state!=='verified'||JSON.stringify(parsed.envelope.current)!==JSON.stringify(old.parsed.envelope.current))throw Error('postimage-current-or-self-unqualified');
        operations.set(p,{kind:r?.body!==undefined?'body-revision':parentChanged?'parent-rebind':'parent-integrity-refresh',parentBefore:old.localParent,parentAfter:parent,bodyChanged:parsed.body.text!==old.parsed.body.text});
      }
      texts.set(p,markdown);finalized.add(p);
      return markdown;
    }catch(error){issue('trace-maintenance-unqualified',p,{reason:String(error.message||error)});return null;}
    finally{visiting.delete(p);}
  }
  for(const p of affected)finalize(p);
  for(const [p,r] of revision)if(r.text!==undefined&&texts.get(p)!==members.get(p))operations.set(p,{kind:'ordinary-markdown-revision'});
  for(const [p,r] of removal)operations.set(p,{kind:'remove-representation',keep:r.keep||null,reason:r.reason||'',sameBody:r.keep?original.get(p)?.parsed.body.text===parseArtifactMarkdown(texts.get(r.keep)||'').body.text:false});

  const after=inspect(texts), afterByPath=new Map(after.artifacts.map(a=>[a.path,a]));
  for(const [p,a] of original){
    if(removal.has(p))continue;
    const b=beforeByPath.get(p), next=afterByPath.get(p);
    if(!next){issue('surviving-trace-not-indexed',p);continue;}
    const changed=texts.get(p)!==a.text;
    if(next.state!=='healthy'){
      const preservedExternal=changed&&b.state==='parent-unresolved'&&externalPinnedParent(a.parsed)&&sameParentWitness(a.parsed,parseArtifactMarkdown(texts.get(p)))&&next.state===b.state&&next.childSelf.state==='verified';
      if((changed&&!preservedExternal)||next.state!==b.state)issue('result-lineage-unqualified',p,{before:b.state,after:next.state});
    }
    if(changed&&desiredParent.get(p)&&next.exactParent.path!==desiredParent.get(p))issue('result-parent-identity-drift',p,{expected:desiredParent.get(p),actual:next.exactParent.path});
    if(!changed&&b.exactParent.path!==next.exactParent.path)issue('unreviewed-parent-resolution-drift',p,{before:b.exactParent.path,after:next.exactParent.path});
  }
  for(const row of removal.values())if(row.keep&&afterByPath.get(row.keep)?.state!=='healthy'&&!(afterByPath.get(row.keep)?.state==='parent-unresolved'&&afterByPath.get(row.keep)?.childSelf.state==='verified'&&externalPinnedParent(original.get(row.keep)?.parsed)))issue('retained-owner-lineage-unqualified',row.path,{keep:row.keep});

  // Known local references must not be stranded by removal. Check all
  // supported text, not just descendants or currently registered artifacts.
  // Explicit body/text revisions are the actor's choice of new meaning.
  for(const [p,text] of texts){
    const refs=inspectLocalMarkdownReferences({markdown:text,sourcePath:p});
    for(const ref of refs)if(removal.has(ref.target))issue('surviving-local-reference',p,{target:ref.target,locator:ref.locator,kind:ref.kind});
    if(text!==members.get(p)){
      const oldRefs=new Set(inspectLocalMarkdownReferences({markdown:members.get(p),sourcePath:p}).map(r=>r.target));
      for(const ref of refs)if(ref.target.endsWith('.trace.md')&&!texts.has(ref.target)&&!oldRefs.has(ref.target))issue('new-local-trace-reference-unresolved',p,{target:ref.target,locator:ref.locator});
    }
  }
  const deduped=[...new Map(findings.map(f=>[JSON.stringify(f),f])).values()];
  return {status:deduped.length?'blocked':'ready',findings:deduped,baselineFindings,remainingFindings:after.artifacts.filter(a=>a.state!=='healthy').map(a=>({path:a.path,state:a.state})),texts,operations,original,afterByPath};
}

function localParentPath(p,parsed){
  const raw=parsed.envelope.parent.trace;
  if(classifyParentRecoveryReference(raw).kind!=='local-relative'||!raw||/^[\\/]|[?#%\u0000-\u001f]/.test(raw)||raw.includes('\\'))return null;
  return cleanRelative(path.posix.normalize(path.posix.join(path.posix.dirname(p),raw)))||null;
}
function externalPinnedParent(parsed){return Boolean(parsed&&isQualifiedVersionStableParentRecoveryReference(parsed.envelope.parent.trace));}
function sameParentWitness(a,b){return JSON.stringify(a.envelope.parent)===JSON.stringify(b.envelope.parent)&&JSON.stringify(a.integrity.entries.filter(x=>x.towards!=='self'))===JSON.stringify(b.integrity.entries.filter(x=>x.towards!=='self'));}
function canonicalLocalParent(old){
  const {parsed,localParent}=old,parent=parsed.envelope.parent;
  const entries=parsed.integrity.entries.filter(x=>x.method===C14N_V2_METHOD_ID&&x.towards!=='self');
  const envelope=parsed.markdown.split(/^---\s*$/m,1)[0];
  const block=/^- Parent\s*\n([\s\S]*?)(?=^- |$(?![\s\S]))/m.exec(envelope);
  if(!localParent)return !block&&!parent.trace&&!parent.schema.id&&!parent.origin&&entries.length===0;
  if(parsed.integrity.entries.some(x=>x.towards===parent.trace&&x.method!==C14N_V2_METHOD_ID))return false;
  if(!block||parent.boundary||parent.originEntries.length!==1||parent.originEntries[0].target!==parent.trace||entries.length!==1||entries[0].towards!==parent.trace)return false;
  // A reparenting decision may replace the ordinary local witness, never an
  // unrecognized historical Parent annotation or extra integrity entry.
  return block[1].split('\n').filter(l=>l.trim()).every(l=>/^  - (?:Parent Schema:|Created At:|Trace:|Origin:)/.test(l)||/^    - \[relative\]\([^)]+\)\s*$/.test(l));
}
function withoutParent(markdown){return markdown.split(/^---\s*$/m,1)[0].replace(/^- Parent\s*\n[\s\S]*?(?=^- |$(?![\s\S]))/m,'').trimEnd();}
function assertParentOnlyChange(before,after){
  const a=parseArtifactMarkdown(before),b=parseArtifactMarkdown(after);
  const siblings=p=>p.integrity.entries.filter(x=>x.towards!=='self'&&x.method!==C14N_V2_METHOD_ID).map(x=>x.raw);
  if(withoutParent(a.markdown)!==withoutParent(b.markdown)||a.body.text!==b.body.text||JSON.stringify(siblings(a))!==JSON.stringify(siblings(b)))throw Error('parent-rebind-representation-drift');
}
