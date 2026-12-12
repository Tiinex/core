import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, rename, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const recoveredRoot=process.env.TIINEX_AUTHOR_REGRESSION_RUNTIME_ROOT;
const moduleUrl=(filename)=>recoveredRoot?pathToFileURL(path.join(recoveredRoot,'src/tooling/portable/adapters/node',filename)).href:new URL(`../src/tooling/portable/adapters/node/${filename}`,import.meta.url).href;
const { readAuthorSnapshot, commitQualifiedAuthor }=await import(moduleUrl('author.transaction.js'));
const { recoverPortableLineageMaintenanceTransactions }=await import(moduleUrl('lineage.maintenance.transaction.js'));
const { enumerateNodeWorkspace }=await import(moduleUrl('handoff.manufacture.enumeration.js'));
const artifactPath='.topics/001-test.trace.md', statePath='.tiinex/continuation.json';
const oldArtifact=Buffer.from('original\r\n'), oldState=Buffer.from('{"old":true}\r\n');
const markdown='qualified replacement\n',stateMarkdown='{"new":true}\n';
async function fixture(t) {
  const root=await mkdtemp(path.join(os.tmpdir(),'tix-author-commit-'));t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(path.join(root,'.topics'));await mkdir(path.join(root,'.tiinex'));
  await writeFile(path.join(root,artifactPath),oldArtifact);await writeFile(path.join(root,statePath),oldState);
  return {workspaceRoot:root, artifact:await readAuthorSnapshot(root,artifactPath), state:await readAuthorSnapshot(root,statePath), markdown,stateMarkdown};
}
async function assertOriginal(root) {
  assert.deepEqual(await readFile(path.join(root,artifactPath)),oldArtifact);
  assert.deepEqual(await readFile(path.join(root,statePath)),oldState);
  assert.deepEqual(await readdir(path.join(root,'.tiinex')),['continuation.json']);
}
for(const phase of ['prepared','sources-staged','artifact-published','state-published','outputs-written']) test(`author commit failure at ${phase} preserves predecessor and state`,async t=>{
  const f=await fixture(t);
  await assert.rejects(()=>commitQualifiedAuthor({...f,onPhase:async p=>{if(p===phase)throw Error('injected-commit-failure');}}),/injected-commit-failure/);
  await assertOriginal(f.workspaceRoot);
});
test('ordinary transaction checks drift after staging, before mutation',async t=>{
  const f=await fixture(t);
  await assert.rejects(()=>commitQualifiedAuthor({...f,onPhase:async p=>{if(p==='prepared')await writeFile(path.join(f.workspaceRoot,artifactPath),'later bytes');}}),/input-drift/);
  assert.equal(await readFile(path.join(f.workspaceRoot,artifactPath),'utf8'),'later bytes');
  assert.deepEqual(await readFile(path.join(f.workspaceRoot,statePath)),oldState);
  assert.deepEqual(await readdir(path.join(f.workspaceRoot,'.tiinex')),['continuation.json']);
});
test('parallel cooperating author cannot take held commit lock',async t=>{
  const f=await fixture(t);let start,release;
  const started=new Promise(resolve=>{start=resolve;});const hold=new Promise(resolve=>{release=resolve;});
  const first=commitQualifiedAuthor({...f,onPhase:async p=>{if(p==='prepared'){start();await hold;}}});
  try {await started;await assert.rejects(()=>commitQualifiedAuthor({...f,markdown:'competing candidate'}),/lock-blocked/);}finally{release();await first;}
  assert.equal(await readFile(path.join(f.workspaceRoot,artifactPath),'utf8'),markdown);
  assert.equal(await readFile(path.join(f.workspaceRoot,statePath),'utf8'),stateMarkdown);
});
for(const phase of ['sources-staged','artifact-published','state-published']) test(`hard process interruption at ${phase} is recoverable`,async t=>{
  const f=await fixture(t);const authorModuleUrl=moduleUrl('author.transaction.js');
  const script=`import {readAuthorSnapshot,commitQualifiedAuthor} from ${JSON.stringify(authorModuleUrl)};
const root=${JSON.stringify(f.workspaceRoot)};
await commitQualifiedAuthor({workspaceRoot:root,artifact:await readAuthorSnapshot(root,${JSON.stringify(artifactPath)}),state:await readAuthorSnapshot(root,${JSON.stringify(statePath)}),markdown:${JSON.stringify(markdown)},stateMarkdown:${JSON.stringify(stateMarkdown)},onPhase:async p=>{if(p===${JSON.stringify(phase)})process.exit(84);}});`;
  const proc=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',timeout:15000});assert.equal(proc.status,84,proc.stderr);
  assert.equal((await enumerateNodeWorkspace(f.workspaceRoot)).status,'pending-local-transaction');
  const recovered=await recoverPortableLineageMaintenanceTransactions({workspaceRoots:{'common-author':f.workspaceRoot}});
  assert.equal(recovered.status,'ready',JSON.stringify(recovered.findings));assert.equal(recovered.transactions[0].disposition,'rolled-back');
  await assertOriginal(f.workspaceRoot);
  assert.equal((await enumerateNodeWorkspace(f.workspaceRoot)).status,'qualified-complete');
});
test('later external bytes during commit require recovery instead of deletion',async t=>{
  const f=await fixture(t);
  await assert.rejects(()=>commitQualifiedAuthor({...f,onPhase:async p=>{if(p==='artifact-published'){await writeFile(path.join(f.workspaceRoot,artifactPath),'external later work');throw Error('injected conflict');}}}),/recovery-required/);
  assert.equal(await readFile(path.join(f.workspaceRoot,artifactPath),'utf8'),'external later work');
  const dirs=await readdir(path.join(f.workspaceRoot,'.tiinex/lineage-maintenance-transactions'));assert.equal(dirs.length,1);
  assert.deepEqual(await readFile(path.join(f.workspaceRoot,'.tiinex/lineage-maintenance-transactions',dirs[0],'backup',artifactPath)),oldArtifact);
  assert.deepEqual(await readFile(path.join(f.workspaceRoot,'.tiinex/lineage-maintenance-transactions',dirs[0],'backup',statePath)),oldState);
});

