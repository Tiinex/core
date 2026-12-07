import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runPortableCli } from '../src/tooling/portable/adapters/cli/cli.run.js';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { C14N_V2_VALIDATOR_TARGET } from '../src/integrity/integrity.methodReference.js';
import { currentSchemaTarget } from './helpers/current-schema-targets.mjs';

async function invoke(...args) {
  const lines=[];
  const code=await runPortableCli(args,{log:x=>lines.push(x),error:x=>lines.push(x)});
  assert.equal(lines.length,1);
  return {code,result:JSON.parse(lines[0])};
}
function descriptor(title) {
  return sealC14nV2Self(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${currentSchemaTarget('tiinex.root.v1')})\n- Current\n  - Current Schema: [tiinex.workspace.v1](${currentSchemaTarget('tiinex.workspace.v1')})\n  - Created At: 2026-09-21 20:00:00\n  - Authors: Fixture\n  - Summary: ${title} Workspace.\n  - Status: active/local\n\n---\n\n# ${title}\n\n## Workspace Entrypoints\n\n### Repository source\n\n- Source Kind: local-directory\n- Repository: Example/shared\n- Root Path: .\n- Repo Files Discovery: on\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`).markdown;
}
test('one runtime returns exact independent root receipts without merging shared Workspace identities',async t=>{
  const scratch=await mkdtemp(path.join(tmpdir(),'tiinex-independent-'));
  t.after(()=>rm(scratch,{recursive:true,force:true}));
  const roots=['one','two','empty'].map(id=>path.join(scratch,id));
  for(const root of roots) await mkdir(root);
  for(const root of roots.slice(0,2)) {
    await mkdir(path.join(root,'.topics/.workspaces'),{recursive:true});
    await writeFile(path.join(root,'.topics/.workspaces/shared.workspace.md'),descriptor(path.basename(root)));
  }
  const singles=[];
  for(const root of roots) singles.push(await invoke('project-workspace-package-sources',root,'--compact'));
  const batch=await invoke('project-workspace-package-sources',...roots,'--independent-roots','--compact');
  assert.equal(batch.code,0,JSON.stringify(batch));
  assert.equal(batch.result.schema,'tiinex.portable.independent-workspace-package-sources.v1');
  assert.deepEqual(batch.result.roots,roots.map((root,i)=>({root,result:singles[i].result})));
  assert.equal(singles[0].result.status,'ready');
  assert.equal(singles[1].result.status,'ready');
  for(const args of [[roots[0],roots[0],'--independent-roots'],[roots[0],'--independent-roots','yes'],[roots[0],'--independent-roots','--unrecognized'],['--independent-roots']]) {
    const rejected=await invoke('project-workspace-package-sources',...args);
    assert.notEqual(rejected.code,0,JSON.stringify(rejected));
  }
});
