import path from 'node:path';
import { canonicalCarrierFilename } from '../../handoff/carrierTransportFilename.js';
import { inspectLocalWorkspaceReferenceInventory,LOCAL_REFERENCE_MAX_TEXT_BYTES } from '../node/workspace.referenceInventory.js';
import { readReductionRecoveryCarriers } from '../node/reduction.carrier.js';
import { inspectPortableLineageIntegrity } from '../../lineage/lineage.integrity.plan.js';
import { normalizePortableInput } from '../../input/portable.input.js';
import { projectReductionComposition } from '../../reduction/reduction.composition.js';
import { qualifyReductionSourceContext } from '../../reduction/reduction.sourceContext.js';
import { qualifyRecord,qualifyReductionRecord,sectionText } from '../../reduction/reduction.shared.js';
import { isDiscoveryWorkLeafEligible } from '../../../../workspaces/workspace.materialRole.js';
import { isQualifiedVersionStableParentRecoveryReference,classifyParentRecoveryReference } from '../../../../lineage/parentRecoveryReference.js';
import { projectPortableCliOperation } from './cli.invocation.js';
import { inspectLocalMarkdownReferences } from '../../lineage/asset.reference-rebind.js';
import { cleanRelative } from '../../lineage/asset.relocation.projection.js';

const flagsAllowed=new Set(['recovery-carrier','workspace-id','retire-lineage','candidate','candidates','reduction','view','max-text-bytes','compact','json','full','content-sources','content-roots']);
const exactPath=p=>typeof p==='string'&&cleanRelative(p)===p&&p.startsWith('.topics/')&&p.endsWith('.trace.md');
const operation=(runtime,command,args)=>projectPortableCliOperation(runtime,command,args);
export function projectReductionRecoveryReads(source,recovery,runtime,composition){
  const immediate=source.carrierSources.map(s=>({carrier:s.carrier,workspace:s.workspace,path:s.path,locator:s.locator,digest:s.integrity.value}));
  const nested=(composition?.nodes||[]).filter(n=>n.nodeId!==composition.currentReduction?.nodeId&&n.recovery?.provider==='handoff-carrier'&&n.recovery.contentQualified).map(n=>n.recovery);
  const selected=new Map([...immediate,...nested].map(s=>[s.locator,s]));
  return [...selected.values()].map(s=>{
    const r=recovery.forSource(s);
    return {path:s.path,locator:s.locator,sha256:s.digest,read:operation(runtime,'discover-carrier-frontier',[r.identity.carrier,'--view','focus','--focus',`${s.workspace}/${s.path}`,'--read-content','--expected-sha256',s.digest,'--expected-archive-sha256',r.identity.archiveSha256]).invocation};
  });
}

