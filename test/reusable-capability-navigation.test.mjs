import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { mkdtemp, mkdir, writeFile, rm, symlink, readdir, readFile } from 'node:fs/promises';
import { projectBriefCatalog } from '../src/tooling/portable/adapters/cli/cli.catalog.js';
import { projectCommonCliDefaultOutput } from '../src/tooling/portable/adapters/cli/cli.common-output.js';
import { runScaffoldPlanCli } from '../src/tooling/portable/adapters/cli/cli.scaffold-plan.js';
import { discoverLocalTiinexContentSource } from '../src/tooling/portable/adapters/node/contentSource.discovery.js';
import { runPortableCli } from '../src/tooling/portable/adapters/cli/cli.run.js';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';

const runtime = {commandInvocation:{executable:process.execPath,entrypoint:'/runtime/tools/tiinex-portable.mjs'}};
const row = {sourceId:'@example/content',artifactPath:'.topics/.processes/root.trace.md',title:'Example process',summary:'Bounded role guidance',sha256:'example'};
const catalog = {schema:'tiinex.portable.reusable-content-catalog.v1',status:'ready',entries:{status:'ready',entries:[{sourceId:row.sourceId,artifactPath:'.topics/.entries/purpose.trace.md',canonicalIdentifier:'example.entry.v1',entryKind:'purpose',label:'Example entry',summary:'Cultivate roles',readQualified:true},{sourceId:row.sourceId,artifactPath:'.topics/.entries/target.trace.md',canonicalIdentifier:'example.target.v1',entryKind:'target',label:'Example host',summary:'Host constraints',readQualified:true}]},processes:{status:'ready',processes:[{...row,schemaId:'tiinex.process.v1'},{...row,artifactPath:'.topics/.processes/step.trace.md',title:'Role step',schemaId:'tiinex.transition.definition.v1'}]},scaffolds:{status:'ready',scaffolds:[{...row,handle:'example.workspace-role.v1',name:'Role scaffold',purpose:'Role root',targetKind:'workspace-root',readQualified:true,parsed:{irrelevant:'not projected'}}]},schemas:{state:'ready',total:111,matching:1,entries:[{schemaId:'tiinex.party.role.v1'}]},documentation:{entries:[]}};

test('brief navigation keeps typed roots distinct, exact source coordinates and unavailable schema/Entry state visible', () => {
  const original=JSON.stringify(catalog);
  const brief=projectBriefCatalog(catalog,runtime);
  assert.equal(brief.status,'ready');
  assert.equal(brief.processes.roots,1);
  assert.equal(brief.entries.total,2);
  assert.deepEqual(brief.entries.kinds,{purpose:1,target:1,other:0});
  assert.equal(brief.methodSelection.targetKind,'target');
  assert.equal(brief.methodSelection.purposeKind,'purpose');
  assert.match(brief.methodSelection.boundary,/Explicit and independently discovered choices use the same qualified guidance/);
  assert.equal(brief.processes.total,2);
  assert.equal(brief.processes.processes[0].schemaId,'tiinex.process.v1');
  assert.equal(brief.processes.relatedMatches.length,0);
  assert.equal(brief.scaffolds.scaffolds[0].parsed,undefined);
  assert.equal(brief.scaffolds.scaffolds[0].sourceId,row.sourceId);
  assert.equal(brief.schemas.total,111);
  assert.equal(brief.schemas.entries.length,0);
  assert.deepEqual(brief.navigation.readExact.invocation.args.slice(1),['read-content','--source','<source-id>','--path','<artifact-or-source-path>']);
  const role=projectBriefCatalog(catalog,runtime,'role');
  assert.equal(role.entries.entries.length,1);
  assert.equal(role.entries.total,2);
  assert.deepEqual(role.entries.kinds,brief.entries.kinds);
  assert.equal(role.processes.relatedMatches[0].schemaId,'tiinex.transition.definition.v1');
  assert.equal(role.schemas.entries[0].schemaId,'tiinex.party.role.v1');
  assert.equal(projectBriefCatalog({...catalog,entries:{status:'blocked',reasonCode:'entry-contract-unavailable'}},runtime).entries.reasonCode,'entry-contract-unavailable');
  assert.equal(JSON.stringify(catalog),original);
});

