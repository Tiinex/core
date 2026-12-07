import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const entry = process.env.TIINEX_DESTINATION_REGRESSION_ENTRY || fileURLToPath(new URL('../tools/tiinex-portable.mjs', import.meta.url));
const relative = '.topics/001-probe.trace.md';
async function fixture(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'tiinex-destination-'));
  t.after(() => rm(dir, {recursive:true,force:true}));
  const cwd = path.join(dir,'unrelated'), owner = path.join(dir,'intended'), other = path.join(dir,'other');
  for (const root of [cwd,owner,other]) await mkdir(root);
  const body = path.join(dir,'body.md');
  await writeFile(body, '# Probe\n\n## Current Read\n\nA meaningful local write-boundary test.\n\n## Design Direction\n\nPreserve the intended destination.\n');
  const invoke = (...args) => {
    const p = spawnSync(process.execPath,[entry,'author',...args,'--schema','tiinex.topic.v1','--path',relative,'--body',body,'--no-parent','--authors','Fixture'],{cwd,encoding:'utf8',timeout:60000,env:process.env});
    assert.ifError(p.error);
    return {code:p.status,output:JSON.parse(p.stdout || p.stderr)};
  };
  return {cwd,owner,other,invoke};
}

test('root alias binds preflight and write even when cwd is unrelated',async t=>{
  const f=await fixture(t);const pre=f.invoke('--root',f.owner,'--preflight');
  assert.equal(pre.code,0,JSON.stringify(pre.output));assert.equal(pre.output.status,'qualified-preflight');
  assert.equal(pre.output.workspaceRoot,f.owner);assert.equal(pre.output.artifact.absolutePath,path.join(f.owner,relative));
  assert.deepEqual(await readdir(f.owner),[]);assert.deepEqual(await readdir(f.cwd),[]);
  const apply=f.invoke('--root',f.owner,'--expected-absolute-path',pre.output.artifact.absolutePath);
  assert.equal(apply.code,0,JSON.stringify(apply.output));assert.equal(apply.output.status,'qualified');
  assert.equal(apply.output.artifact.absolutePath,pre.output.artifact.absolutePath);
  assert.match(await readFile(path.join(f.owner,relative),'utf8'),/meaningful local write-boundary/);
  assert.deepEqual(await readdir(f.cwd),[]);
});
test('missing, contradictory and valueless root selectors fail without local writes',async t=>{
  const f=await fixture(t);
  for(const [args,expected] of [[[],/workspace.required/],[['.','--workspace-root',f.owner],/argument.unsupported/],[['--root',f.owner,'--root',f.other],/argument.repeated/],[['--root',f.owner,'--directory','.topics/other'],/path-and-directory.conflict/],[['--root',f.owner,'--preflight','false'],/boolean-required/],[['--root'],/workspace.invalid/],[['--workspace',f.owner,'--root',f.other],/workspace.conflict/],[[f.owner,'--workspace',f.other].flat(),/workspace.conflict/],[['--root',f.owner,'--expected-absolute-path',path.join(f.other,relative)],/destination-mismatch/]]) {
    const r=f.invoke(...args); assert.notEqual(r.code,0); assert.match(r.output.error,expected);
  }
  for(const d of [f.cwd,f.owner,f.other]) assert.deepEqual(await readdir(d),[]);
});
test('explicit independent roots, consistent aliases and intentional cwd remain usable',async t=>{
  const f=await fixture(t);
  for(const [args,root] of [[[f.owner,'--workspace',f.owner,'--root',f.owner],f.owner],[['--workspace',f.other],f.other],[['.'],f.cwd]]) {
    const r=f.invoke(...args,'--preflight');assert.equal(r.code,0,JSON.stringify(r.output));assert.equal(r.output.workspaceRoot,root);assert.equal(r.output.artifact.absolutePath,path.join(root,relative));
  }
  for(const d of [f.cwd,f.owner,f.other]) assert.deepEqual(await readdir(d),[]);
});
