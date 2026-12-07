import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runPortableCli } from '../src/tooling/portable/adapters/cli/cli.run.js';
import { projectDecisionGuidance, withDecisionGuidance } from '../src/tooling/portable/adapters/cli/cli.decision-guidance.js';
import { discoverLocalTiinexContentSource } from '../src/tooling/portable/adapters/node/contentSource.discovery.js';
import { manufactureHandoffPackageV1Direct } from '../src/tooling/portable/handoff/handoffPackageV1.manufacture.js';
import { handoffPackageV1ZipBytes } from '../src/tooling/portable/handoff/handoffPackageV1.zip.js';
import { finalizeFile } from '../src/export/package.fileMap.js';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { C14N_V2_VALIDATOR_TARGET } from '../src/integrity/integrity.methodReference.js';
import { currentSchemaTarget } from './helpers/current-schema-targets.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
// Projection tests own synthetic material, not the current Native method or a
// moving external checkout. Core CI deliberately pins Native schema content.
const identify='.topics/documentation/001-model.trace.md';
const review='.topics/documentation/002-review.trace.md';
const sourceId='@fixture/decision-guidance';
async function fixture(t) {
  const root=await mkdtemp(path.join(tmpdir(),'tiinex-decision-guidance-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const owner=path.join(root,'workspace');await mkdir(owner);
  const body=path.join(root,'body.md');await writeFile(body,'# Probe\n\n## Current Read\n\nAn atomic knowledge unit without extra ceremony.\n\n## Design Direction\n\nNo additional artificial material is needed.\n');
  const context=path.join(root,'selectors.json');
  const nativeRoot=path.join(root,'selected-content');
  await mkdir(path.join(nativeRoot,'.topics/documentation'),{recursive:true});
  await writeFile(path.join(nativeRoot,'package.json'),JSON.stringify({name:sourceId,version:'1.0.0',tiinex:{contentSource:{}}}));
  const fixtureText=(title,signal)=>sealC14nV2Self(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${currentSchemaTarget('tiinex.root.v1')})\n- Current\n  - Current Schema: [tiinex.topic.v1](${currentSchemaTarget('tiinex.topic.v1')})\n  - Created At: 2026-09-24 01:00:00\n  - Authors: Fixture\n  - Summary: ${title}.\n  - Status: ready/local\n\n---\n\n# ${title}\n\n## Current Read\n\nSynthetic fixture, not operational authority.\n\n## Design Direction\n\n### Completion Signal\n\n${signal}\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`).markdown;
  await writeFile(path.join(nativeRoot,identify),fixtureText('Model fixture','A bounded local modelling plan is recorded.'));
  await writeFile(path.join(nativeRoot,review),fixtureText('Review fixture','Return a defensible useful and navigable knowledge delta or explicitly limited result.'));
  const selector=async (sourcePath,section)=>({kind:'runtime-content',sourceId,sourcePath,section,sha256:digest(await readFile(path.join(nativeRoot,sourcePath)))});
  const model=await selector(identify,'Completion Signal'), finish=await selector(review,'Completion Signal');
  const contentSource=await discoverLocalTiinexContentSource({root:nativeRoot});assert.equal(contentSource.status,'ready');
  const runtime={contentSources:[contentSource]};
  const bind=async bindings=>writeFile(context,JSON.stringify({bindings}));
  const invoke=async (...args)=>{
    const output=[];const io={log:x=>output.push(x),error:x=>output.push(x)};
    const code=await runPortableCli(args,io,runtime);
    assert.equal(output.length,1);return {code,output:JSON.parse(output[0])};
  };
  const author=[owner,'--schema','tiinex.topic.v1','--path','.topics/001-probe.trace.md','--body',body,'--no-parent','--authors','Fixture'];
  return {root,owner,body,context,model,finish,runtime,bind,invoke,author};
}
const binding=(operation,phase,...sources)=>({operation,phase,sources});

test('exact selected completion signals appear only at bound decision points; preview never executes', async t=>{
  const f=await fixture(t); await f.bind([binding('init-workspace','before',f.model),binding('author','after-preflight',f.model),binding('manufacture-handoff-package','before',f.finish)]);
  let r=await f.invoke('init-workspace',f.owner,'--title','Probe','--decision-context',f.context,'--decision-preview');
  assert.equal(r.code,0); assert.equal(r.output.operationPerformed,false); assert.equal(r.output.readOnly,true);
  assert.match(r.output.material[0].excerpt,/^### Completion Signal\n\nA bounded local modelling plan/);
  assert.equal(r.output.material[0].sourceSha256,f.model.sha256);
  assert.equal(r.output.material[0].excerptSha256,digest(r.output.material[0].excerpt));
  assert.deepEqual(await readdir(f.owner),[]);
  const base=await f.invoke('author',...f.author,'--preflight');assert.equal(base.code,0);assert.equal(base.output.decisionGuidance,undefined);
  r=await f.invoke('author',...f.author,'--preflight','--decision-context',f.context);
  assert.equal(r.code,0); assert.equal(r.output.status,'qualified-preflight');assert.equal(r.output.decisionGuidance.state,'projected');
  assert.equal(r.output.artifact.written,false);assert.equal(r.output.decisionGuidance.material[0].excerpt, (await projectDecisionGuidance({command:'init-workspace',flags:{'decision-context':f.context}},f.runtime,'before')).material[0].excerpt);
  assert.deepEqual(await readdir(f.owner),[]);
  const apply=await f.invoke('author',...f.author,'--decision-context',f.context);assert.equal(apply.code,0);assert.equal(apply.output.status,'qualified');assert.equal(apply.output.decisionGuidance,undefined);
  r=await f.invoke('handoff',f.owner,'--carrier-mode','workspace','--output-dir',f.root,'--decision-context',f.context,'--decision-preview');
  assert.equal(r.code,0);assert.equal(r.output.operation,'manufacture-handoff-package');assert.equal(r.output.operationPerformed,false);
  assert.match(r.output.material[0].excerpt,/defensible useful and navigable knowledge delta or explicitly limited result/);
  assert.ok(!(await readdir(f.root)).some(x=>x.endsWith('.zip')));
});

test('stale or absent source is not replaced; projection is advisory and does not change mechanical readiness', async t=>{
  const f=await fixture(t);const stale={...f.model,sha256:'0'.repeat(64)};
  await f.bind([binding('author','after-preflight',stale,{...f.finish,section:'Unknown heading'})]);
  const r=await f.invoke('author',...f.author,'--preflight','--decision-context',f.context);
  assert.equal(r.code,0);assert.equal(r.output.status,'qualified-preflight');assert.equal(r.output.decisionGuidance.state,'unavailable');
  assert.deepEqual(r.output.decisionGuidance.material.map(x=>x.reason),['source-digest-mismatch','section-missing-or-ambiguous']);
  assert.ok(r.output.decisionGuidance.material.every(x=>x.excerpt===undefined));
  assert.deepEqual(await readdir(f.owner),[]);
  const normal={status:'ready',verification:{preflight:'qualified',roundtrip:'passed'},humanOutput:{normalInlineRouting:{content:'exact routing'}}};
  const noBinding=await withDecisionGuidance(normal,{command:'manufacture-handoff-package',flags:{'decision-context':f.context}},f.runtime);assert.equal(noBinding,normal);
  await f.bind([binding('manufacture-handoff-package','after',stale,f.finish)]);
  const projected=await withDecisionGuidance(normal,{command:'manufacture-handoff-package',flags:{'decision-context':f.context}},f.runtime);
  assert.equal(projected.status,normal.status);assert.equal(projected.humanOutput,normal.humanOutput);assert.equal(projected.verification,normal.verification);assert.equal(projected.decisionGuidance.state,'partial');
  assert.equal(projected.decisionGuidance.material[1].state,'projected');
});

test('invalid context and preview flags never cause execution; no selection adds no mandatory gate',async t=>{
  const f=await fixture(t);
  const missing=await f.invoke('author',...f.author,'--decision-preview');assert.equal(missing.code,2);assert.equal(missing.output.operationPerformed,false);
  await f.bind([binding('author','before',f.model),binding('author','before',f.finish)]);
  const duplicate=await f.invoke('author',...f.author,'--decision-preview','--decision-context',f.context);assert.equal(duplicate.code,2);assert.equal(duplicate.output.reason,'context-bindings-ambiguous');
  const badflag=await f.invoke('author',...f.author,'--decision-preview','false');assert.equal(badflag.code,2);
  assert.deepEqual(await readdir(f.owner),[]);
  const normal=await f.invoke('author',...f.author,'--decision-context',f.context);assert.equal(normal.code,0);assert.equal(normal.output.status,'qualified');assert.equal(normal.output.decisionGuidance.state,'unavailable');
});

// A project-local Process/Role/Decision can be selected by its exact carried
// source instead of requiring a Native Entry, without introducing any named
// project or schema-specific selection in Core.
const ws=(id)=>sealC14nV2Self(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${currentSchemaTarget('tiinex.root.v1')})\n- Current\n  - Current Schema: [tiinex.workspace.v1](${currentSchemaTarget('tiinex.workspace.v1')})\n  - Created At: 2026-09-24 01:00:00\n  - Authors: Fixture\n  - Summary: ${id} Workspace.\n  - Status: active/local\n\n---\n\n# ${id}\n\n## Workspace Entrypoints\n\n### Source\n\n- Source Kind: local-directory\n- Repository: Example/${id}\n- Root Path: .\n- Repo Files Discovery: on\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`).markdown;
const guidance=sealC14nV2Self(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${currentSchemaTarget('tiinex.root.v1')})\n- Current\n  - Current Schema: [tiinex.decision.v1](${currentSchemaTarget('tiinex.decision.v1')})\n  - Created At: 2026-09-24 01:00:00\n  - Authors: Fixture\n  - Summary: Scope review.\n  - Status: ready/local\n\n---\n\n# Local transfer convention\n\n## Decision\n\nDistinguish a real responsibility shift from ordinary same-actor continuation.\n\n## Basis\n\nA bounded local case.\n\n## Consequences\n\nNo artificial handoff.\n\n## Review Conditions\n\nReview when actual responsibility shifts.\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`).markdown;
test('exact carried project-local guidance is version-bound and does not infer a transfer',async t=>{
  const f=await fixture(t); const id='local-project';const wp=`.topics/.workspaces/${id}.workspace.md`, gp='.topics/decisions/001-local-transfer.trace.md';
  const assembled=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'001',checkpointKind:'progression'},workspaceMaterializations:[{id,entries:[finalizeFile({path:wp,mediaType:'text/markdown',content:ws(id)}),finalizeFile({path:gp,mediaType:'text/markdown',content:guidance})]}],workspaceTargets:[{workspaceId:id,path:wp}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
  assert.equal(assembled.status,'ready',JSON.stringify(assembled.findings));
  const carrier=path.join(f.root,'source.handoff-package.zip');await writeFile(carrier,handoffPackageV1ZipBytes(assembled.bundle));
  const selected={kind:'carried-artifact',carrier:'source.handoff-package.zip',focus:`${id}/${gp}`,sha256:digest(guidance),section:'Decision'};
  await f.bind([binding('manufacture-handoff-package','before',selected)]);
  const r=await f.invoke('handoff',f.owner,'--decision-context',f.context,'--decision-preview');
  assert.equal(r.code,0,JSON.stringify(r.output));assert.equal(r.output.material[0].excerpt,'## Decision\n\nDistinguish a real responsibility shift from ordinary same-actor continuation.');
  assert.equal(r.output.material[0].schemaId,'tiinex.decision.v1');assert.equal(r.output.operationPerformed,false);
  assert.deepEqual(await readdir(f.owner),[]);assert.ok(!(await readdir(f.root)).some(x=>x!=='source.handoff-package.zip'&&x.endsWith('.zip')));
});
