import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp,mkdir,writeFile,readFile,readdir,rm } from 'node:fs/promises';
import { runCommonWorkspaceInitCli } from '../src/tooling/portable/adapters/cli/cli.workspace-init.js';
import { runCommonAuthorCli } from '../src/tooling/portable/adapters/cli/cli.common-author.js';
import { runCommonMaintainCli } from '../src/tooling/portable/adapters/cli/cli.maintain.js';
import { runPortableCli } from '../src/tooling/portable/adapters/cli/cli.run.js';
import { manufactureHandoffPackageV1Direct } from '../src/tooling/portable/handoff/handoffPackageV1.manufacture.js';
import { handoffPackageV1ZipBytes } from '../src/tooling/portable/handoff/handoffPackageV1.zip.js';
import { finalizeFile } from '../src/export/package.fileMap.js';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { sha256Hex } from '../src/export/package.bytes.js';
import { inspectPortableLineageIntegrity } from '../src/tooling/portable/lineage/lineage.integrity.plan.js';
import { qualifyReductionSourceContext } from '../src/tooling/portable/reduction/reduction.sourceContext.js';
import { locatorFromValue,locatorVerifiesRecord,sameImmutableLocatorIdentity } from '../src/tooling/portable/reduction/reduction.shared.js';
import { readReductionRecoveryCarrier } from '../src/tooling/portable/adapters/node/reduction.carrier.js';
import { projectReductionComposition } from '../src/tooling/portable/reduction/reduction.composition.js';
import { normalizePortableInput } from '../src/tooling/portable/input/portable.input.js';
import { discoverCarrierFrontier } from '../src/tooling/portable/adapters/node/carrierFrontier.discovery.js';
const runtime={commandInvocation:{executable:process.execPath,entrypoint:'/exact/runtime/tools/tiinex-portable.mjs'}};
const ts='2026-12-10 12:00:00',state='.tiinex/continuation.json';
const taskBody='# Finished task\n\n## Objective\n\nEvaluate a design choice.\n\n## Done Criteria\n\nCompare and record result.\n\n## Scope\n\nLocal fixture.\n\n## Dependencies\n\nNone.\n';
const topic=(title,body)=>`# ${title}\n\n## Current Read\n\n${body}\n`;
async function fixture(t,{independent=false}={}){
 const dir=await mkdtemp(path.join(tmpdir(),'tiinex reduction maintain '));t.after(()=>rm(dir,{recursive:true,force:true}));const root=path.join(dir,'workspace');await mkdir(root);
 const init=await runCommonWorkspaceInitCli({positionals:[root],flags:{'workspace-id':'subject',title:'Real subject'}},runtime);assert.equal(init.status,'ready');
 let counter=0;const draft=async(text)=>{const file=path.join(dir,`draft-${++counter}`);await writeFile(file,text);return file;};
 const author=async(schema,body,parent,directory='.topics/work/probe')=>{const r=await runCommonAuthorCli({positionals:[root],flags:{schema,body:await draft(body),directory,'created-at':ts,...(parent?{parent}:{'no-parent':true})}},runtime);assert.equal(r.status,'qualified',JSON.stringify(r.findings));return r.artifact.path;};
 const owner=await author('tiinex.topic.v1',topic('Stable specification','The selected design is A.'),null,'.topics/spec');
 const task=await author('tiinex.task.v1',taskBody,independent?null:owner),leaf=await author('tiinex.topic.v1',topic('Historical comparison','Option A selected. Detailed timings and obsolete alternatives no longer guide work.'),task);
 const read=p=>readFile(path.join(root,p),'utf8');const write=(p,text)=>writeFile(path.join(root,p),text);
 const inventory=async()=>{const out={};async function walk(d){for(const e of await readdir(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())await walk(p);else out[path.relative(root,p).split(path.sep).join('/')]=sha256Hex(await readFile(p));}}await walk(root);return out;};
 const carrier=path.join(dir,'source-001.handoff-package.zip');
 const entries=await Promise.all([init.path,owner,task,leaf].map(async p=>finalizeFile({path:p,mediaType:'text/markdown',content:await read(p)})));
 const packed=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'001',checkpointKind:'progression'},workspaceMaterializations:[{id:init.workspaceId,entries}],workspaceTargets:[{workspaceId:init.workspaceId,path:init.path}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});assert.equal(packed.status,'ready',JSON.stringify(packed.findings));await writeFile(carrier,handoffPackageV1ZipBytes(packed.bundle));
 const locator=p=>`${path.basename(carrier)}::subject::${p}`;
 const sourceEntry=async p=>`  - Source: \`${locator(p)}\`\n    - sha256: \`${sha256Hex(await readFile(path.join(root,p)))}\``;
 const body=`# Finished comparison Reduction\n\n## Source Context\n\n- carrier-only\n${await sourceEntry(task)}\n${await sourceEntry(leaf)}\n\n## Carry-Forward State\n\nDesign A retained in the specification; comparison is finished.\n\n### Reduced Leaves / Expansion Boundary\n\n- **Finished comparison**\n  - Leaf: [leaf](${locator(leaf)})\n  - Collapse To: [historical endpoint](${locator(independent?task:owner)})\n  - Disposition: retired\n  - Why: detailed comparisons are no longer operative.\n\n## Loss And Uncertainty\n\nComparison timings and intermediate work detail omitted from active context. Original exact carrier is retained separately.\n\n## Validation\n\nReviewed original task and comparison against retained decision. Actor review only, no external acceptance.\n`;
 const reduction=await author('tiinex.reduction.v1',body,owner,'.topics/reductions');
 const facts=[task,leaf].map(p=>({target:p,state:'closed',qualification:'qualified',currentness:'current',basis:'Actual fixture work is complete; selected decision remains with stable specification.'}));
 if(independent)facts[0].reissue={survivingArtifact:owner,mapping:'The independent task boundary and its retained design result are now represented by the specification and this Reduction, not a fictional Parent.',qualification:'qualified',basis:'Compared actual task and specification.'};
 const request={remove:[{path:task},{path:leaf}],currentnessFacts:facts,frontier:owner};
 const flags={reduction,'recovery-carrier':carrier,'workspace-id':'subject'};
 const run=async(req=request,extra={},hooks={})=>runCommonMaintainCli({positionals:[root],flags:{...flags,request:await draft(JSON.stringify(req)),...extra}},runtime,hooks);
 const apply=async(pre,hooks={})=>{const argv=pre.apply.invocation.args.slice(2);assert.equal(argv.shift(),root);const flags={};while(argv.length){const k=argv.shift().slice(2);const v=argv.length&&!argv[0].startsWith('--')?argv.shift():true;flags[k]=k==='recovery-carrier'&&Object.hasOwn(flags,k)?[...[flags[k]].flat(),v]:v;}return runCommonMaintainCli({positionals:[root],flags},runtime,hooks);};
 return{dir,root,init,owner,task,leaf,reduction,carrier,locator,request,flags,draft,read,write,inventory,run,apply,author,body};
}
function blocked(result,code){assert.equal(result.status,'blocked',JSON.stringify(result));assert.ok(result.findings.some(f=>f.code===`portable.reduction.${code}`),JSON.stringify(result.findings));assert.equal(result.written,false);}
for(const independent of [false,true])test(`qualified carrier Reduction removes complete ${independent?'independent root with explicit surviving reissue':'branch'} and recovers exact source bytes`,async t=>{
 const f=await fixture(t,{independent}),before=await f.inventory();const pre=await f.run();assert.equal(pre.status,'qualified-preflight',JSON.stringify(pre.findings));assert.equal(pre.reduction.eligibility,'eligible');assert.equal(pre.reduction.composition,'qualified');assert.equal(pre.summary.removed,2);assert.deepEqual(await f.inventory(),before);
 const span=pre.reduction.leafEntrypoints[0];assert.deepEqual(span.parentSpan,independent?[f.leaf,f.task]:[f.leaf,f.task,f.owner]);assert.equal(span.historicalClosureEndpoint,independent?f.task:f.owner);assert.equal(span.placementParent,f.owner);assert.equal(Boolean(span.survivingReissue),independent);
 const actual=await f.apply(pre);assert.equal(actual.status,'qualified');const after=await f.inventory();delete before[f.task];delete before[f.leaf];before[state]=after[state];assert.deepEqual(after,before);assert.equal(JSON.parse(await f.read(state)).lastAuthoredPath,f.owner);
 const archive=await readReductionRecoveryCarrier({carrier:f.carrier,workspaceId:'subject',workspaceRoot:f.root});const local=normalizePortableInput({files:await Promise.all([f.owner,f.reduction].map(async p=>({path:p,content:await f.read(p)})))});const comp=projectReductionComposition({reduction:f.reduction,carrierRecords:archive.records,immutableSources:archive.immutableSources},local);assert.equal(comp.state,'qualified',JSON.stringify(comp.missingEvidence));assert.equal(comp.immediateSources.length,2);
 const focus=await discoverCarrierFrontier({carrier:f.carrier,view:'focus',focus:`subject/${f.leaf}`,readContent:true,expectedSha256:archive.members.get(f.leaf).sha256,expectedArchiveSha256:archive.identity.archiveSha256});assert.equal(focus.status,'ready');
});
test('no loss apply with missing currentness, operative obligation, missing root reissue, source drift or unqualified local closure',async t=>{
 const f=await fixture(t,{independent:true}),before=await f.inventory();
 blocked(await f.run({...f.request,currentnessFacts:[]},{apply:true}),'exact-currentness-facts-required');
 const bad=structuredClone(f.request);delete bad.currentnessFacts[0].reissue;blocked(await f.run(bad,{apply:true}),'destructive-eligibility-unqualified');
 const open=structuredClone(f.request);open.currentnessFacts[1].state='open';blocked(await f.run(open,{apply:true}),'destructive-eligibility-unqualified');
 assert.deepEqual(await f.inventory(),before);
 const old=await f.read(f.leaf);await f.write(f.leaf,sealC14nV2Self(old.replace('Option A selected.','Option A selected, but local details changed.')).markdown);blocked(await f.run(f.request,{apply:true}),'removed-member-not-exact-recoverable-source');await f.write(f.leaf,old);assert.deepEqual(await f.inventory(),before);
 const pre=await f.run();assert.equal(pre.status,'qualified-preflight');const src=await readFile(f.carrier);await writeFile(f.carrier,src.subarray(0,src.length-20));blocked(await f.apply(pre),'recovery-unqualified');await writeFile(f.carrier,src);assert.deepEqual(await f.inventory(),before);
});
test('an exact preflight binds full currentness evidence and carrier bytes; a carrier lost during apply rolls back original files',async t=>{
 const f=await fixture(t),pre=await f.run(),before=await f.inventory(),source=await readFile(f.carrier);assert.equal(pre.status,'qualified-preflight');
 const args=pre.apply.invocation.args;const req=args[args.indexOf('--request')+1];const changed=structuredClone(f.request);changed.currentnessFacts[0].basis+=' Different basis.';await writeFile(req,JSON.stringify(changed));await assert.rejects(()=>f.apply(pre),/plan-drift/);await writeFile(req,JSON.stringify(f.request));
 let once=false;await assert.rejects(()=>f.apply(pre,{onPhase:async phase=>{if(phase==='artifact-removed'&&!once){once=true;await rm(f.carrier);}}}),/ENOENT|recovery-carrier/);assert.equal(once,true);await writeFile(f.carrier,source);assert.deepEqual(await f.inventory(),before);
});
test('carrier locator is exact, raw-member and snapshot bound; a same basename or wrong workspace never proves bytes',async()=>{
 const p='.topics/one/001-x.trace.md',ref=`source-001.handoff-package.zip::subject::${p}`,raw='exact\n',digest=sha256Hex(Buffer.from(raw));
 const declared=locatorFromValue(ref),proof=locatorFromValue({provider:'handoff-carrier',carrier:'source-001.handoff-package.zip',workspace:'subject',path:p,carrierSha256:'a'.repeat(64),archiveSha256:'b'.repeat(64),digest,qualification:'qualified',basis:'synthetic test proof'});
 assert.equal(declared.qualified,true);assert.equal(declared.contentQualified,false);assert.equal(proof.contentQualified,true);assert.ok(sameImmutableLocatorIdentity(declared,proof));assert.ok(locatorVerifiesRecord(proof,{path:p,markdown:raw}));assert.equal(locatorVerifiesRecord(proof,{path:'.topics/two/001-x.trace.md',markdown:raw}),false);assert.equal(locatorVerifiesRecord(proof,{path:p,markdown:'different'}),false);assert.equal(sameImmutableLocatorIdentity(proof,{...proof,carrierSha256:'c'.repeat(64)}),false);assert.equal(locatorFromValue('source-001.handoff-package.zip::subject::.topics/../001-x.trace.md').qualified,false);
 const section=`## Source Context\n\n- carrier-only\n  - Source: \`${ref}\`\n    - sha256: \`${digest}\`\n`;assert.equal(qualifyReductionSourceContext(section).carrierSources[0].integrity.value,digest);assert.equal(qualifyReductionSourceContext(section+section.split('- carrier-only\n')[1]).qualified,false);
});