test('ready blank Workspace orientation provides executable runtime catalog separately from carried inventory', () => {
  const input={status:'ready',workspaces:[{id:'blank',qualification:'qualified'}],routes:[],entrypoint:{projection:{}}};
  const parsed={command:'orient-handoff-package',positionals:['blank.zip'],flags:{}};
  for(const full of [false,true]) {
    const result=projectCommonCliDefaultOutput(input,{...parsed,flags:{full}},runtime);
    assert.deepEqual(result.groundingNavigation.reusableCatalog.invocation.args.slice(1),['catalog','--brief','--json']);
    assert.deepEqual(result.groundingNavigation.compareSchemaChoices.invocation.args.slice(1),['catalog','--view','schemas','--json','--schema-ids','<exact-schema-id,id,...>']);
    assert.equal(result.groundingNavigation.entryInventory.command,'discover-carrier-frontier');
    assert.equal(result.groundingNavigation.artifactInventory.command,'discover-carrier-frontier');
    assert.deepEqual(result.groundingNavigation.carriedArtifactSearch.invocation.args.slice(-5),['--view','search','--query','<text>','--brief']);
    assert.deepEqual(result.groundingNavigation.pairedCarriedArtifactSearch.invocation.args.slice(-7),['--view','search','--query','<text>','--compare-carrier','<other-qualified-carrier.zip>','--brief']);
    assert.deepEqual(result.groundingNavigation.materializeExactSource.invocation.args.slice(1),['materialize-carried-member','blank.zip','--focus','<exact-workspace/path>','--output','<new-local-file>']);
    assert.equal(result.sessionScratch.workingLocation.bindExistingLocalWork.command,'init-workspace');
    assert.deepEqual(result.groundingNavigation.focusKnowledge.invocation.args.slice(-5),['--view','focus','--focus','<exact-workspace/path>','--read-content']);
    assert.equal(result.groundingNavigation.readExactSource,result.groundingNavigation.focusKnowledge.cli);
    assert.match(result.groundingNavigation.readExactSource,/--view focus --focus/);
    assert.ok(!result.groundingNavigation.readExactSource.endsWith('--brief'));
    if (!full) assert.deepEqual(result.capabilities.workingSetDecision.materializeSameWork.invocation.args.slice(-5),['blank.zip','--workspace','<exact-qualified-workspace-id>','--output','<new-local-working-directory>']);
    assert.deepEqual(result.groundingNavigation.memberInventory.invocation.args.slice(-5),['--view','members','--workspace','<id>','--brief']);
    assert.match(result.groundingNavigation.memberInventoryBoundary,/ordinary carried members are separate/);
    assert.equal(result.groundingNavigation.scaffoldPlan.command,'plan-scaffold');
    assert.match(result.groundingNavigation.reusableContentBoundary,/distinct/);
    assert.equal(result.selection??null,null);
  }
  assert.equal(projectCommonCliDefaultOutput({...input,status:'blocked'},parsed,runtime).groundingNavigation,null);
});

test('bootstrap-only compact and full orientation expose reusable content, not fictitious carried material', () => {
  const input={status:'ready',workspaces:[],routes:[],entrypoint:{projection:{}}};
  const parsed={command:'orient-handoff-package',positionals:['bootstrap.zip']};
  for(const full of [false,true]) {
    const result=projectCommonCliDefaultOutput(input,{...parsed,flags:{full}},runtime);
    assert.deepEqual(result.groundingNavigation.reusableCatalog.invocation.args.slice(1),['catalog','--brief','--json']);
    assert.deepEqual(result.groundingNavigation.compareSchemaChoices.invocation.args.slice(1),['catalog','--view','schemas','--json','--schema-ids','<exact-schema-id,id,...>']);
    assert.equal(result.groundingNavigation.scaffoldPlan.command,'plan-scaffold');
    assert.equal(result.groundingNavigation.readExactRuntimeContent.command,'read-content');
    assert.equal(result.groundingNavigation.readExactSource,undefined);
    assert.equal(result.groundingNavigation.materializeExactSource,undefined);
    assert.equal(result.groundingNavigation.taskInventory,undefined);
    assert.equal(result.groundingNavigation.memberInventory,undefined);
    assert.equal(result.groundingNavigation.carriedArtifactSearch,undefined);
    assert.equal(result.groundingNavigation.pairedCarriedArtifactSearch,undefined);
    assert.equal(result.groundingBaseline,null);
    assert.equal(result.sessionScratch.operation,'init-workspace');
    assert.equal(result.selection??null,null);
    assert.equal(result.authority??null,null);
  }
  const blocked=projectCommonCliDefaultOutput({...input,status:'blocked'},{...parsed,flags:{}},runtime);
  assert.equal(blocked.groundingNavigation,null);
  assert.equal(blocked.sessionScratch,null);
});

const scaffold = (handle, entries, kind='workspace-root') => sealC14nV2Self(`# Continuity Context\n\n- Envelope Schema: tiinex.root.v1\n- Current\n  - Current Schema: tiinex.scaffold.v1\n  - Created At: 2026-12-07 00:00:00\n  - Summary: Fixture scaffold\n\n---\n\n# Fixture Scaffold\n\n## Scaffold Identity\n\n- Scaffold Handle: ${handle}\n- Scaffold Name: Fixture Scaffold\n- Scaffold Kind: workspace\n- Version: 1\n\n## Target Boundary\n\n- Target Kind: ${kind}\n- Target Root Meaning: selected root\n- Root Binding Policy: explicit-invocation\n\n## Structural Entries\n\n${entries.map(([p,k,role])=>`- ${p}\n  - Path: ${p}\n  - Entry Kind: ${k}\n  - Presence: required\n  - Entry Role: ${role}`).join('\n')}\n\n## Composition\n\n- Composition Policy: additive\n- Duplicate Entry Policy: exact-duplicate-allowed\n\n## Conflict Policy\n\n- Existing Compatible Material: no-op\n- Existing Conflicting Material: block\n- Unknown Existing Material: preserve\n- Deletion Policy: never\n\n## Generation Bindings\n\n- none\n\n## Validation Boundary\n\n- Qualification Rule: exact Scaffold\n- Planning Rule: read-only\n- Apply Rule: separate\n- Failure Policy: fail-closed\n\n## Interpretation Limits\n\n- Does Not Establish: authority\n- Must Not Be Used To Claim: apply\n\n---\n\n# Continuity Integrity\n\n- sha256-base64url-c14n-v2\n  - Towards: self\n  - Value: `).markdown;

