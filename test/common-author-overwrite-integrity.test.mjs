import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, lstat, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { runCommonAuthorCli } from '../src/tooling/portable/adapters/cli/cli.common-author.js';
import { canonicalC14nV2SelfState } from '../src/integrity/integrity.c14nV2.js';

const TASK = `# Check Publication Boundary\n\n## Objective\n\nTest a bounded schema publication authoring flow.\n\n## Done Criteria\n\nThe comparison is reported without any remote changes.\n\n## Dependencies\n\nNone for this isolated test.\n\n## Scope\n\nLocal scratch workspace only.`;
const EVIDENCE = `# Schema Publication Evidence\n\n## Supported Claim Or Question\n\n- Supported Claim Or Question: Does the Parent use exact current registered Task schema authority?\n- Evidence Role: Local synthetic exact-schema comparison only.\n\n## Provenance\n\n- Known Source: isolated Task created and sealed by the same author operation.\n- Preservation Basis: the exact test Task bytes are preserved in this temporary Workspace.\n- Provenance Limits: simulated local source only.\n\n## Evidence Material\n\n- parent-task\n  - Material: exact local Task artifact in the temporary Workspace.\n  - Material Kind: qualified local Markdown artifact\n  - Description: Current Schema and integrity of the Task Parent are the focus of the comparison.\n\n## Preservation And Fidelity\n\n- Preservation State: exact local bytes held in the temporary Workspace during this test.\n- Fidelity Notes: the Task is read directly from the local original file.\n- Known Losses: none in the local comparison; no remote proof is implied.\n\n## Interpretation Limits\n\n- Does Not Prove: published authority beyond the loaded current registered Task material.\n- Must Not Be Treated As: remote authorization or historical schema promotion.\n- Not Yet Used As: release evidence outside this isolated test.`;


