import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runCommonWorkspaceInitCli } from '../src/tooling/portable/adapters/cli/cli.workspace-init.js';
import { runDeliverableContinuityReviewCli } from '../src/tooling/portable/adapters/cli/cli.deliverable-review.js';
import { manufactureHandoffPackageV1Direct } from '../src/tooling/portable/handoff/handoffPackageV1.manufacture.js';
import { handoffPackageV1ZipBytes } from '../src/tooling/portable/handoff/handoffPackageV1.zip.js';
import { finalizeFile } from '../src/export/package.fileMap.js';

const runtime = {commandInvocation:{executable:'/runtime/node',entrypoint:'/runtime/tiinex-portable.mjs'}};
async function fixture(t) {
  const dir=await mkdtemp(path.join(tmpdir(),'tiinex-operative-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const root=path.join(dir,'local working files'); await mkdir(root);
  const artifact=path.join(root,'report.html'); const content='<p>Working result</p>'; await writeFile(artifact,content);
  const init=await runCommonWorkspaceInitCli({positionals:[root],flags:{'workspace-id':'actual-subject',title:'Real subject',authors:'Fixture'}},runtime);
  assert.equal(init.status,'ready');
  assert.equal(await readFile(artifact,'utf8'),content);
  const wp=init.path;
  async function carrier({member=content, id=init.workspaceId, include=true}={}) {
    const entries=[finalizeFile({path:wp,mediaType:'text/markdown',content:init.markdown}), ...(include?[finalizeFile({path:'report.html',mediaType:'text/html',content:member})]:[])];
    const a=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'001',checkpointKind:'progression'},workspaceMaterializations:[{id,entries}],workspaceTargets:[{workspaceId:id,path:wp}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(a.status,'ready',JSON.stringify(a.findings));
    const file=path.join(dir,'result.zip'); await writeFile(file,handoffPackageV1ZipBytes(a.bundle)); return file;
  }
  const review=(flags={})=>runDeliverableContinuityReviewCli({flags:{artifact,workspace:root,'workspace-id':init.workspaceId,...flags}},runtime);
  return {dir,root,init,artifact,content,carrier,review};
}

test('initialization binds concrete root, ID, target and actual runtime to next-operation templates, not invented parent or checkpoint',async t=>{
  const f=await fixture(t); const x=f.init.nextOperations;
  assert.deepEqual(x.workspaceBinding,{root:f.root,id:'actual-subject',workspaceTargetPath:f.init.path});
  assert.equal(x.authorPreflight.invocation.executable,runtime.commandInvocation.executable);
  assert.deepEqual(x.authorPreflight.invocation.args.slice(0,3),[runtime.commandInvocation.entrypoint,'author',f.root]);
  assert.ok(x.authorPreflight.invocation.args.includes('--preflight'));
  assert.ok(x.authorPreflight.invocation.args.includes('--no-parent'));
  assert.ok(x.authorPreflight.invocation.args.includes('--directory'));
  assert.ok(!x.authorPreflight.invocation.args.includes('--path'));
  assert.ok(x.continueAuthoring.invocation.args.includes('--parent'));
  assert.equal(x.searchExisting.command,'search-lineage');
  assert.ok(x.searchExisting.invocation.args.includes('<knowledge-query>'));
  assert.match(x.authoringBoundary,/current loaded local bytes/);
  assert.ok(!x.continueAuthoring.invocation.args.includes('--no-parent'));
  assert.ok(!x.reviseExisting.invocation.args.includes('--schema'));
  assert.ok(x.reviseExisting.invocation.args.includes('--overwrite'));
  assert.ok(x.compareWorkSchemas.invocation.args.includes('tiinex.topic.v1,tiinex.task.v1'));
  assert.ok(x.checkpointIndependent.invocation.args.includes('--new-root'));
  assert.ok(x.checkpointContinue.invocation.args.includes('--package-parent-workspaces'));
  assert.ok(!x.checkpointContinue.invocation.args.includes('--new-root'));
  assert.ok(x.checkpointContinue.invocation.args.includes(f.init.path));
  assert.equal(x.receiptBindings.checkpoint.defaultPrimaryPath,'transport.primary.path');
  assert.equal(x.receiptBindings.checkpoint.fullPrimaryPath,'primaryOutput.path');
  assert.equal(x.receiptBindings.authorPreflight.expectedAbsolutePath,'artifact.absolutePath');
  assert.match(x.boundary,/No artifact, checkpoint or delivery was performed/);
});

test('carrier review independently compares exact member path and bytes; missing or changed results do not pass',async t=>{
  const f=await fixture(t); const file=await f.carrier();
  const before=await readFile(file); const exact=await f.review({carrier:file});
  assert.equal(exact.carrier.verification,'package-v1-valid');
  assert.equal(exact.carrier.receiverSourceCoverage,'exact-member-match');
  assert.equal(exact.carrier.memberSha256,exact.artifact.sha256);
  assert.equal(exact.workspace.qualification,'not-tested');
  assert.equal(exact.status,'reviewed');
  assert.equal(exact.decision.kind,'assess-remaining-source-and-use-scope');
  assert.match(exact.decision.advice,/does not require a new operator decision or a separate recipient session/);
  assert.match(exact.decision.receiverTest,/stronger optional evidence/);
  assert.equal(exact.decision.materialRisk,'exact-member-present-full-working-set-not-established');
  assert.equal('nextCarrierReview' in exact,false);
  assert.match(exact.decision.advice,/already verified/);
  assert.match(exact.decision.advice,/Do not reauthor, remanufacture or repeat/);
  assert.match(exact.decision.advice,/remaining actual source dependencies/);
  assert.deepEqual(await readFile(file),before);
  assert.equal((await f.review({carrier:file,'workspace-id':'wrong-id'})).carrier.receiverSourceCoverage,'member-unresolved');
  assert.equal((await f.review({carrier:file,'workspace-id':undefined})).carrier.verification,'not-tested');
  assert.equal((await f.review({carrier:await f.carrier({member:'different'})})).carrier.receiverSourceCoverage,'member-byte-mismatch');
  assert.equal((await f.review({carrier:await f.carrier({include:false})})).carrier.receiverSourceCoverage,'member-unresolved');
  await writeFile(file,'not a ZIP'); const bad=await f.review({carrier:file});
  assert.equal(bad.carrier.verification,'blocked'); assert.notEqual(bad.carrier.receiverSourceCoverage,'exact-member-match');
});

test('review does not scan other workspaces or outside files for a content match and returns exact follow-up invocation',async t=>{
  const f=await fixture(t); const file=await f.carrier(); const outside=path.join(f.dir,'report.html');await writeFile(outside,f.content);
  const x=await f.review({carrier:file,artifact:outside});assert.equal(x.carrier.verification,'not-tested'); assert.equal(x.workspace.artifactInWorkspace,false);
  const y=await f.review();assert.equal(y.nextCarrierReview.invocation.executable,runtime.commandInvocation.executable);
  assert.ok(y.nextCarrierReview.invocation.args.includes(f.artifact));assert.ok(y.nextCarrierReview.invocation.args.includes(f.root));
});

// An advisory must track the actual observed state, not manufacture an
// obligation to author a Trace for an already useful ordinary file.
test('deliverable review distinguishes already verified, unresolved and ordinary-file decisions without creating work',async t=>{
  const f=await fixture(t);
  const before=await readFile(f.artifact);
  const local=await f.review();
  assert.match(local.decision.advice,/only when its independent meaning warrants it/);
  assert.match(local.decision.advice,/does not require a duplicate Topic/);
  assert.ok(local.nextCarrierReview.invocation.args.includes('<manufactured-carrier-path>'));
  const mismatch=await f.review({carrier:await f.carrier({member:'different'})});
  assert.equal(mismatch.carrier.receiverSourceCoverage,'member-byte-mismatch');
  assert.equal(mismatch.status,'decision-required');
  assert.match(mismatch.decision.advice,/Resolve the specific inspection or member finding/);
  assert.ok(mismatch.nextCarrierReview);
  const absent=await f.review({carrier:await f.carrier({include:false})});
  assert.equal(absent.carrier.receiverSourceCoverage,'member-unresolved');
  assert.ok(absent.nextCarrierReview);
  const badPath=path.join(f.dir,'bad.zip');await writeFile(badPath,'not zip');
  const invalid=await f.review({carrier:badPath});
  assert.equal(invalid.carrier.verification,'blocked');
  assert.match(invalid.decision.advice,/has not established this exact local member/);
  const outside=path.join(f.dir,'outside.html');await writeFile(outside,f.content);
  const ext=await f.review({artifact:outside});
  assert.match(ext.decision.advice,/outside the specified Workspace/);
  assert.equal('nextCarrierReview' in ext,false);
  const missing=await f.review({artifact:path.join(f.root,'missing.html')});
  assert.equal(missing.status,'blocked');
  assert.match(missing.decision.advice,/Resolve the missing local artifact or Workspace/);
  assert.deepEqual(await readFile(f.artifact),before);
});
