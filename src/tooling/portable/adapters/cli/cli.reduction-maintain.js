import path from 'node:path';
import { canonicalCarrierFilename } from '../../handoff/carrierTransportFilename.js';
import { preflightPortableReduction } from '../../reduction/reduction.preflight.js';
import { parseReductionCarrierLocator,qualifyReductionSourceContext } from '../../reduction/reduction.sourceContext.js';
import { parseReductionEntries,qualifyRecord } from '../../reduction/reduction.shared.js';
import { readReductionRecoveryCarriers } from '../node/reduction.carrier.js';
import { inspectPortableLineageIntegrity } from '../../lineage/lineage.integrity.plan.js';
import { normalizePortableInput } from '../../input/portable.input.js';
import { projectPortableCliOperation } from './cli.invocation.js';
import { projectReductionRecoveryReads } from './cli.reduction-carrier.js';

const asFiles=texts=>[...texts].filter(([p])=>p.endsWith('.trace.md')).map(([p,content])=>({path:p,content,sourceMode:'portable-node-local'}));
const exactSet=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&a.every(x=>b.includes(x));

// The caller supplies real reviewed currentness/authority evidence, not
// lifecycle status. Everything mechanical is derived from exact local and
// carrier bytes. The old adapter-neutral destructive eligibility method still
// owns the semantic coverage/closure result; maintain owns actual mutation.
export async function qualifyCarrierReductionMaintenance({root,flags,request,inventory,projection,runtime}){
  const findings=[],issue=(code,path,extra={})=>findings.push({severity:'error',code:`portable.reduction.${code}`,path,...extra});
  const reduction=flags.reduction, removes=request.remove.map(r=>r.path);
  const old=projection.original.get(reduction);
  if(!old||old.parsed.envelope.current.schema.id!=='tiinex.reduction.v1'||!removes.length||removes.includes(reduction)||projection.afterByPath.get(reduction)?.state!=='healthy'||!projection.texts.has(reduction))issue('retained-reduction-unqualified',reduction);
  if(old&&projection.operations.has(reduction)&&projection.operations.get(reduction).kind!=='parent-integrity-refresh')issue('reduction-content-must-be-qualified-before-delete',reduction);
  if(old&&old.localParent&&removes.includes(old.localParent))issue('reduction-placement-parent-disappearing',reduction);
  if(findings.length)return {findings};
  let recovery;
  try{recovery=await readReductionRecoveryCarriers({carriers:flags['recovery-carrier'],workspaceId:flags['workspace-id'],workspaceRoot:root});}
  catch(error){issue('recovery-unqualified',reduction,{reason:String(error.message||error)});return {findings};}
  for(const r of recovery.recoveries){
    const target=inventory.members.get(r.identity.workspaceTarget);
    if(!target||target.sha256!==r.members.get(r.identity.workspaceTarget)?.sha256)issue('workspace-identity-differs-from-recovery',r.identity.workspaceTarget);
  }
  const source=qualifyReductionSourceContext(old.text);
  if(!source.qualified||source.sourceCount!==source.carrierSources.length)issue('exact-carrier-only-source-context-required',reduction,{details:source.findings});
  const declared=new Map(source.carrierSources.map(s=>[s.locator,s]));
  for(const s of source.carrierSources)if(!recovery.verifies(s))issue('declared-carrier-member-unverified',s.path,{locator:s.locator});
  // The actual pre-delete Parent span must be recovered from one exact
  // checkpoint. Other carriers are historical Composition dependencies only.
  // Select by the reviewed declarations and exact local preimages, not order.
  const declaredMatches=recovery.recoveries.filter(r=>removes.every(p=>declared.has(`${canonicalCarrierFilename(path.basename(r.identity.carrier))}::${r.identity.workspaceId}::${p}`)));
  const primaryMatches=declaredMatches.length===1?declaredMatches:declaredMatches.filter(r=>removes.every(p=>inventory.members.get(p)?.sha256===r.members.get(p)?.sha256));
  if(primaryMatches.length!==1)issue('destructive-source-checkpoint-unresolved',reduction,{matches:primaryMatches.map(r=>r.identity.carrier)});
  if(findings.length)return {findings};
  const primary=primaryMatches[0],{identity,members,immutableSources}=primary;
  const locatorFor=(p)=>`${canonicalCarrierFilename(path.basename(identity.carrier))}::${identity.workspaceId}::${p}`;
  const before=inspectPortableLineageIntegrity({files:asFiles(new Map([...inventory.members].map(([p,v])=>[p,v.text])))});
  const beforeByPath=new Map(before.artifacts.map(a=>[a.path,a]));
  const localRecords=normalizePortableInput({files:asFiles(new Map([...inventory.members].map(([p,v])=>[p,v.text])))}).records;
  const byPath=new Map(localRecords.map(r=>[r.path,r]));
  if(beforeByPath.get(reduction)?.state!=='healthy')issue('pre-delete-reduction-lineage-unqualified',reduction);
  for(const p of removes){
    if(!declared.has(locatorFor(p))||inventory.members.get(p)?.sha256!==members.get(p)?.sha256)issue('removed-member-not-exact-recoverable-source',p);
    if(beforeByPath.get(p)?.state!=='healthy'||!byPath.has(p)||!qualifyRecord(byPath.get(p)).qualified)issue('removed-member-preimage-unqualified',p);
  }
  // Use the existing exact leaf / boundary form with the carrier locator.
  // A path-only label or another archive's path may not substitute for it.
  for(const entry of parseReductionEntries(old.text)){
    for(const [key,value] of [['leaf',entry.leafTarget],['boundary',entry.collapseToTarget]]){
      const address=parseReductionCarrierLocator(value);
      if(!address||address.carrier!==canonicalCarrierFilename(path.basename(identity.carrier))||address.workspace!==identity.workspaceId||!members.has(address.path))issue('leaf-or-boundary-carrier-coordinate-unqualified',entry.leafPath,{field:key,target:value});
    }
  }
  // No unsupported "qualified" lifecycle inferred from file names/status.
  // Exact actor-reviewed facts are required for every removed artifact and
  // any surviving child whose obligation/Parent is reissued.
  const facts=request.currentnessFacts||[];
  const factTargets=facts.map(f=>f.target);
  if(new Set(factTargets).size!==factTargets.length||removes.some(p=>!factTargets.includes(p)))issue('exact-currentness-facts-required',reduction,{missing:removes.filter(p=>!factTargets.includes(p))});
  const afterRecords=new Map(normalizePortableInput({files:asFiles(projection.texts)}).records.map(r=>[r.path,r]));
  for(const fact of facts){
    if(!byPath.has(fact.target)||fact.qualification!=='qualified'||fact.currentness!=='current'||typeof fact.basis!=='string'||!fact.basis.trim()||typeof fact.state!=='string'||!fact.state.trim())issue('currentness-fact-unqualified',fact.target);
    const reissue=fact.reissue;
    if(reissue){
      const survivor=reissue.survivingArtifact;
      if(reissue.qualification!=='qualified'||typeof reissue.basis!=='string'||!reissue.basis.trim()||typeof reissue.mapping!=='string'||!reissue.mapping.trim()||projection.afterByPath.get(survivor)?.state!=='healthy'||!afterRecords.has(survivor)||!qualifyRecord(afterRecords.get(survivor)).qualified||removes.includes(survivor))issue('surviving-reissue-unqualified',fact.target,{survivor});
    }
  }
  if(findings.length)return {findings};
  const localSnapshot={workspace:identity.workspaceId,carrierSha256:identity.carrierSha256,archiveSha256:identity.archiveSha256,manifestDigest:identity.manifestDigest,localManifestDigest:inventory.digest,localState:true,qualification:'qualified',basis:'verified carrier and exact local reference inventory'};
  const candidates=removes.map(p=>({path:p,action:'delete',workspace:identity.workspaceId,expectedDigest:inventory.members.get(p).sha256}));
  const input={records:localRecords,carrierRecords:recovery.records,immutableSources,historicalImmutableSources:recovery.recoveries.filter(r=>r!==primary).flatMap(r=>r.immutableSources),candidateSet:candidates,snapshots:[localSnapshot],currentnessFacts:facts,reductionArtifactPath:reduction};
  const preflight=preflightPortableReduction(input);
  const e=preflight.eligibility;
  if(e.state!=='eligible'||!exactSet(e.disappearingSemanticSet.map(r=>r.path),removes))issue('destructive-eligibility-unqualified',reduction,{state:e.state,blockers:e.blockers,missingEvidence:e.missingEvidence,ambiguities:e.ambiguities});
  if(!['qualified','qualified-with-known-loss'].includes(preflight.composition.state))issue('reduction-composition-unqualified',reduction,{state:preflight.composition.state,blockers:preflight.composition.blockers,missingEvidence:preflight.composition.missingEvidence,ambiguities:preflight.composition.ambiguities});
  // The actual declared local Parent chain must be healthy in the intact
  // snapshot. An immutable hash or a graph edge alone is insufficient.
  for(const leaf of e.leafEntrypoints)for(const p of leaf.parentSpan.path){
    if(beforeByPath.get(p)?.state!=='healthy'||inventory.members.get(p)?.sha256!==members.get(p)?.sha256)issue('historical-parent-span-not-exact-healthy',p);
  }
  const recoveryReads=projectReductionRecoveryReads(source,recovery,runtime,preflight.composition);
  const receipt={mode:'intentional-context-loss',reductionPath:reduction,reductionBeforeSha256:inventory.members.get(reduction).sha256,eligibility:e.state,inputFingerprint:e.receipt.inputFingerprint,candidateSetDigest:e.candidateSetDigest,composition:preflight.composition.state,sourceRecovery:identity,recoveryDependencies:recovery.identities,leafEntrypoints:e.leafEntrypoints.map(l=>({path:l.leaf.path,historicalClosureEndpoint:l.historicalClosureEndpoint,placementParent:l.placementParent,parentSpan:l.parentSpan.path,survivingReissue:l.parentSpan.survivingReissue||null})),recoveryReads,readRetained:projectPortableCliOperation(runtime,'reduction-preflight',[root,'--reduction',reduction,'--view','retained']),boundary:'Actor-reviewed currentness and retained value; no Task completion, publication or permission inferred. Exact carrier available during apply, future availability depends on retaining it. Only this Workspace is changed.'};
  return {findings,receipt,recovery};
}
