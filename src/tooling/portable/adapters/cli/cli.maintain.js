import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { sha256Hex, utf8Bytes } from '../../../../export/package.bytes.js';
import { parseArtifactMarkdown } from '../../../../artifacts/artifact.parse.js';
import { buildArtifactCreationContract } from '../../../../schemas/creation.contracts.js';
import { qualifyCreationSchemaReferences } from '../../../../schemas/creation.schemaReferences.js';
import { historicalDeclaredSchemaReferenceAuthority } from '../../../../schemas/schema.reference.js';
import { projectPortableSchemaRegistryMaterial } from '../../schema/registry.material.js';
import { creationSchemaReferenceValidationContext } from '../../draft/draft.validation-context.js';
import { qualifyLocalCreationReferences, projectLocalCreationReferences } from './cli.local-creation-references.js';
import { qualifyReductionSourceContext } from '../../reduction/reduction.sourceContext.js';
import { runPortableOperation } from '../../operation.catalog.js';
import { projectLocalWorkspaceMaintenance } from '../../lineage/lineage.local-maintenance.js';
import { projectBodyReferenceCandidates } from '../../lineage/asset.reference-rebind.js';
import { cleanRelative } from '../../lineage/asset.relocation.projection.js';
import { inspectLocalWorkspaceReferenceInventory, referenceInventoryDigest, LOCAL_REFERENCE_MAX_TEXT_BYTES } from '../node/workspace.referenceInventory.js';
import { projectResolvableNonMarkdownReferences } from '../node/asset.relocation.inspect.js';
import { readAuthorSnapshot, commitQualifiedLocalChanges } from '../node/author.transaction.js';
import { inspectPendingLocalTransaction } from '../node/lineage.maintenance.transaction.js';
import { projectPortableCliOperation } from './cli.invocation.js';
import { qualifyCarrierReductionMaintenance } from './cli.reduction-maintain.js';
import { recoveryCarrierPaths } from '../node/reduction.carrier.js';

const STATE='.tiinex/continuation.json';
const BOUNDARY='Local maintenance preserving intended value (actor decision, not an automatic equivalence proof). Inspects exact supported UTF-8 files, local trace Parent closure and known link/path forms. Binary, dynamic, ignored private trees and other Workspaces are not certified. No status, Git, remote or semantic publication mutation. Deliberate loss of valuable historical detail requires the Reduction path, not this operation.';
const LOSS_BOUNDARY='Intentional context loss with a surviving qualified Reduction and exact available recovery carriers. Uses the existing destructive eligibility method and the same recoverable local maintenance transaction. Currentness/reissue evidence is an actor decision, not a lifecycle-status inference or publication claim. No remote or cross-Workspace mutation. Preserve the recovery carrier separately.';
const flagsAllowed=new Set(['reduction','recovery-carrier','workspace-id','request','remove','keep','reason','frontier','preflight','apply','expected-plan-sha256','max-text-bytes','compact','json','full','content-sources','content-roots']);
const hash=b=>sha256Hex(Buffer.isBuffer(b)?b:utf8Bytes(b));
const validPath=p=>typeof p==='string'&&cleanRelative(p)===p&&p.trim()===p&&!p.includes(':');
const keysOnly=(obj,allowed,label)=>{if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).some(k=>!allowed.includes(k)))throw Error(`portable.maintain.invalid-${label}`);};
const assertPath=(p,label)=>{if(!validPath(p))throw Error(`portable.maintain.invalid-${label}:${String(p)}`);return p;};
const readText=async file=>{if(typeof file!=='string'||!file.trim())throw Error('portable.maintain.draft-path-required');const bytes=await readFile(path.resolve(file)),text=bytes.toString('utf8');if(!Buffer.from(text,'utf8').equals(bytes))throw Error('portable.maintain.draft-not-lossless-utf8');return text;};