test('reviewed descendant writes roll back with focus and state on injected publication failure',async t=>{const f=await fixture(t);const p='.topics/001-1-child.trace.md';const original=Buffer.from('original child\r\n');await writeFile(path.join(f.workspaceRoot,p),original);const snapshot=await readAuthorSnapshot(f.workspaceRoot,p);await assert.rejects(()=>commitQualifiedAuthor({...f,dependentChanges:[{snapshot,markdown:'qualified child\n'}],onPhase:async phase=>{if(phase==='dependent-published')throw Error('injected-dependent-failure');}}),/injected-dependent-failure/);await assertOriginal(f.workspaceRoot);assert.deepEqual(await readFile(path.join(f.workspaceRoot,p)),original);});

test('hard process interruption during reviewed descendant publication recovers the complete original byte set',async t=>{const f=await fixture(t);const p='.topics/001-1-child.trace.md';const original=Buffer.from('original child\r\n');await writeFile(path.join(f.workspaceRoot,p),original);const authorModuleUrl=moduleUrl('author.transaction.js');const script=`import {readAuthorSnapshot,commitQualifiedAuthor} from ${JSON.stringify(authorModuleUrl)}; const root=${JSON.stringify(f.workspaceRoot)};await commitQualifiedAuthor({workspaceRoot:root,artifact:await readAuthorSnapshot(root,${JSON.stringify(artifactPath)}),state:await readAuthorSnapshot(root,${JSON.stringify(statePath)}),markdown:${JSON.stringify(markdown)},stateMarkdown:${JSON.stringify(stateMarkdown)},dependentChanges:[{snapshot:await readAuthorSnapshot(root,${JSON.stringify(p)}),markdown:'new child'}],onPhase:async phase=>{if(phase==='dependent-published')process.exit(84);}});`;const proc=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',timeout:15000});assert.equal(proc.status,84,proc.stderr);assert.equal((await enumerateNodeWorkspace(f.workspaceRoot)).status,'pending-local-transaction');const recovered=await recoverPortableLineageMaintenanceTransactions({workspaceRoots:{'common-author':f.workspaceRoot}});assert.equal(recovered.status,'ready',JSON.stringify(recovered.findings));assert.equal(recovered.transactions[0].disposition,'rolled-back');await assertOriginal(f.workspaceRoot);assert.deepEqual(await readFile(path.join(f.workspaceRoot,p)),original);});

// Removal extends the very same journal; a process death must never turn a
// staged simplification into an irreversible disappearance before commit.
for(const phase of ['source-backed-up','sources-staged','artifact-removed','outputs-written','committed'])test(`removal transaction recovers exact ${phase==='committed'?'postimage':'preimage'} after interruption at ${phase}`,async t=>{
 const f=await fixture(t),keep='.topics/002-keep.trace.md',keepBefore=Buffer.from('original retained\r\n'),keepAfter='updated retained\n';await writeFile(path.join(f.workspaceRoot,keep),keepBefore);
 const script=`import {readAuthorSnapshot,commitQualifiedLocalChanges} from ${JSON.stringify(moduleUrl('author.transaction.js'))};const root=${JSON.stringify(f.workspaceRoot)};const a=await readAuthorSnapshot(root,${JSON.stringify(artifactPath)}),b=await readAuthorSnapshot(root,${JSON.stringify(keep)}),s=await readAuthorSnapshot(root,${JSON.stringify(statePath)});await commitQualifiedLocalChanges({workspaceRoot:root,snapshots:[a,b,s],changes:[{snapshot:a,bytes:null},{snapshot:b,bytes:Buffer.from(${JSON.stringify(keepAfter)})},{snapshot:s,bytes:Buffer.from(${JSON.stringify(stateMarkdown)})}],onPhase:async p=>{if(p===${JSON.stringify(phase)})process.exit(84);}});`;
 const proc=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',timeout:15000});assert.equal(proc.status,84,proc.stderr);assert.equal((await enumerateNodeWorkspace(f.workspaceRoot)).status,'pending-local-transaction');
 const recovered=await recoverPortableLineageMaintenanceTransactions({workspaceRoots:{'common-author':f.workspaceRoot}});assert.equal(recovered.status,'ready',JSON.stringify(recovered.findings));
 if(phase==='committed'){assert.equal(recovered.transactions[0].disposition,'finalized-commit');await assert.rejects(()=>readFile(path.join(f.workspaceRoot,artifactPath)),{code:'ENOENT'});assert.equal(await readFile(path.join(f.workspaceRoot,keep),'utf8'),keepAfter);assert.equal(await readFile(path.join(f.workspaceRoot,statePath),'utf8'),stateMarkdown);}else{assert.equal(recovered.transactions[0].disposition,'rolled-back');await assertOriginal(f.workspaceRoot);assert.deepEqual(await readFile(path.join(f.workspaceRoot,keep)),keepBefore);}
 assert.equal((await enumerateNodeWorkspace(f.workspaceRoot)).status,'qualified-complete');
});
for(const phase of ['artifact-removed','committed'])test(`reoccupied removed path blocks ${phase} recovery without touching new bytes or backup`,async t=>{
 const f=await fixture(t);const script=`import {readAuthorSnapshot,commitQualifiedLocalChanges} from ${JSON.stringify(moduleUrl('author.transaction.js'))};const root=${JSON.stringify(f.workspaceRoot)},a=await readAuthorSnapshot(root,${JSON.stringify(artifactPath)});await commitQualifiedLocalChanges({workspaceRoot:root,snapshots:[a],changes:[{snapshot:a,bytes:null}],onPhase:async p=>{if(p===${JSON.stringify(phase)})process.exit(84);}});`;
 const proc=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',timeout:15000});assert.equal(proc.status,84,proc.stderr);await writeFile(path.join(f.workspaceRoot,artifactPath),'new independent bytes');const recovered=await recoverPortableLineageMaintenanceTransactions({workspaceRoots:{'common-author':f.workspaceRoot}});assert.equal(recovered.status,'blocked');assert.equal(await readFile(path.join(f.workspaceRoot,artifactPath),'utf8'),'new independent bytes');const dirs=await readdir(path.join(f.workspaceRoot,'.tiinex/lineage-maintenance-transactions'));assert.equal(dirs.length,1);assert.deepEqual(await readFile(path.join(f.workspaceRoot,'.tiinex/lineage-maintenance-transactions',dirs[0],'backup',artifactPath)),oldArtifact);
});


test('recovery refuses a redirected physical ancestor and preserves deletion backup', {skip:process.platform==='win32'}, async t=>{
 const f=await fixture(t),outside=await mkdtemp(path.join(os.tmpdir(),'tix-outside-recovery-'));t.after(()=>rm(outside,{recursive:true,force:true}));
 const script=`import {readAuthorSnapshot,commitQualifiedLocalChanges} from ${JSON.stringify(moduleUrl('author.transaction.js'))};const root=${JSON.stringify(f.workspaceRoot)},a=await readAuthorSnapshot(root,${JSON.stringify(artifactPath)});await commitQualifiedLocalChanges({workspaceRoot:root,snapshots:[a],changes:[{snapshot:a,bytes:null}],onPhase:async p=>{if(p==='artifact-removed')process.exit(84);}});`;
 const proc=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',timeout:15000});assert.equal(proc.status,84,proc.stderr);const local=path.join(f.workspaceRoot,'.topics');await rename(local,local+'-original');await symlink(outside,local,'dir');
 const recovered=await recoverPortableLineageMaintenanceTransactions({workspaceRoots:{'common-author':f.workspaceRoot}});assert.equal(recovered.status,'blocked');assert.ok(recovered.findings.some(f=>f.code==='lineage-maintenance.recovery.unsafe-path'));assert.deepEqual(await readdir(outside),[]);const dirs=await readdir(path.join(f.workspaceRoot,'.tiinex/lineage-maintenance-transactions'));assert.deepEqual(await readFile(path.join(f.workspaceRoot,'.tiinex/lineage-maintenance-transactions',dirs[0],'backup',artifactPath)),oldArtifact);
 await rm(local);await rename(local+'-original',local);const final=await recoverPortableLineageMaintenanceTransactions({workspaceRoots:{'common-author':f.workspaceRoot}});assert.equal(final.status,'ready');await assertOriginal(f.workspaceRoot);
});
