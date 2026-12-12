import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readdir, readFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const entry = process.env.TIINEX_CREATION_REGRESSION_ENTRY || fileURLToPath(new URL('../tools/tiinex-portable.mjs', import.meta.url));
async function fixture(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'tiinex-creation-'));
  t.after(() => rm(dir, {recursive:true,force:true}));
  const root=path.join(dir,'workspace with spaces'),cwd=path.join(dir,'unrelated');await mkdir(root);await mkdir(cwd);
  const body=path.join(dir,'body with spaces.md');await writeFile(body,'# Probe\n\n## Current Read\n\nA locally scoped fixture.\n');
  const run = (args, executable=process.execPath) => {const p=spawnSync(executable,args,{cwd,encoding:'utf8',timeout:60000,env:process.env});assert.ifError(p.error);return {code:p.status,output:JSON.parse(p.stdout||p.stderr)};};
  const common=['--schema','tiinex.topic.v1','--body',body,'--authors','Fixture'];
  const author=(...args)=>run([entry,'author',root,...common,...args]);
  const apply=(pre,...extra)=>{const a=pre.creationContinuation.apply.invocation;assert.equal(a.entrypoint,entry);return run([...a.args,...extra],a.executable);};
  return {root,cwd,body,author,apply};
}

test('creation preflight preserves the chosen dimension across an asset-first write, without reallocation or overwrite',async t=>{
  const f=await fixture(t);const a=f.author('--directory','.topics/probes','--no-parent','--title','Probe with asset','--preflight');assert.equal(a.code,0,JSON.stringify(a.output));const pre=a.output;assert.equal(pre.status,'qualified-preflight');assert.equal(pre.creationContinuation.state,'exact-local-creation-proposed');assert.equal(pre.artifact.path,'.topics/probes/001-probe-with-asset.trace.md');assert.deepEqual(await readdir(f.root),[]);
  const placement=pre.creationContinuation.assetPlacement;assert.equal(placement.lineageDimension,'001');assert.equal(placement.targetDirectory,'.topics/probes');assert.equal(placement.inspectExistingBinaryAssets.requestTemplate.workspaceRoot,f.root);assert.equal(placement.inspectExistingBinaryAssets.requestTemplate.workspaceId,'<qualified-workspace-id>');assert.equal(placement.inspectExistingBinaryAssets.inspect.command,'inspect-asset-relocation-workspace');assert.equal(placement.inspectExistingBinaryAssets.apply.command,'apply-lineage-maintenance');
  const d=path.join(f.root,'.topics/probes');await mkdir(d,{recursive:true});const asset=path.join(d,'001-source-basis.json');await writeFile(asset,'{"basis":1}\n');await writeFile(f.body,'# Probe with asset\n\n## Current Read\n\nUse [source basis](001-source-basis.json).\n');
  const reallocated=f.author('--directory','.topics/probes','--no-parent','--title','Probe with asset','--preflight');assert.equal(reallocated.output.artifact.path,'.topics/probes/002-probe-with-asset.trace.md');
  const checked=f.apply(pre,'--preflight');assert.equal(checked.code,0,JSON.stringify(checked.output));assert.equal(checked.output.artifact.path,pre.artifact.path);assert.equal(checked.output.artifact.written,false);
  const written=f.apply(checked.output);assert.equal(written.code,0,JSON.stringify(written.output));assert.equal(written.output.status,'qualified');assert.equal(written.output.artifact.path,pre.artifact.path);assert.equal(await readFile(asset,'utf8'),'{"basis":1}\n');assert.match(await readFile(pre.artifact.absolutePath,'utf8'),/\(001-source-basis\.json\)/);const original=await readFile(pre.artifact.absolutePath);
  const repeat=f.apply(pre);assert.notEqual(repeat.code,0);assert.match(repeat.output.error,/path.exists/);assert.deepEqual(await readFile(pre.artifact.absolutePath),original);assert.deepEqual(await readdir(f.cwd),[]);
});

test('creation continuation binds the actual implicit Parent and does not inherit a later session Parent',async t=>{
  const f=await fixture(t);const p=f.author('--path','.topics/001-root.trace.md','--no-parent','--title','Root');assert.equal(p.output.status,'qualified');
  const pre=f.author('--directory','.topics','--title','Selected child','--preflight');assert.equal(pre.output.status,'qualified-preflight');assert.equal(pre.output.artifact.parentPath,'.topics/001-root.trace.md');
  const other=f.author('--path','.topics/002-other.trace.md','--no-parent','--title','Other');assert.equal(other.output.status,'qualified');
  const r=f.apply(pre.output);assert.equal(r.code,0,JSON.stringify(r.output));assert.equal(r.output.artifact.parentPath,'.topics/001-root.trace.md');assert.equal(r.output.artifact.path,pre.output.artifact.path);
});

test('creation projection does not reserve a path, does not project overwrite, and is absent on revision',async t=>{
  const f=await fixture(t);const pre=f.author('--directory','.topics','--no-parent','--title','Collision','--overwrite','--preflight');assert.equal(pre.output.status,'qualified-preflight');assert.ok(!pre.output.creationContinuation.apply.invocation.args.includes('--overwrite'));
  const dest=pre.output.artifact.absolutePath;await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,'other exact bytes\n');const bad=f.apply(pre.output);assert.notEqual(bad.code,0);assert.match(bad.output.error,/path.exists/);assert.equal(await readFile(dest,'utf8'),'other exact bytes\n');
  await rm(dest);const valid=f.apply(pre.output);assert.equal(valid.output.status,'qualified');const rev=f.author('--path',pre.output.artifact.path,'--overwrite','--preflight');assert.equal(rev.output.status,'qualified-preflight');assert.equal(rev.output.creationContinuation,undefined);
});