// A simple duplicate needs just its two paths. Larger coherent changes use
// an ordinary transient JSON request (not a durable Tiinex artifact/schema).
async function readRequest(flags,root){
  let input;
  if(Object.hasOwn(flags,'request')){
    if(['remove','keep','reason','frontier'].some(k=>Object.hasOwn(flags,k)))throw Error('portable.maintain.request-and-inline-conflict');
    if(typeof flags.request!=='string'||!flags.request.trim())throw Error('portable.maintain.invalid-request-path');
    const requestPath=path.resolve(flags.request);
    const rel=path.relative(root,requestPath);
    if(!rel||(!rel.startsWith(`..${path.sep}`)&&rel!=='..'&&!path.isAbsolute(rel)))throw Error('portable.maintain.request-outside-workspace-required');
    input=JSON.parse(await readText(requestPath));
  }else{
    if(!Object.hasOwn(flags,'remove'))throw Error('portable.maintain.request-or-remove-required');
    input={remove:[{path:flags.remove,...(Object.hasOwn(flags,'keep')?{keep:flags.keep}:{}),...(Object.hasOwn(flags,'reason')?{reason:flags.reason}:{})}],...(Object.hasOwn(flags,'frontier')?{frontier:flags.frontier}:{})};
  }
  keysOnly(input,['remove','revise','review','frontier',...(flags.reduction?['currentnessFacts']:[])],'request');
  const currentnessFacts=flags.reduction?input.currentnessFacts||[]:[];
  if(!Array.isArray(currentnessFacts))throw Error('portable.reduction.invalid-currentness-facts');
  for(const fact of currentnessFacts){keysOnly(fact,['target','state','qualification','currentness','basis','reissue'],'currentness-fact');assertPath(fact.target,'currentness-target');if(fact.reissue){keysOnly(fact.reissue,['survivingArtifact','mapping','basis','qualification'],'reissue');assertPath(fact.reissue.survivingArtifact,'reissue-owner');}}
  for(const key of ['remove','revise','review'])if(Object.hasOwn(input,key)&&!Array.isArray(input[key]))throw Error(`portable.maintain.invalid-${key}-list`);
  const remove=(input.remove||[]).map(r=>{
    keysOnly(r,['path','keep','reason'],'removal');assertPath(r.path,'removal-path');
    if(Object.hasOwn(r,'keep'))assertPath(r.keep,'retained-path');
    if(Object.hasOwn(r,'reason')&&(typeof r.reason!=='string'||!r.reason.trim()))throw Error('portable.maintain.removal-reason-empty');
    if(!r.keep&&!r.reason&&!flags.reduction)throw Error('portable.maintain.retained-owner-or-no-value-reason-required');
    return {path:r.path,...(r.keep?{keep:r.keep}:{}),...(r.reason?{reason:r.reason.trim()}:flags.reduction?{reason:'intentional context loss; see exact Reduction and currentness proof'}:{})};
  });
  const revise=[];
  for(const r of input.revise||[]){
    keysOnly(r,['path','body','text','parent'],'revision');assertPath(r.path,'revision-path');
    if(!['body','text','parent'].some(k=>Object.hasOwn(r,k))||Object.hasOwn(r,'text')&&(Object.hasOwn(r,'body')||Object.hasOwn(r,'parent')))throw Error('portable.maintain.revision-content-or-parent-required');
    if(Object.hasOwn(r,'parent')&&r.parent!==null)assertPath(r.parent,'parent-path');
    revise.push({path:r.path,...(Object.hasOwn(r,'body')?{body:await readText(r.body)}:{}),...(Object.hasOwn(r,'text')?{text:await readText(r.text)}:{}),...(Object.hasOwn(r,'parent')?{parent:r.parent}:{})});
  }
  const review=(input.review||[]).map(p=>assertPath(p,'review-path'));
  if(new Set(remove.map(r=>r.path)).size!==remove.length||new Set(revise.map(r=>r.path)).size!==revise.length||new Set(review).size!==review.length)throw Error('portable.maintain.duplicate-request-path');
  if(!remove.length&&!revise.length)throw Error('portable.maintain.no-change-requested');
  if(Object.hasOwn(input,'frontier')&&input.frontier!==null)assertPath(input.frontier,'frontier-path');
  return {remove:remove.sort((a,b)=>a.path.localeCompare(b.path)),revise:revise.sort((a,b)=>a.path.localeCompare(b.path)),review:review.sort(),...(Object.hasOwn(input,'frontier')?{frontier:input.frontier}:{}),...(flags.reduction?{currentnessFacts:currentnessFacts.sort((a,b)=>a.target.localeCompare(b.target))}:{})};
}