const taskPath = '.topics/work/author/001-task.trace.md';
const evidencePath = '.topics/work/author/001-1-evidence.trace.md';
const statePath = '.tiinex/continuation.json';
const changed = EVIDENCE.replace('Local synthetic exact-schema comparison only.', 'Changed candidate, still qualified.');
const invalid = EVIDENCE.replace('  - Material: exact local Task artifact in the temporary Workspace.\n', '');
const cli = process.env.TIINEX_AUTHOR_REGRESSION_CLI;
async function invoke(root, flags, runtime = {}) {
  const args = { workspace: root, authors: 'Test', 'created-at': '2026-12-04 12:00:00', ...flags }; if (args.parent === '') { delete args.parent; args['no-parent'] = true; }
  if (!cli) return runCommonAuthorCli({flags:args}, runtime);
  const argv = ['author', root, ...Object.entries(args).filter(([k])=>k!=='workspace').flatMap(([k,v])=>v===true?[`--${k}`]:[`--${k}`,String(v)])];
  const proc = spawnSync(process.execPath,[cli,...argv],{encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024});
  if (proc.error) throw proc.error;
  if (proc.status===1) throw Error(proc.stderr || proc.stdout);
  return JSON.parse(proc.stdout);
}
async function fixture(t) {
  const dir=await mkdtemp(path.join(os.tmpdir(),'tix-author-overwrite-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const root=path.join(dir,'workspace');await mkdir(root);
  const body=path.join(dir,'body.md');
  async function author(markdown, opts={}, runtime={}) {
    await writeFile(body, markdown);
    return invoke(root,{schema:'tiinex.evidence.v1',path:evidencePath,parent:taskPath,body,...opts},runtime);
  }
  assert.equal((await author(TASK,{schema:'tiinex.task.v1',path:taskPath,parent:''})).status,'qualified');
  assert.equal((await author(EVIDENCE)).status,'qualified');
  return {root,author};
}
async function inventory(root) {
  const result={};
  async function walk(dir) {for (const name of (await readdir(dir)).sort()) {const f=path.join(dir,name);const st=await lstat(f);if(st.isDirectory())await walk(f);else result[path.relative(root,f)]=(await readFile(f)).toString('base64');}}
  await walk(root);return result;
}
for (const mode of ['preflight','validate-only']) test(`existing target ${mode} preserves exact workspace bytes`,async t=>{
  const {root,author}=await fixture(t);const before=await inventory(root);
  const r=await author(changed,{overwrite:true,[mode]:true});
  assert.equal(r.status,'qualified-preflight');assert.equal(r.artifact.written,false);
  assert.deepEqual(await inventory(root),before);
});
test('blocked overwrite preserves predecessor and state',async t=>{
  const {root,author}=await fixture(t);const before=await inventory(root);
  const r=await author(invalid,{overwrite:true});assert.equal(r.status,'blocked',JSON.stringify(r));
  assert.deepEqual(await inventory(root),before);
});
test('blocked overwrite preflight preserves predecessor and state',async t=>{
  const {root,author}=await fixture(t);const before=await inventory(root);
  const r=await author(invalid,{overwrite:true,preflight:true});assert.equal(r.status,'blocked',JSON.stringify(r));
  assert.deepEqual(await inventory(root),before);
});
test('qualified overwrite retains only candidate and matching state; collision fails closed',async t=>{
  const {root,author}=await fixture(t);const before=await inventory(root);
  await assert.rejects(()=>author(changed));assert.deepEqual(await inventory(root),before);
  const r=await author(changed,{overwrite:true});assert.equal(r.status,'qualified');
  const after=await inventory(root);assert.deepEqual(Object.keys(after),Object.keys(before));
  const md=await readFile(path.join(root,evidencePath),'utf8');assert.ok(md.includes('Changed candidate, still qualified.'));assert.equal(canonicalC14nV2SelfState(md).state,'verified');
  assert.equal(JSON.parse(await readFile(path.join(root,statePath),'utf8')).lastAuthoredPath,evidencePath);
  assert.notEqual(after[evidencePath],before[evidencePath]);assert.equal(after[taskPath],before[taskPath]);
});
test('new path preflight and rejection leave no files; keep-invalid cannot destroy existing target',async t=>{
  const {root,author}=await fixture(t);const before=await inventory(root);
  const newPath='.topics/new/001-1-evidence.trace.md';
  assert.equal((await author(changed,{path:newPath,preflight:true})).status,'qualified-preflight');
  assert.equal((await author(invalid,{path:newPath})).status,'blocked');
  assert.equal((await author(invalid,{overwrite:true,'keep-invalid':true})).status,'blocked');
  assert.deepEqual(await inventory(root),before);
});

test('new path preflight creates neither candidate directories nor continuation state', async t => {
  const dir=await mkdtemp(path.join(os.tmpdir(),'tix-author-preflight-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const root=path.join(dir,'workspace');await mkdir(root);
  const body=path.join(dir,'body.md');await writeFile(body,TASK);
  const r=await invoke(root,{schema:'tiinex.task.v1',path:taskPath,body,preflight:true,'no-parent':true});
  assert.equal(r.status,'qualified-preflight');assert.deepEqual(await readdir(root),[]);
  assert.deepEqual(r.artifact.predecessor,{present:false,disposition:'absent'});
});
test('incoming Parent digest is preserved in preflight; actual overwrite does not silently reseal descendants',async t=>{
  const {root,author}=await fixture(t);
  const childPath='.topics/work/author/001-1-1-child.trace.md';
  assert.equal((await author(EVIDENCE,{path:childPath,parent:evidencePath})).status,'qualified');
  const before=await inventory(root);
  const oldDigest=canonicalC14nV2SelfState(await readFile(path.join(root,evidencePath),'utf8')).declaredValue;
  assert.ok((await readFile(path.join(root,childPath),'utf8')).includes(oldDigest));
  const r=await author(changed,{overwrite:true,preflight:true});
  assert.deepEqual(r.artifact.predecessor,{present:true,disposition:'preserved'});
  assert.deepEqual(await inventory(root),before);
  assert.equal((await author(changed,{overwrite:true})).status,'qualified');
  const after=await inventory(root);assert.equal(after[childPath],before[childPath]);
  assert.notEqual(canonicalC14nV2SelfState(await readFile(path.join(root,evidencePath),'utf8')).declaredValue,oldDigest);
});
if (!cli) {
  test('stage input exception preserves predecessor, even with keep-invalid and preflight',async t=>{
    const {root,author}=await fixture(t);const before=await inventory(root);
    const runtime={get defaultSchemaMaterialPaths(){throw Error('injected-stage-input-failure');}};
    for (const flags of [{overwrite:true},{overwrite:true,preflight:true},{overwrite:true,'keep-invalid':true},{overwrite:true,preflight:true,'keep-invalid':true}]) {
      await assert.rejects(()=>author(changed,flags,runtime),/injected-stage-input-failure/);
      assert.deepEqual(await inventory(root),before);
    }
    const newPath='.topics/new/001-1-evidence.trace.md';
    await assert.rejects(()=>author(changed,{path:newPath,'keep-invalid':true,preflight:true},runtime),/injected-stage-input-failure/);
    assert.deepEqual(await inventory(root),before);
    await assert.rejects(()=>author(changed,{path:newPath,'keep-invalid':true},runtime),/injected-stage-input-failure/);
    assert.ok((await readFile(path.join(root,newPath),'utf8')).includes('Changed candidate'));
    assert.equal((await inventory(root))[statePath],before[statePath]);
  });
  test('external input drift during qualification blocks and never restores over newer bytes',async t=>{
    const {root,author}=await fixture(t);const before=await inventory(root);
    const {writeFileSync}=await import('node:fs');
    const runtime={get defaultSchemaMaterialPaths(){writeFileSync(path.join(root,evidencePath),'external later bytes');return [];}};
    await assert.rejects(()=>author(changed,{overwrite:true},runtime),/input-drift/);
    assert.equal(await readFile(path.join(root,evidencePath),'utf8'),'external later bytes');
    assert.equal((await inventory(root))[statePath],before[statePath]);
  });
}

test('Decision overwrite preflight preserves governing bytes', async t => {
  const {root,author}=await fixture(t);
  const decisionPath='.topics/work/author/001-2-decision.trace.md';
  const decision='# Fixture Decision\n\n## Decision\n\n- State: provisional\n- Decision: use the original bounded fixture contract, pending review.\n';
  const flags={schema:'tiinex.decision.v1',path:decisionPath,parent:taskPath};
  assert.equal((await author(decision,flags)).status,'qualified');
  const before=await inventory(root);
  const r=await author(decision.replace('original bounded','changed bounded'),{...flags,overwrite:true,preflight:true});
  assert.equal(r.status,'qualified-preflight');assert.deepEqual(r.artifact.predecessor,{present:true,disposition:'preserved'});assert.deepEqual(await inventory(root),before);
});