// Read-only carrier-backed entry into the existing Reduction capability.
// This projects facts/coordinates and incomplete review inputs, not a
// declaration that a selected work area is finished or may be deleted.
export async function runCarrierReductionPreflightCli(parsed={},runtime={}){
  const f=parsed.flags||{};
  const retainedOnly=f.view==='retained';
  if(parsed.positionals?.length!==1||parsed.repeatedFlags?.length||Object.keys(f).some(k=>!flagsAllowed.has(k))||f.view!==undefined&&!retainedOnly||retainedOnly&&(!f.reduction||f['recovery-carrier']!==undefined||f['workspace-id']!==undefined)||!retainedOnly&&(f['recovery-carrier']===undefined||typeof f['workspace-id']!=='string'||!f['workspace-id'].trim()))throw Error('portable.reduction.invalid-carrier-preflight-options');
  if([f['retire-lineage'],f.candidate,f.candidates,f.reduction].filter(v=>v!==undefined).length!==1)throw Error('portable.reduction.select-exact-lineage-candidates-or-reduction');
  const root=path.resolve(parsed.positionals[0]),maxTextBytes=f['max-text-bytes']===undefined?LOCAL_REFERENCE_MAX_TEXT_BYTES:Number(f['max-text-bytes']);
  if(!Number.isSafeInteger(maxTextBytes)||maxTextBytes<1)throw Error('portable.reduction.invalid-text-limit');
  const inventory=await inspectLocalWorkspaceReferenceInventory(root,{maxTextBytes});
  const files=[...inventory.members].filter(([p])=>p.endsWith('.trace.md')).map(([p,v])=>({path:p,content:v.text,sourceMode:'portable-node-local'}));
  const material=normalizePortableInput({files}),records=material.records,byPath=new Map(records.map(r=>[r.path,r]));
  const inspected=inspectPortableLineageIntegrity({files}),health=new Map(inspected.artifacts.map(a=>[a.path,a]));
  const base={schema:'tiinex.portable.carrier-reduction-preflight.v1',operation:'reduction-preflight',workspaceRoot:root,inventorySha256:inventory.digest,written:false,boundary:'Read-only. Exact actual source and local topology, not completion, currentness, permission, semantic disposition or deletion approval. No status inference.'};
  const findings=[],issue=(code,path,extra={})=>findings.push({severity:'error',code:`portable.reduction.${code}`,path,...extra});
  const blocked=(extra={})=>({...base,...extra,status:'blocked',findings});
  if(retainedOnly){
    const p=f.reduction,record=byPath.get(p);
    if(!exactPath(p)||!record||record.schemaId!=='tiinex.reduction.v1'||health.get(p)?.state!=='healthy'||!qualifyReductionRecord(record,records).qualified){issue('retained-reduction-unqualified',p);return blocked();}
    const source=qualifyReductionSourceContext(record.markdown);
    const carriers=[...new Map(source.carrierSources.map(s=>[`${s.carrier}::${s.workspace}`,{carrier:s.carrier,workspaceId:s.workspace}])).values()];
    const fullCarry=sectionText(record.markdown,'Carry-Forward State');
    const activeCarry=fullCarry.split(/^###\s+Reduced Leaves\s*\/\s*Expansion Boundary\s*$/im)[0].trim();
    const recoveryPlan=source.qualified&&source.sourceCount===source.carrierSources.length&&carriers.length&&new Set(carriers.map(c=>c.workspaceId)).size===1?operation(runtime,'reduction-preflight',[root,'--reduction',p,...carriers.flatMap(c=>['--recovery-carrier',`<path-to-${c.carrier}>`]),'--workspace-id',carriers[0].workspaceId]):null;
    return {...base,status:'retained-qualified',reduction:p,destructiveEligible:false,carryForward:activeCarry,lossAndUncertainty:sectionText(record.markdown,'Loss And Uncertainty'),validation:sectionText(record.markdown,'Validation'),historicalRecovery:{state:'not-read-not-verified',declaredSourceCount:source.sourceCount,dependencyBoundary:'Direct declarations only; nested Reductions may require additional exact historical carriers.',sourceContextSyntax:source.qualified?'qualified':'unresolved',carriers,...(source.qualified?{}:{findings:source.findings}),...(recoveryPlan?{verifyAndExpand:recoveryPlan}:{}),...(f.full?{declaredSourceContext:sectionText(record.markdown,'Source Context'),fullCarryForward:fullCarry}:{})},findings:[],nextAction:'Use the retained state within its declared limits. No historical carrier or repository was read, and historical recovery is not certified. Expand the exact source only if needed. Local qualification does not prove semantic completion or availability of omitted history.'};
  }
  let recovery;
  try{recovery=await readReductionRecoveryCarriers({carriers:f['recovery-carrier'],workspaceId:f['workspace-id'],workspaceRoot:root});}
  catch(e){issue('recovery-unqualified','',{reason:String(e.message||e)});return blocked();}
  const selectedSource={...(recovery.recoveries.length===1?{sourceRecovery:recovery.identities[0]}:{}),sourceRecoveries:recovery.identities};
  for(const r of recovery.recoveries)if(inventory.members.get(r.identity.workspaceTarget)?.sha256!==r.members.get(r.identity.workspaceTarget)?.sha256){issue('workspace-identity-differs-from-recovery',r.identity.workspaceTarget);return blocked(selectedSource);}
  if(f.reduction!==undefined){
    const p=f.reduction,record=byPath.get(p);
    if(!exactPath(p)||!record||record.schemaId!=='tiinex.reduction.v1'||health.get(p)?.state!=='healthy'){issue('retained-reduction-unqualified',p);return blocked(selectedSource);}
    const source=qualifyReductionSourceContext(record.markdown);
    if(!source.qualified||source.sourceCount!==source.carrierSources.length){issue('exact-carrier-only-source-context-required',p,{details:source.findings});return blocked(selectedSource);}
    for(const s of source.carrierSources)if(!recovery.verifies(s))issue('declared-carrier-member-unverified',s.path,{locator:s.locator});
    if(findings.length)return blocked(selectedSource);
    const composition=projectReductionComposition({reduction:p,carrierRecords:recovery.records,immutableSources:recovery.immutableSources},material);
    if(!['qualified','qualified-with-known-loss'].includes(composition.state)){issue('reduction-composition-unqualified',p,{state:composition.state,missingEvidence:composition.missingEvidence,blockers:composition.blockers,ambiguities:composition.ambiguities});return blocked({...selectedSource,...(f.full?{composition}:{})});}
    await recovery.assertStable();
    return {...base,...selectedSource,status:'projection-qualified',destructiveEligible:false,reduction:p,compositionState:composition.state,carryForward:composition.carryForward,lossAndUncertainty:composition.lossAndUncertainty,recoveryReads:projectReductionRecoveryReads(source,recovery,runtime,composition),...(f.full?{composition}:{}),findings:[],nextAction:'Use the surviving carry-forward state within its limits; expand only the needed exact historical member. The exact recovery dependencies must remain available. No deletion was requested.'};
  }
  // Drafting a new local retirement uses a single exact current source
  // checkpoint; nested recovery inputs are supplied for verification/apply.
  if(recovery.recoveries.length!==1){issue('draft-requires-single-source-checkpoint','');return blocked(selectedSource);}
  const primary=recovery.recoveries[0],{identity,members}=primary;
  const locatorFor=p=>`${canonicalCarrierFilename(path.basename(identity.carrier))}::${identity.workspaceId}::${p}`;
  // Use actual local declared Parent links and inspect their qualification.
  // No lineage inference from directory layout or filename ancestry.
  const parents=new Map(),children=new Map(),unknownParents=new Set();
  for(const record of records){
    const p=record.path,raw=record.trace;
    if(!raw&&!record.parentSchemaId&&!record.origin)continue;
    if(isQualifiedVersionStableParentRecoveryReference(raw)){unknownParents.add(p);continue;}
    let target=health.get(p)?.exactParent?.path;
    if(!target&&classifyParentRecoveryReference(raw).kind==='local-relative')target=path.posix.normalize(path.posix.join(path.posix.dirname(p),raw));
    if(!target||!byPath.has(target)){unknownParents.add(p);continue;}
    parents.set(p,target);const list=children.get(target)||[];list.push(p);children.set(target,list);
  }
  let selected;
  if(f['retire-lineage']!==undefined){
    const focus=f['retire-lineage'];if(!exactPath(focus)||!byPath.has(focus)){issue('retirement-root-not-exact-local-trace',focus);return blocked(selectedSource);}
    selected=new Set([focus]);const q=[focus];for(let i=0;i<q.length;i++)for(const child of children.get(q[i])||[])if(!selected.has(child)){selected.add(child);q.push(child);}
  }else{
    const raw=f.candidate??f.candidates;if(typeof raw!=='string')throw Error('portable.reduction.exact-candidates-required');
    const list=raw.split(',').map(p=>p.trim());if(!list.length||list.some(p=>!exactPath(p))||new Set(list).size!==list.length)throw Error('portable.reduction.exact-candidates-required');selected=new Set(list);
  }
  const candidates=[...selected].sort(),sourceRows=[];
  const validateMember=p=>{
    const r=byPath.get(p);
    if(!r||!isDiscoveryWorkLeafEligible(r)||!qualifyRecord(r).qualified||health.get(p)?.state!=='healthy'||/^\.topics\/(?:\.schemas|\.workspaces)\//.test(p)||r.schemaId==='tiinex.handoff.v1'){issue('selected-or-boundary-member-unqualified',p);return false;}
    const hash=inventory.members.get(p)?.sha256;
    if(!hash||hash!==members.get(p)?.sha256||!recovery.immutableSources.some(l=>l.locator===locatorFor(p))){issue('selected-or-boundary-member-not-exact-in-carrier',p);return false;}
    return true;
  };
  for(const p of candidates)if(validateMember(p))sourceRows.push({path:p,locator:locatorFor(p),sha256:members.get(p).sha256});
  const spans=[],rootReissues=new Set(),survivingChildren=[];
  for(const p of candidates){for(const c of children.get(p)||[])if(!selected.has(c))survivingChildren.push({path:c,removedParent:p});}
  for(const leaf of candidates.filter(p=>!(children.get(p)||[]).some(c=>selected.has(c)))){
    const span=[leaf];let current=leaf,needsReissue=false;
    while(selected.has(current)){
      if(unknownParents.has(current)){issue('historical-parent-boundary-unresolved',current);break;}
      const parent=parents.get(current);
      if(!parent){needsReissue=true;rootReissues.add(current);break;}
      if(span.includes(parent)){issue('historical-parent-cycle',parent);break;}
      span.push(parent);current=parent;
    }
    for(const p of span)validateMember(p);
    spans.push({leaf,historicalClosureEndpoint:current,parentSpan:span,requiresExplicitSurvivingReissue:needsReissue,leafLocator:locatorFor(leaf),boundaryLocator:locatorFor(current)});
  }
  if(!candidates.length||!spans.length||candidates.some(p=>!spans.some(s=>s.parentSpan.includes(p))))issue('candidate-coverage-unresolved','');
  if(findings.length)return blocked({...selectedSource,candidates,spans,nextAction:'Inspect unresolved local lineage or manufacture an exact current source checkpoint first. Do not invent immutable evidence.'});
  const sourceContextMarkdown=['## Source Context','','- carrier-only',...sourceRows.flatMap(s=>[`  - Source: \`${s.locator}\``,`    - sha256: \`${s.sha256}\``])].join('\n');
  const expansionMarkdown=['### Reduced Leaves / Expansion Boundary','',...spans.flatMap(s=>[`- **${path.posix.basename(s.leaf)}**`,`  - Leaf: [leaf](${s.leafLocator})`,`  - Collapse To: [historical endpoint](${s.boundaryLocator})`,'  - Disposition:','  - Why:'])].join('\n');
  const survivingReferences=[...inventory.members].filter(([p])=>!selected.has(p)).flatMap(([p,v])=>inspectLocalMarkdownReferences({markdown:v.text,sourcePath:p}).filter(r=>selected.has(r.target)).map(r=>({path:p,target:r.target,kind:r.kind})));
  const template={remove:candidates.map(p=>({path:p})),currentnessFacts:[...new Set([...candidates,...survivingChildren.map(c=>c.path)])].map(p=>({target:p,state:null,qualification:null,currentness:null,basis:null,...(rootReissues.has(p)||survivingChildren.some(c=>c.path===p)?{reissue:{survivingArtifact:null,mapping:null,qualification:null,basis:null}}:{})})),...(survivingChildren.length?{revise:survivingChildren.map(c=>({path:c.path,parent:'<reviewed-surviving-parent-or-explicit-null>',body:'<reviewed-body-if-needed>'}))}:{})};
  const applyArgs=[root,'--request','<reviewed-local-change-set.json>','--reduction','<qualified-retained-reduction-path>','--recovery-carrier',identity.carrier,'--workspace-id',identity.workspaceId,'--preflight'];if(f['max-text-bytes']!==undefined)applyArgs.push('--max-text-bytes',String(maxTextBytes));
  await recovery.assertStable();
  return {...base,...selectedSource,status:'draft-proposed',destructiveEligible:false,candidates,spans,survivingChildren,survivingReferences,sourceContextMarkdown,expansionMarkdown,requestTemplate:template,nextOperations:{authorReduction:operation(runtime,'author',[root,'--schema','tiinex.reduction.v1','--directory','.topics/reductions','--parent','<actual-retained-semantic-owner>','--body','<reviewed-reduction-body.md>','--preflight']),qualifyAndApply:operation(runtime,'maintain',applyArgs)},findings:[],nextAction:'Read the exact selected material and actual retained owners. Write the Reduction with the projected Source Context and expansion coordinates, but supply real Carry-Forward State, Loss And Uncertainty, Validation and each leaf disposition/reason. Complete the deliberately null currentness/reissue fields from actual semantic review; correct any surviving child/reference in the same request. Replace each Parent placeholder with the actual retained Parent (null only for a justified detachment); omit body if unchanged. The draft is not eligible and null fields/blank dispositions cannot authorize apply.'};
}