function projectContinuation(stateSnapshot, request, projection){
  let state={};
  if(stateSnapshot.bytes!==null){
    try{state=JSON.parse(stateSnapshot.bytes.toString('utf8'));}catch{throw Error('portable.maintain.continuation-unreadable');}
    if(!state||typeof state!=='object'||Array.isArray(state)||state.schema!=='tiinex.portable.ground-continuation-state.v1'||state.version!==1)throw Error('portable.maintain.continuation-unqualified');
  }
  const removed=new Set(request.remove.map(r=>r.path)), before=state.lastAuthoredPath||null;
  // No hidden rebind of formal Handoff and completion authority. Other exact
  // runtime pointers into the removed set require their dedicated operation.
  const check=(v,field)=>{
    if(typeof v==='string'&&(removed.has(v)||state.workspaceId&&v.startsWith(`${state.workspaceId}/`)&&removed.has(v.slice(state.workspaceId.length+1))))throw Error(`portable.maintain.active-continuation-reference:${field}:${v}`);
    if(v&&typeof v==='object')for(const [k,value] of Object.entries(v))check(value,`${field}.${k}`);
  };
  for(const [k,v] of Object.entries(state))if(k!=='lastAuthoredPath')check(v,k);
  let after=before,disposition='preserved';
  if(Object.hasOwn(request,'frontier')){after=request.frontier;disposition='explicit-frontier';}
  else if(removed.has(before)){after=null;disposition='cleared-removed-frontier';}
  if(after&&(!projection.original.has(after)||!projection.texts.has(after)||projection.afterByPath.get(after)?.state!=='healthy')){
    // Do not block unrelated maintenance because a pre-existing runtime hint
    // is stale. An explicitly chosen new frontier must qualify, however.
    if(Object.hasOwn(request,'frontier'))throw Error(`portable.maintain.explicit-frontier-unqualified:${after}`);
    if(!projection.texts.has(after)){after=null;disposition='cleared-stale-frontier';}
  }
  if(disposition==='preserved')return {receipt:{state:disposition,before,after},bytes:stateSnapshot.bytes};
  const next={...state,schema:'tiinex.portable.ground-continuation-state.v1',version:1};
  if(after){next.lastAuthoredPath=after;next.lastAuthoredSchemaId=parseArtifactMarkdown(projection.texts.get(after)).envelope.current.schema.id;}
  else{delete next.lastAuthoredPath;delete next.lastAuthoredSchemaId;}
  return {receipt:{state:disposition,before,after,nextParentChoice:after?'explicitly-selected-frontier':'choose an actual Parent or --no-parent; no semantic Parent inferred'},bytes:Buffer.from(`${JSON.stringify(next,null,2)}\n`,'utf8')};
}