test('read-only retirement draft projects actual topology, source bytes, incomplete choices and surviving references; exact recovery remains readable after apply',async t=>{
 const {runCarrierReductionPreflightCli}=await import('../src/tooling/portable/adapters/cli/cli.reduction-carrier.js');
 const f=await fixture(t,{independent:true}),before=await f.inventory();
 const plan=extra=>runCarrierReductionPreflightCli({positionals:[f.root],flags:{'recovery-carrier':f.carrier,'workspace-id':'subject',...extra}},runtime);
 const draft=await plan({'retire-lineage':f.task});assert.equal(draft.status,'draft-proposed',JSON.stringify(draft.findings));assert.equal(draft.destructiveEligible,false);assert.deepEqual(draft.candidates,[f.task,f.leaf].sort());assert.deepEqual(draft.spans[0].parentSpan,[f.leaf,f.task]);assert.equal(draft.spans[0].requiresExplicitSurvivingReissue,true);assert.equal(draft.requestTemplate.currentnessFacts.find(r=>r.target===f.task).reissue.survivingArtifact,null);assert.ok(draft.sourceContextMarkdown.includes(f.locator(f.leaf)));assert.ok(draft.expansionMarkdown.includes('  - Disposition:\n  - Why:'));assert.deepEqual(await f.inventory(),before);
 const partial=await plan({candidate:f.task});assert.equal(partial.status,'draft-proposed',JSON.stringify(partial.findings));assert.deepEqual(partial.survivingChildren,[{path:f.leaf,removedParent:f.task}]);assert.equal(partial.requestTemplate.revise[0].parent,'<reviewed-surviving-parent-or-explicit-null>');assert.ok(partial.survivingReferences.some(r=>r.path===f.leaf&&r.target===f.task));
 assert.equal((await plan({'retire-lineage':f.reduction})).status,'blocked');
 const pre=await f.run(),result=await f.apply(pre);assert.equal(result.status,'qualified');const read=await plan({reduction:f.reduction});assert.equal(read.status,'projection-qualified',JSON.stringify(read.findings));assert.equal(read.recoveryReads.length,2);assert.ok(read.carryForward);assert.ok(read.lossAndUncertainty);assert.equal(read.written,false);
 // The retained representation is independently readable without opening
 // the archive. Missing historical availability cannot become a proof.
 const bytes=await readFile(f.carrier);await rm(f.carrier);
 const retained=await runCarrierReductionPreflightCli({positionals:[f.root],flags:{reduction:f.reduction,view:'retained'}},runtime);
 assert.equal(retained.status,'retained-qualified',JSON.stringify(retained.findings));assert.equal(retained.historicalRecovery.state,'not-read-not-verified');assert.equal(retained.historicalRecovery.carriers[0].carrier,path.basename(f.carrier));assert.match(retained.carryForward,/Design A retained/);assert.doesNotMatch(retained.carryForward,/Reduced Leaves/);assert.match(retained.lossAndUncertainty,/timings/);assert.equal(retained.destructiveEligible,false);assert.equal(retained.written,false);assert.equal((await plan({reduction:f.reduction})).status,'blocked');await writeFile(f.carrier,bytes);
});