async function fixture(t) {
  const scratch=await mkdtemp(path.join(os.tmpdir(),'tiinex-scaffold-cli-'));
  t.after(()=>rm(scratch,{recursive:true,force:true}));
  const content=path.join(scratch,'content'), root=path.join(scratch,'workspace');
  await mkdir(path.join(content,'.topics/.scaffolds'),{recursive:true});
  await mkdir(path.join(root,'.topics'),{recursive:true});
  await writeFile(path.join(root,'.topics','unrelated.txt'),'preserve me');
  await writeFile(path.join(content,'package.json'),JSON.stringify({name:'@example/scaffolds',version:'1.0.0'}));
  for(const [h,entries,kind] of [['base',[['.topics','directory','topics']]],['role',[['.topics/roles','directory','roles']]],['organization',[['.topics/roles','directory','roles'],['.topics/initiatives','directory','initiatives']]],['file',[['.topics/roles','file','roles']]],['other',[['x','directory','x']],'repository-root'],['unsafe',[['.topics/con','directory','bad']]]]) {
    await writeFile(path.join(content,'.topics/.scaffolds',h+'.trace.md'),scaffold(`example.${h}.v1`,entries,kind));
  }
  const source=await discoverLocalTiinexContentSource({root:content});
  assert.equal(source.status,'ready');
  const selected={...runtime,contentSources:[source]};
  const plan=(handles,at=root)=>runScaffoldPlanCli({flags:{root:at,handles},positionals:[]},selected);
  return {root,plan,selected,scratch};
}

test('selected scaffold adapter composes exact duplicate entries, proposes only missing structure and performs no writes', async t => {
  const f=await fixture(t);
  const plan=await f.plan('example.base.v1,example.role.v1,example.organization.v1');
  assert.equal(plan.status,'ready',JSON.stringify(plan));
  assert.equal(plan.mutationPerformed,false);
  assert.equal(plan.targetRoot,f.root);
  assert.equal(plan.sources.length,3);
  assert.deepEqual(plan.actions.map(a=>[a.path,a.action]),[['.topics','preserve'],['.topics/roles','create-directory'],['.topics/initiatives','create-directory']]);
  assert.deepEqual(await readdir(path.join(f.root,'.topics')),['unrelated.txt']);
  await mkdir(path.join(f.root,'.topics/roles'));
  assert.equal((await f.plan('example.role.v1')).actions[0].action,'preserve');
  assert.equal(await readFile(path.join(f.root,'.topics/unrelated.txt'),'utf8'),'preserve me');
  const out=[];
  const code=await runPortableCli(['plan-scaffold','--root',f.root,'--handles','example.role.v1'],{log:x=>out.push(x),error:x=>out.push(x)},f.selected);
  assert.equal(code,0);
  assert.equal(JSON.parse(out.at(-1)).actions[0].action,'preserve');
});

test('selected scaffold adapter blocks missing roots, aliases, unknown handles, incompatible composition, ancestor and leaf conflicts', async t=>{
  const f=await fixture(t);
  for(const [handles,root] of [['example.unknown.v1',f.root],['example.role.v1,example.role.v1',f.root],['example.role.v1',path.join(f.root,'missing')],['example.role.v1,example.file.v1',f.root],['example.other.v1',f.root],['example.unsafe.v1',f.root]]) {
    const plan=await f.plan(handles,root);assert.equal(plan.status,'blocked',JSON.stringify(plan));assert.equal(plan.mutationPerformed,false);
  }
  await writeFile(path.join(f.root,'.topics/roles'),'file collision');
  assert.equal((await f.plan('example.role.v1')).status,'blocked');
  const ancestor=path.join(f.scratch,'ancestor');await mkdir(ancestor);await writeFile(path.join(ancestor,'.topics'),'not a directory');
  assert.equal((await f.plan('example.role.v1',ancestor)).findings[0].code,'scaffold.cli.ancestor-conflict');
  if(process.platform!=='win32') {
    const alias=path.join(f.scratch,'alias');await symlink(f.root,alias,'dir');
    assert.equal((await f.plan('example.role.v1',alias)).status,'blocked');
    await rm(path.join(f.root,'.topics/roles'));await symlink(f.scratch,path.join(f.root,'.topics/roles'),'dir');
    assert.equal((await f.plan('example.role.v1')).findings[0].code,'scaffold.cli.target-unsafe');
  }
});