async function qualifyChangedTraces(root,projection){
  const findings=[];
  // Only actual body/Parent changes need the full creation-schema audit and
  // staging path. Witness-only refreshes use the exact lineage projection,
  // preserving the original body/schema even for historical schema revisions.
  const material=projectPortableSchemaRegistryMaterial();
  const files=[];
  for(const [p,op] of projection.operations){
    if(!projection.original.has(p)||op.kind==='remove-representation'||op.kind==='parent-integrity-refresh')continue;
    const markdown=projection.texts.get(p), parsed=parseArtifactMarkdown(markdown), schemaId=parsed.envelope.current.schema.id;
    const transitionType=!parsed.envelope.parent.trace?'create-artifact':schemaId==='tiinex.evidence.v1'?'reference-record':'continue-from-record';
    const contract=buildArtifactCreationContract({schemaId,transitionType});
    const block=(code,detail={})=>findings.push({severity:'error',code:`portable.maintain.${code}`,path:p,...detail});
    if(contract.status!=='ready'){block('creation-contract-unqualified',{schemaId,findings:contract.findings});continue;}
    const references=qualifyCreationSchemaReferences(markdown,contract);
    if(references.state!=='qualified'){block('schema-reference-unqualified',{schemaId,findings:references.findings});continue;}
    if(schemaId==='tiinex.reduction.v1'){
      const reduced=qualifyReductionSourceContext(parsed.body.text);if(!reduced.qualified){block('reduction-source-context-unqualified',{findings:reduced.findings});continue;}
    }
    const local=await qualifyLocalCreationReferences({contract,markdown,workspaceRoot:root,artifactRelativePath:p});
    if(local.state!=='qualified'){block('local-schema-reference-unqualified',{findings:local.findings});continue;}
    const parent=parsed.envelope.parent;
    const parentRecord=parent.schema.id?{schemaReferenceAuthority:historicalDeclaredSchemaReferenceAuthority(parent.schema.id,parent.schema.target)}:null;
    const stage=await runPortableOperation('stage-draft',{...material,schemaReferenceAuthorities:creationSchemaReferenceValidationContext(contract,parentRecord),draft:{path:p,markdown,schemaId,sourceMode:'local-common-author',source:null}},{});
    if(stage.findingSummary?.counts?.error)block('candidate-stage-unqualified',{findings:(stage.findings||[]).filter(f=>f.severity==='error').map(f=>({code:f.code,message:f.message}))});
    files.push({path:p,content:markdown,sourceMode:'portable-node-local'});
  }
  if(files.length){
    const audit=await runPortableOperation('audit',{files,findings:[],sourceMode:'portable-node-local'},{});
    if(audit.findingSummary?.counts?.error)findings.push({severity:'error',code:'portable.maintain.candidate-audit-unqualified',findings:(audit.findings||[]).filter(f=>f.severity==='error').map(f=>({code:f.code,message:f.message,ref:f.ref}))});
  }
  return findings;
}