test('hierarchical recovery A -> R1 -> B -> R2: qualifies exact independent scopes and fails closed on missing history',async t=>{
 const f=await fixture(t);const pre=await f.run();assert.equal(pre.status,'qualified-preflight');assert.equal((await f.apply(pre)).status,'qualified');
 const B=path.join(f.dir,'source-002.handoff-package.zip');
 const entries=await Promise.all([f.init.path,f.owner,f.reduction].map(async p=>finalizeFile({path:p,mediaType:'text/markdown',content:await f.read(p)})));
 const packed=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'002',checkpointKind:'progression'},workspaceMaterializations:[{id:f.init.workspaceId,entries}],workspaceTargets:[{workspaceId:f.init.workspaceId,path:f.init.path}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});assert.equal(packed.status,'ready',JSON.stringify(packed.findings));await writeFile(B,handoffPackageV1ZipBytes(packed.bundle));
 const loc=p=>`${path.basename(B)}::subject::${p}`;
 const R2=await f.author('tiinex.reduction.v1',`# Second Reduction\n\n## Source Context\n\n- carrier-only\n  - Source: \`${loc(f.reduction)}\`\n    - sha256: \`${sha256Hex(await readFile(path.join(f.root,f.reduction)))}\`\n\n## Carry-Forward State\n\nDesign A retained. Earlier Reduction retired.\n\n### Reduced Leaves / Expansion Boundary\n\n- **Earlier reduction**\n  - Leaf: [leaf](${loc(f.reduction)})\n  - Collapse To: [historical endpoint](${loc(f.owner)})\n  - Disposition: retired\n  - Why: the retained decision remains.\n\n## Loss And Uncertainty\n\nInherited timing detail remains outside active context.\n\n## Validation\n\nCompared earlier Reduction against retained decision.\n`,f.owner,'.topics/reductions');
 const before=await f.inventory();
 const req={remove:[{path:f.reduction}],currentnessFacts:[{target:f.reduction,state:'closed',qualification:'qualified',currentness:'current',basis:'Fixture first reduction retained in second.'}],frontier:f.owner};
 const attempt=await f.run(req,{reduction:R2,'recovery-carrier':B});assert.equal(attempt.status,'blocked');assert.deepEqual(await f.inventory(),before);
 const a=await readReductionRecoveryCarrier({carrier:f.carrier,workspaceId:'subject',workspaceRoot:f.root});const b=await readReductionRecoveryCarrier({carrier:B,workspaceId:'subject',workspaceRoot:f.root});
 const local=normalizePortableInput({files:await Promise.all([f.owner,f.reduction,R2].map(async p=>({path:p,content:await f.read(p)})))});
 const merged=projectReductionComposition({reduction:R2,carrierRecords:[...a.records,...b.records],immutableSources:[...a.immutableSources,...b.immutableSources]},local);
 assert.equal(merged.state,'qualified',JSON.stringify(merged.missingEvidence));
 assert.equal(merged.nodes.length,4);assert.equal(merged.hops.length,3);
 const upstream=merged.nodes.find(n=>n.path===f.reduction);assert.equal(upstream.recovery.carrier,path.basename(B));
 assert.equal(merged.lossAndUncertainty.inherited.length,1);assert.equal(merged.lossAndUncertainty.inherited[0].target,loc(f.reduction));
 const knownLoss=projectReductionComposition({reduction:R2,carrierRecords:[...a.records,...b.records],immutableSources:[...a.immutableSources,...b.immutableSources],lossFacts:[{target:loc(f.reduction),state:'known-irrecoverable',qualification:'qualified',basis:'Explicit fixture loss classification.',detail:'An omitted intermediate detail cannot be recovered.'}]},local);assert.equal(knownLoss.state,'qualified-with-known-loss');assert.equal(knownLoss.lossAndUncertainty.knownIrrecoverable[0].target,loc(f.reduction));
 const missingParent=projectReductionComposition({reduction:R2,carrierRecords:[...a.records,...b.records.filter(r=>r.path!==f.owner)],immutableSources:[...a.immutableSources,...b.immutableSources]},local);
 assert.equal(missingParent.state,'unresolved');assert.ok(missingParent.missingEvidence.some(i=>i.detail.includes('reduction-parent-not-loaded')));
 const unbound=projectReductionComposition({reduction:R2,carrierRecords:[...a.records,...b.records.map(({recoveryLocator,...r})=>r)],immutableSources:[...a.immutableSources,...b.immutableSources]},local);
 assert.equal(unbound.state,'unresolved');
 assert.deepEqual(await f.inventory(),before);
 // The CLI accepts repeated exact carrier paths; order is not authority.
 const cli=async args=>{let output='',error='';const code=await runPortableCli(args,{log:v=>{output+=v;},error:v=>{error+=v;}},runtime);return {code,result:JSON.parse(output||error)};};
 const recoverArgs=['--recovery-carrier',B,'--recovery-carrier',f.carrier,'--workspace-id','subject'];
 const preRead=await cli(['reduction-preflight',f.root,'--reduction',R2,...recoverArgs,'--full']);assert.equal(preRead.code,0,JSON.stringify(preRead.result.findings));assert.equal(preRead.result.status,'projection-qualified');assert.equal(preRead.result.recoveryReads.length,3);
 const pre2=await f.run(req,{reduction:R2,'recovery-carrier':[B,f.carrier]});assert.equal(pre2.status,'qualified-preflight',JSON.stringify(pre2.findings));assert.equal(pre2.reduction.sourceRecovery.carrier,B);assert.equal(pre2.reduction.recoveryDependencies.length,2);
 const reqFile=pre2.apply.invocation.args[pre2.apply.invocation.args.indexOf('--request')+1];
 const reordering=await cli(['maintain',f.root,'--request',reqFile,'--reduction',R2,'--recovery-carrier',f.carrier,'--recovery-carrier',B,'--workspace-id','subject','--preflight']);assert.equal(reordering.code,0,JSON.stringify(reordering.result));assert.equal(reordering.result.planSha256,pre2.planSha256);
 // Even a transitive carrier disappearing during the actual transaction
 // must restore the local preimages, not leave a partially retired source.
 const duplicateDir=path.join(f.dir,'duplicate');await mkdir(duplicateDir);const duplicateName=path.join(duplicateDir,path.basename(f.carrier));await writeFile(duplicateName,await readFile(B));
 const duplicate=await cli(['reduction-preflight',f.root,'--reduction',R2,...recoverArgs,'--recovery-carrier',duplicateName]);assert.notEqual(duplicate.code,0);assert.match(JSON.stringify(duplicate.result),/recovery-carrier-name-ambiguous/);assert.deepEqual(await f.inventory(),before);
 const sourceA=await readFile(f.carrier);let lost=false;await assert.rejects(()=>f.apply(pre2,{onPhase:async phase=>{if(phase==='artifact-removed'&&!lost){lost=true;await rm(f.carrier);}}}),/ENOENT|recovery-carrier/);assert.equal(lost,true);await writeFile(f.carrier,sourceA);assert.deepEqual(await f.inventory(),before);
 const applied=await cli(pre2.apply.invocation.args.slice(1));assert.equal(applied.code,0,JSON.stringify(applied.result));assert.equal(applied.result.status,'qualified');assert.equal(applied.result.summary.removed,1);
 const after=await f.inventory();assert.equal(after[f.reduction],undefined);assert.equal(after[f.owner],before[f.owner]);assert.equal(after[R2],before[R2]);
 const recovered=await cli(['reduction-preflight',f.root,'--reduction',R2,...recoverArgs,'--full']);assert.equal(recovered.code,0,JSON.stringify(recovered.result));assert.equal(recovered.result.compositionState,'qualified');assert.equal(recovered.result.composition.fingerprint,preRead.result.composition.fingerprint);
 for(const row of recovered.result.recoveryReads){const args=row.read.args;const read=await discoverCarrierFrontier({carrier:args[2],view:'focus',focus:args[args.indexOf('--focus')+1],readContent:true,expectedSha256:row.sha256,expectedArchiveSha256:args[args.indexOf('--expected-archive-sha256')+1]});assert.equal(read.status,'ready',JSON.stringify(read.findings));assert.equal(read.sourceRead.sha256,row.sha256);assert.equal(sha256Hex(Buffer.from(read.sourceRead.content)),row.sha256);}
 await rm(f.carrier);const retained=await cli(['reduction-preflight',f.root,'--reduction',R2,'--view','retained']);assert.equal(retained.code,0);assert.equal(retained.result.historicalRecovery.state,'not-read-not-verified');const unavailable=await cli(['reduction-preflight',f.root,'--reduction',R2,...recoverArgs]);assert.equal(unavailable.code,2);await writeFile(f.carrier,sourceA);
 assert.deepEqual(await f.inventory(),after);
 // The same exact path and bytes in two different archives are distinct
 // historical nodes, not a path collision or a reason to choose one snapshot.
 const ownerDigest=sha256Hex(await readFile(path.join(f.root,f.owner)));
 const multi=await f.author('tiinex.reduction.v1',`# Two historical versions

## Source Context

- carrier-only
  - Source: \`${f.locator(f.owner)}\`
    - sha256: \`${ownerDigest}\`
  - Source: \`${loc(f.owner)}\`
    - sha256: \`${ownerDigest}\`

## Carry-Forward State

The same retained specification occurs in two historical snapshots.

### Reduced Leaves / Expansion Boundary

- **Retained specification**
  - Leaf: [leaf](${f.locator(f.owner)})
  - Collapse To: [historical endpoint](${loc(f.owner)})
  - Disposition: retained
  - Why: compare the two exact snapshots.

## Loss And Uncertainty

No additional loss claimed.

## Validation

Fixture comparison only.
`,f.owner,'.topics/reductions');
 const material=normalizePortableInput({files:await Promise.all([f.owner,multi].map(async p=>({path:p,content:await f.read(p)})))});
 const versions=projectReductionComposition({reduction:multi,carrierRecords:[...a.records,...b.records],immutableSources:[...a.immutableSources,...b.immutableSources]},material);
 assert.equal(versions.state,'qualified',JSON.stringify(versions.missingEvidence));
 const samePath=versions.nodes.filter(n=>n.path===f.owner);assert.equal(samePath.length,2);assert.equal(new Set(samePath.map(n=>n.nodeId)).size,2);
 assert.equal(new Set(versions.hops.map(h=>h.toNodeId)).size,2);
 const C=path.join(f.dir,'source-003.handoff-package.zip');
 const newerOwner=sealC14nV2Self((await f.read(f.owner)).replace('The selected design is A.','The selected design is A; a later revision adds a new constraint.')).markdown;
 const cEntries=[...entries.filter(e=>e.path!==f.owner),finalizeFile({path:f.owner,mediaType:'text/markdown',content:newerOwner})];
 const cPacked=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'003',checkpointKind:'progression'},workspaceMaterializations:[{id:f.init.workspaceId,entries:cEntries}],workspaceTargets:[{workspaceId:f.init.workspaceId,path:f.init.path}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});assert.equal(cPacked.status,'ready',JSON.stringify(cPacked.findings));await writeFile(C,handoffPackageV1ZipBytes(cPacked.bundle));
 const c=await readReductionRecoveryCarrier({carrier:C,workspaceId:'subject',workspaceRoot:f.root});
 const versionBody=(await f.read(multi)).split('\n---\n')[1].trim().replaceAll(loc(f.owner),`${path.basename(C)}::subject::${f.owner}`).replace(`- Source: \`${path.basename(C)}::subject::${f.owner}\`\n    - sha256: \`${ownerDigest}\``,`- Source: \`${path.basename(C)}::subject::${f.owner}\`\n    - sha256: \`${sha256Hex(Buffer.from(newerOwner))}\``).replace('# Two historical versions','# Two different historical versions');
 const different=await f.author('tiinex.reduction.v1',versionBody,f.owner,'.topics/reductions');
 const differentMaterial=normalizePortableInput({files:await Promise.all([f.owner,different].map(async p=>({path:p,content:await f.read(p)})))});
 const differentVersions=projectReductionComposition({reduction:different,carrierRecords:[...a.records,...c.records],immutableSources:[...a.immutableSources,...c.immutableSources]},differentMaterial);assert.equal(differentVersions.state,'qualified',JSON.stringify(differentVersions.missingEvidence));assert.equal(new Set(differentVersions.nodes.filter(n=>n.path===f.owner).map(n=>n.digest)).size,2);
 const staleBody=(await f.read(R2)).split('\n---\n')[1].trim().replaceAll(path.basename(B),path.basename(C)).replace('# Second Reduction','# Stale historical Parent');
 const stale=await f.author('tiinex.reduction.v1',staleBody,f.owner,'.topics/reductions');
 const staleMaterial=normalizePortableInput({files:await Promise.all([f.owner,stale].map(async p=>({path:p,content:await f.read(p)})))});
 const staleParent=projectReductionComposition({reduction:stale,carrierRecords:[...a.records,...c.records],immutableSources:[...a.immutableSources,...c.immutableSources]},staleMaterial);assert.equal(staleParent.state,'unresolved');assert.ok(staleParent.missingEvidence.some(i=>i.detail.includes('historical-reduction-parent-integrity-unqualified')));
});

 test('alias-only carrier supports canonical Reduction coordinates and destructive apply',async t=>{
 const f=await fixture(t);const alias=f.carrier+'.docx';await writeFile(alias,await readFile(f.carrier));await rm(f.carrier);
 const {runCarrierReductionPreflightCli}=await import('../src/tooling/portable/adapters/cli/cli.reduction-carrier.js');
 const read=await runCarrierReductionPreflightCli({positionals:[f.root],flags:{reduction:f.reduction,'recovery-carrier':alias,'workspace-id':'subject'}},runtime);assert.equal(read.status,'projection-qualified',JSON.stringify(read.findings));
 const pre=await f.run(f.request,{'recovery-carrier':alias});assert.equal(pre.status,'qualified-preflight',JSON.stringify(pre.findings));assert.equal(pre.reduction.sourceRecovery.carrier,alias);
 const applied=await f.apply(pre);assert.equal(applied.status,'qualified',JSON.stringify(applied.findings));assert.equal(applied.summary.removed,2);
});