export async function runCommonMaintainCli(parsed={},runtime={},hooks={}){
  const flags=parsed.flags||{};
  if(parsed.positionals?.length!==1||typeof parsed.positionals[0]!=='string'||!parsed.positionals[0].trim())throw Error('portable.maintain.explicit-workspace-required');
  if(parsed.repeatedFlags?.length||Object.keys(flags).some(k=>!flagsAllowed.has(k)))throw Error('portable.maintain.unsupported-or-repeated-option');
  for(const k of ['apply','preflight'])if(Object.hasOwn(flags,k)&&flags[k]!==true)throw Error(`portable.maintain.boolean-required:${k}`);
  if(flags.apply&&flags.preflight)throw Error('portable.maintain.apply-and-preflight-conflict');
  if(Object.hasOwn(flags,'expected-plan-sha256')&&(!flags.apply||typeof flags['expected-plan-sha256']!=='string'||! /^[a-f0-9]{64}$/.test(flags['expected-plan-sha256'])))throw Error('portable.maintain.invalid-plan-binding');
  const root=path.resolve(parsed.positionals[0]);
  const reductionMode=['reduction','recovery-carrier','workspace-id'].some(k=>Object.hasOwn(flags,k));
  if(reductionMode){
    if(!['reduction','workspace-id','request'].every(k=>typeof flags[k]==='string'&&flags[k].trim()))throw Error('portable.reduction.reduction-carrier-workspace-request-required');
    recoveryCarrierPaths(flags['recovery-carrier']);
    assertPath(flags.reduction,'reduction-path');
  }
  const maxTextBytes=Object.hasOwn(flags,'max-text-bytes')?Number(flags['max-text-bytes']):LOCAL_REFERENCE_MAX_TEXT_BYTES;
  if(!Number.isSafeInteger(maxTextBytes)||maxTextBytes<=0)throw Error('portable.maintain.invalid-text-limit');
  const stateSnapshot=await readAuthorSnapshot(root,STATE);
  const pending=await inspectPendingLocalTransaction(root);
  if(pending)throw Error(`portable.maintain.pending-transaction:${pending}`);
  const request=await readRequest(flags,root);
  const scan=()=>inspectLocalWorkspaceReferenceInventory(root,{maxTextBytes});
  const inventory=await scan(), texts=new Map([...inventory.members].map(([p,x])=>[p,x.text]));
  const projection=projectLocalWorkspaceMaintenance({members:texts,request});
  const base={schema:'tiinex.portable.common-maintain.result.v1',operation:'maintain',workspaceRoot:root,boundary:reductionMode?LOSS_BOUNDARY:BOUNDARY,scope:{supportedTextFiles:inventory.members.size,unsupportedFileCount:inventory.unsupported.length,inventorySha256:inventory.digest,coverage:'supported-local-text-and-trace',...(flags.full?{unsupportedPaths:inventory.unsupported}:{}),excludedTrees:['.git','.tiinex','node_modules']},baselineFindings:projection.baselineFindings||[]};
  const blocked=(findings,extra={})=>({...base,...extra,status:'blocked',written:false,findings,nextAction:reductionMode?'Resolve the reported exact source, currentness, closure or local reference findings; do not delete the source manually. No files were written.':'Review the exact affected local owners and references. Use --request for a coherent revised body/Parent/removal set, naming only actually reviewed descendants. No files were written. Use the Reduction path if intended value will disappear.'});
  if(projection.status!=='ready')return blocked(projection.findings);
  // Quoted path literals in non-Markdown source (or code spans in Markdown)
  // are possible real references, not authority to redirect them silently.
  const rawFindings=[], removed=new Set(request.remove.map(r=>r.path)), contracts=new Map();
  if(removed.size)for(const [p,text] of projection.texts){
    for(const target of projectResolvableNonMarkdownReferences(text,p))if(removed.has(target))rawFindings.push({severity:'error',code:'portable.maintain.surviving-path-literal',path:p,target});
    const original=projection.original.get(p);
    if(!original)continue;
    const schemaId=original.parsed.envelope.current.schema.id;
    if(!contracts.has(schemaId))contracts.set(schemaId,buildArtifactCreationContract({schemaId}));
    for(const {field,reference} of projectLocalCreationReferences({contract:contracts.get(schemaId),markdown:text})){
      let decoded;try{decoded=decodeURIComponent(reference.split(/[?#]/u,1)[0]);}catch{continue;}
      if(!decoded||decoded.startsWith('/')||decoded.includes('\\'))continue;
      const target=path.posix.normalize(path.posix.join(path.posix.dirname(p),decoded));
      if(removed.has(target))rawFindings.push({severity:'error',code:'portable.maintain.surviving-schema-local-reference',path:p,target,field});
    }
  }
  if(rawFindings.length)return blocked(rawFindings);
  const qualification=await qualifyChangedTraces(root,projection);
  if(qualification.length)return blocked(qualification);
  const reductionQualification=reductionMode?await qualifyCarrierReductionMaintenance({root,flags,request,inventory,projection,runtime}):null;
  if(reductionQualification?.findings.length)return blocked(reductionQualification.findings,{...(reductionQualification.receipt?{reduction:reductionQualification.receipt}:{})});
  const continuation=projectContinuation(stateSnapshot,request,projection);
  const snapshots=[stateSnapshot],changes=[],rows=[],afterMembers=new Map(inventory.members);
  for(const [p,op] of [...projection.operations].sort(([a],[b])=>a.localeCompare(b))){
    const item=inventory.members.get(p),next=projection.texts.get(p),bytes=next===undefined?null:Buffer.from(next,'utf8');
    if(bytes!==null&&item.snapshot.bytes.equals(bytes))continue;
    snapshots.push(item.snapshot);changes.push({snapshot:item.snapshot,bytes});
    rows.push({path:p,...op,beforeSha256:item.sha256,afterSha256:bytes===null?null:hash(bytes)});
    if(bytes===null)afterMembers.delete(p);else afterMembers.set(p,{snapshot:item.snapshot,sha256:hash(bytes),text:next});
  }
  const oldStateHash=stateSnapshot.bytes===null?null:hash(stateSnapshot.bytes), newStateHash=continuation.bytes===null?null:hash(continuation.bytes);
  if(oldStateHash!==newStateHash)changes.push({snapshot:stateSnapshot,bytes:continuation.bytes,publishPhase:'state-published'});
  const afterScope=referenceInventoryDigest(afterMembers,inventory.unsupported);
  const identity={root,request,scope:inventory.digest,afterScope,oldStateHash,newStateHash,rows,...(reductionQualification?{reduction:reductionQualification.receipt.inputFingerprint,source:reductionQualification.receipt.sourceRecovery,recoveryDependencies:reductionQualification.receipt.recoveryDependencies}: {})};
  const planSha256=hash(JSON.stringify(identity));
  if(flags['expected-plan-sha256']&&flags['expected-plan-sha256']!==planSha256)throw Error('portable.maintain.plan-drift: rerun preflight; no write performed');
  const args=[root,...(flags.request?[ '--request',path.resolve(flags.request) ]:['--remove',flags.remove,...(flags.keep?['--keep',flags.keep]:[]),...(flags.reason?['--reason',flags.reason]:[]),...(flags.frontier?['--frontier',flags.frontier]:[])])];
  if(reductionMode)args.push('--reduction',flags.reduction,...recoveryCarrierPaths(flags['recovery-carrier']).flatMap(p=>['--recovery-carrier',p]),'--workspace-id',flags['workspace-id']);
  if(Object.hasOwn(flags,'max-text-bytes'))args.push('--max-text-bytes',String(maxTextBytes));
  for(const k of ['content-sources','content-roots'])if(flags[k])args.push('--'+k,flags[k]);
  const bodyReferences=projectBodyReferenceCandidates({members:[...texts].filter(([p])=>projection.texts.has(p)),targets:rows.filter(r=>r.bodyChanged||r.kind==='ordinary-markdown-revision').map(r=>r.path),max:flags.full?Infinity:20,coverage:'supported-surviving-local-markdown-preimages'});
  const receipt={...base,...(bodyReferences?{bodyReferences}:{}),status:flags.apply?'qualified':'qualified-preflight',written:Boolean(flags.apply&&changes.length),planSha256,changes:rows,summary:{removed:rows.filter(r=>r.afterSha256===null).length,revised:rows.filter(r=>r.afterSha256!==null).length,beforeTextFiles:inventory.members.size,afterTextFiles:afterMembers.size},continuation:continuation.receipt,...(reductionQualification?{reduction:{...reductionQualification.receipt,reductionAfterSha256:hash(projection.texts.get(flags.reduction))}}:{}),remainingFindings:projection.remainingFindings,findings:[]};
  // Distinguish an exact no-op from a real frontier-only update. The
  // existing apply affordance remains available for an explicit recheck.
  const noChangeAdvice='The selected local material and working continuation already match this request. No apply or new carrier is needed solely for this no-change result. Retain the current owners; continue actual remaining work or finish the adequate scope. This is not semantic acceptance.';
  if(!flags.apply)return {...receipt,apply:projectPortableCliOperation(runtime,'maintain',[...args,'--apply','--expected-plan-sha256',planSha256]),nextAction:!changes.length?noChangeAdvice:reductionMode?'Review the actual loss, exact currentness and surviving value. If justified, use apply; it requalifies the destructive eligibility and exact recovery dependencies together with the local pre/postimage. Keep the recovery carrier separately.':'Review the retained value and actual changes. If justified, use apply; it requalifies the exact preimage, postimage and local scope. No Reduction is required for value-preserving maintenance.'};
  await commitQualifiedLocalChanges({workspaceRoot:root,snapshots,changes,validateInputs:async()=>{
    if((await scan()).digest!==inventory.digest)throw Error('portable.maintain.inventory-drift');
    if(reductionQualification)await reductionQualification.recovery.assertStable();
  },validateOutputs:async()=>{
    if((await scan()).digest!==afterScope)throw Error('portable.maintain.postimage-scope-drift');
    if(reductionQualification)await reductionQualification.recovery.assertStable();
  },onPhase:hooks.onPhase});
  return {...receipt,nextAction:!changes.length?noChangeAdvice:reductionMode?'The qualified context-loss change set and runtime frontier were committed through the existing recoverable transaction. Retain the exact source carrier; use the surviving Reduction for active context and its recovery reads only when needed. No external acceptance or Task completion was inferred.':'Continue from the actual semantic owner. The complete selected local change set and runtime frontier were committed through the existing recoverable transaction. No external acceptance or semantic equivalence was inferred.'};
}
