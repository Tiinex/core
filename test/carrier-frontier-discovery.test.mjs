import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { discoverCarrierFrontier } from '../src/tooling/portable/adapters/node/carrierFrontier.discovery.js';
import { runPortableCli } from '../src/tooling/portable/adapters/cli/cli.run.js';
import { manufactureHandoffPackageV1Direct } from '../src/tooling/portable/handoff/handoffPackageV1.manufacture.js';
import { handoffPackageV1ZipBytes } from '../src/tooling/portable/handoff/handoffPackageV1.zip.js';
import { finalizeFile } from '../src/export/package.fileMap.js';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { C14N_V2_VALIDATOR_TARGET } from '../src/integrity/integrity.methodReference.js';
import { currentSchemaTarget } from './helpers/current-schema-targets.mjs';
const rootSchema = currentSchemaTarget('tiinex.root.v1');
const wsSchema = currentSchemaTarget('tiinex.workspace.v1');
const taskSchema = currentSchemaTarget('tiinex.task.v1');
const seal = (text) => sealC14nV2Self(text).markdown;
const ws = (id) => seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchema})\n- Current\n  - Current Schema: [tiinex.workspace.v1](${wsSchema})\n  - Created At: 2026-09-24 01:00:00\n  - Authors: Fixture\n  - Summary: ${id} Workspace.\n  - Status: active/local\n\n---\n\n# ${id}\n\n## Workspace Entrypoints\n\n### Source\n\n- Source Kind: local-directory\n- Repository: Example/${id}\n- Root Path: .\n- Repo Files Discovery: on\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
const task = (id, time) => seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchema})\n- Current\n  - Current Schema: [tiinex.task.v1](${taskSchema})\n  - Created At: ${time}\n  - Authors: Fixture\n  - Summary: ${id} Task.\n  - Status: ready/local\n\n---\n\n# ${id}\n\n## Objective\n\nInspect currentness without inventing it.\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);

test('carrier frontier reads qualified Workspace archives, sorts leaves but does not infer currentness', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'tiinex-carrier-frontier-'));
  try {
    const targets=[];const materializations=[];
    for(const [id,time] of [['one','2026-10-17 10:00:00'],['two','2026-10-19 10:00:00']]) {
      const wp = `.topics/.workspaces/tiinex-${id}.workspace.md`;
      targets.push({workspaceId:id,path:wp});
      materializations.push({id,entries:[
        finalizeFile({path:wp,mediaType:'text/markdown',content:ws(id)}),
        finalizeFile({path:`.topics/tasks/001-${id}.trace.md`,mediaType:'text/markdown',content:task(id,time)}),
        finalizeFile({path:'deliverables/reference.md',mediaType:'text/markdown',content:`# Reference for ${id}\n`})
      ]});
    }
    const assembled = manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'012-1',parentDimension:'012',checkpointKind:'progression'},workspaceMaterializations:materializations,workspaceTargets:targets,additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(assembled.status,'ready',JSON.stringify(assembled.findings));
    const carrier=path.join(dir,'test.handoff-package.zip');
    await writeFile(carrier,handoffPackageV1ZipBytes(assembled.bundle));
    assert.equal((await discoverCarrierFrontier({carrier,scope:'WRONG'})).reason,'scope-invalid');
    assert.equal((await discoverCarrierFrontier({carrier,limit:0})).reason,'limit-invalid');
    assert.equal((await discoverCarrierFrontier({carrier,limit:'abc'})).reason,'limit-invalid');
    const result=await discoverCarrierFrontier({carrier,limit:10});
    assert.equal(result.summary.qualifiedWorkspaces,2);
    assert.equal(result.memberInventory.total,2);
    const both = await discoverCarrierFrontier({carrier,view:'members',query:'reference.md',limit:1});
    assert.equal(both.feed.total,2);
    assert.equal(both.candidates[0].focusArg,'one/deliverables/reference.md');
    const otherMember = await discoverCarrierFrontier({carrier,view:'members',query:'reference.md',cursor:both.feed.nextCursor});
    assert.equal(otherMember.candidates[0].focusArg,'two/deliverables/reference.md');
    assert.notEqual(otherMember.candidates[0].sha256,both.candidates[0].sha256);
    assert.equal((await discoverCarrierFrontier({carrier,view:'members',workspace:'two',query:'reference.md',cursor:both.feed.nextCursor})).reason,'cursor-invalid-or-stale');
    const updatedMaterials=materializations.map(item=>({...item,entries:item.entries.map(entry=>item.id==='one'&&entry.path==='deliverables/reference.md'?finalizeFile({path:entry.path,mediaType:'text/markdown',content:'# revised reference\n'}):entry)}));
    const changed=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'012-2',parentDimension:'012',checkpointKind:'progression'},workspaceMaterializations:updatedMaterials,workspaceTargets:targets,additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(changed.status,'ready',JSON.stringify(changed.findings));
    const changedCarrier=path.join(dir,'changed.zip');
    await writeFile(changedCarrier,handoffPackageV1ZipBytes(changed.bundle));
    assert.equal((await discoverCarrierFrontier({carrier:changedCarrier,view:'members',query:'reference.md',cursor:both.feed.nextCursor})).reason,'cursor-invalid-or-stale');
    assert.equal(result.feed.total, result.summary.selectedTopologicalLeaves);
    assert.equal(result.feed.hasMore, false);
    assert.equal(result.feed.candidateKindCounts.task, 2);
    assert.equal(result.frontierReconciliation.scopeCandidateCount, result.feed.inScopeTotal);
    assert.deepEqual(result.frontierReconciliation.byWorkspace.map((x) => x.workspaceId), ['one','two']);
    assert.equal(result.frontierReconciliation.byKind.find((x) => x.artifactKind === 'task').workspacesRepresented, 2);
    assert.equal(result.frontierReconciliation.observedTaskContexts.total, 2);
    assert.equal(result.frontierReconciliation.observedTaskInventory.total, 2);
    assert.equal(result.frontierReconciliation.observedTaskInventory.withoutObservedLeafCandidates, 0);
    assert.equal(result.frontierReconciliation.evidenceShape.evidenceLeafCandidates, 0);
    assert.equal(result.frontierReconciliation.recentWindow.evidenceLeafCandidates, 0);
    assert.equal(result.frontierReconciliation.recentWindow.observedTaskContexts.length, 2);
    assert.equal(result.frontierReconciliation.observedTaskContexts.candidatesWithoutObservedTaskAncestor, 2);
    assert.equal(result.frontierReconciliation.recentWindow.representedWorkspaceCount, 2);
    assert.match(result.frontierReconciliation.interpretation, /No selected winner/);
    assert.equal(result.candidates[0].artifactKind, 'task');
    assert.equal(result.candidates[0].focusArg, 'two/.topics/tasks/001-two.trace.md');
    assert.equal(result.summary.unresolvedCurrentness,4);
    assert.equal(result.candidates[0].workspaceId,'two');
    assert.equal(result.candidates[0].currentness,'unresolved');
    assert.equal(result.candidates[0].classification,'topological-leaf-only');
    assert.equal(result.latestCandidateByWorkspace.length, 2);
    assert.deepEqual(result.latestCandidateByWorkspace.map((entry) => entry.workspaceId), ['one','two']);
    assert.equal(result.latestCandidateByWorkspace[0].latestCandidate.currentness, 'unresolved');
    const bounded=await discoverCarrierFrontier({carrier,limit:1});
    assert.equal(bounded.candidates.length, 1);
    assert.deepEqual(bounded.frontierReconciliation, result.frontierReconciliation);
    assert.equal(bounded.latestCandidateByWorkspace.length, 2);
    assert.equal(bounded.latestCandidateByWorkspace[0].latestCandidate.workspaceId, 'one');
    assert.equal(bounded.feed.hasMore, true);
    const secondPage = await discoverCarrierFrontier({carrier, limit:1, cursor:bounded.feed.nextCursor});
    assert.equal(secondPage.feed.hasMore, true);
    assert.equal(secondPage.feed.offset, 1);
    assert.notEqual(secondPage.candidates[0].path, bounded.candidates[0].path);
    assert.equal(secondPage.latestCandidateByWorkspace.length, 2);
    assert.equal((await discoverCarrierFrontier({carrier, scope:'all', cursor:bounded.feed.nextCursor})).reason,'cursor-invalid-or-stale');
    assert.equal((await discoverCarrierFrontier({carrier, cursor:'invalid@'})).reason,'cursor-invalid-or-stale');
    assert.equal((await discoverCarrierFrontier({carrier, cursor:bounded.feed.nextCursor, full:true})).reason,'cursor-with-full-invalid');
    const stdout = [];
    const io = { log: (line) => stdout.push(line), error: (line) => stdout.push(line) };
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--foucs','two/.topics/tasks/001-two.trace.md'],io),2);
    assert.equal(JSON.parse(stdout.at(-1)).reason,'cli-arguments-invalid');
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--focus'],io),2);
    assert.equal(JSON.parse(stdout.at(-1)).reason,'cli-arguments-invalid');
    assert.equal(result.boundaries.source,'read-only; no extraction of Workspace trees or remote access');
    const all=await discoverCarrierFrontier({carrier,scope:'all',limit:1});
    assert.equal(all.summary.shown,1);
    assert.ok(all.summary.selectedTopologicalLeaves>=result.summary.selectedTopologicalLeaves);
    const filtered = await discoverCarrierFrontier({carrier,workspace:'one',kind:'task',limit:1});
    assert.equal(filtered.feed.total,1);
    assert.deepEqual(filtered.frontierReconciliation, result.frontierReconciliation);
    assert.equal(filtered.feed.filter.workspace,'one');
    assert.equal(filtered.feed.filter.kind,'task');
    assert.equal(filtered.feed.inScopeTotal,result.feed.total);
    assert.equal(filtered.latestCandidateByWorkspace.length,2);
    assert.equal(filtered.candidates[0].workspaceId,'one');
    assert.equal(filtered.candidates[0].navigation.state,'no-parent-observed');
    assert.equal((await discoverCarrierFrontier({carrier,kind:'UNKNOWN'})).reason,'kind-invalid');
    assert.equal((await discoverCarrierFrontier({carrier,workspace:'not-carried'})).reason,'workspace-filter-unqualified');
    assert.equal((await discoverCarrierFrontier({carrier,depth:2})).reason,'depth-requires-focus');
    assert.equal((await discoverCarrierFrontier({carrier,focus:'two/.topics/tasks/001-two.trace.md',depth:0})).reason,'depth-invalid');
    const split = await discoverCarrierFrontier({carrier,kind:'task',limit:1});
    assert.equal(split.feed.hasMore,true);
    assert.equal((await discoverCarrierFrontier({carrier,limit:1,cursor:split.feed.nextCursor})).reason,'cursor-invalid-or-stale');
    const filteredPageTwo = await discoverCarrierFrontier({carrier,kind:'task',limit:1,cursor:split.feed.nextCursor});
    assert.equal(filteredPageTwo.feed.offset,1);
    assert.equal(filteredPageTwo.feed.hasMore,false);
    const cliOutput=[]; const filterIo={log:(x)=>cliOutput.push(x),error:(x)=>cliOutput.push(x)};
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--workspace','one','--kind','task','--limit','1'],filterIo),0);
    assert.equal(JSON.parse(cliOutput.at(-1)).feed.total,1);
    assert.equal(result.status,'ready');
    assert.equal(result.chronology.modifiedAt,'unavailable-without-a-qualified-version-or-source-comparison');
    const focus=await discoverCarrierFrontier({carrier,focus:'two/.topics/tasks/001-two.trace.md'});
    assert.equal(focus.focusNeighborhood.status,'ready');
    assert.equal(focus.focusNeighborhood.summary.focusResolved,1);
    assert.equal((await discoverCarrierFrontier({carrier,focus:'two/.topics/tasks/not-found.trace.md'})).reason,'focus-unresolved');
    const compared=await discoverCarrierFrontier({carrier,compareCarrier:carrier,limit:1});
    assert.equal(compared.carrierComparison.summary.byteIdentical,2);
    assert.equal(compared.carrierComparison.summary.changed,0);
    assert.equal((await discoverCarrierFrontier({carrier,compareCarrier:'/file/absent.zip'})).status,'blocked');
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('carrier frontier fails closed on missing or invalid sources', async () => {
  assert.equal((await discoverCarrierFrontier()).status,'blocked');
  assert.equal((await discoverCarrierFrontier({carrier:'/path/which/does/not/exist.zip'})).status,'blocked');
  assert.equal((await discoverCarrierFrontier({scope:'WRONG'})).reason,'carrier-path-required');
});

test('focused lineage reports Parent integrity mismatches separately from relation findings', async () => {
  const dir=await mkdtemp(path.join(tmpdir(),'tiinex-frontier-integrity-'));
  try {
    const parentPath='.topics/tasks/001-parent.trace.md';
    const childPath='.topics/tasks/001-1-child.trace.md';
    const parent=task('Parent','2026-10-17 10:00:00');
    const child=seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchema})\n- Parent\n  - Parent Schema: [tiinex.task.v1](${taskSchema})\n  - Created At: 2026-10-17 10:00:00\n  - Trace: [Parent](001-parent.trace.md)\n  - Origin:\n    - [relative](001-parent.trace.md)\n- Current\n  - Current Schema: [tiinex.task.v1](${taskSchema})\n  - Created At: 2026-10-19 10:00:00\n  - Authors: Fixture\n  - Summary: Child with historical mismatched parent reference\n  - Status: ready/local\n\n---\n\n# Child\n\n## Objective\n\nFixture only.\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: [Parent](001-parent.trace.md)\n  - Value: ${'a'.repeat(43)}\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
    const wp='.topics/.workspaces/tiinex-one.workspace.md';
    const assembled=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'013-1',parentDimension:'013',checkpointKind:'progression'},workspaceMaterializations:[{id:'one',entries:[
      finalizeFile({path:wp,mediaType:'text/markdown',content:ws('one')}),
      finalizeFile({path:parentPath,mediaType:'text/markdown',content:parent}),
      finalizeFile({path:childPath,mediaType:'text/markdown',content:child})
    ]}],workspaceTargets:[{workspaceId:'one',path:wp}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(assembled.status,'ready',JSON.stringify(assembled.findings));
    const carrier=path.join(dir,'test.handoff-package.zip');
    await writeFile(carrier,handoffPackageV1ZipBytes(assembled.bundle));
    const focused=await discoverCarrierFrontier({carrier,focus:`one/${childPath}`});
    assert.ok(focused.integrityFindings.some((f)=>f.code==='lineage.parent.integrityMismatch'),JSON.stringify(focused));
    assert.ok(focused.focusIntegrityFindings.some((f)=>f.nodeId===`one/${childPath}`));
    assert.equal(focused.focusNeighborhood.status,'ready');
    const output=[]; const io={log:x=>output.push(x),error:x=>output.push(x)};
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--focus',`one/${childPath}`,'--brief'],io),0);
    const brief=JSON.parse(output.at(-1));
    const projected=brief.focus.edges.find(edge=>edge.kind==='parent');
    assert.equal(projected.from,`one::one/${parentPath}`);
    assert.equal(projected.to,`one::one/${childPath}`);
    assert.equal(projected.resolution.state,'resolved');
    assert.ok(brief.focus.parentIntegrityFindings.some(f=>f.code==='lineage.parent.integrityMismatch'));
    assert.match(brief.focus.edgeBoundary,/Check Parent integrity findings separately/);
    assert.equal(focused.candidates.find((candidate)=>candidate.path===childPath)?.navigation.ancestorTrail[0]?.focusArg,`one/${parentPath}`);
    assert.ok(focused.candidates.find((candidate)=>candidate.path===childPath)?.navigation.observedParentIntegrityMismatchNodes.includes(`one/${childPath}`));

    const unfocused=await discoverCarrierFrontier({carrier});
    assert.equal(unfocused.frontierReconciliation.observedTaskInventory.total, 2);
    assert.equal(unfocused.frontierReconciliation.observedTaskInventory.withoutObservedLeafCandidates, 1);
    assert.ok(unfocused.frontierReconciliation.observedTaskInventory.shown.some((entry) => entry.topologicalLeaf === false));
    assert.equal(unfocused.focusIntegrityFindings,null);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('inventory and exact qualified source reading never confuse nonleaf work with frontier leaves', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'tiinex-frontier-readonly-'));
  try {
    const wp = '.topics/.workspaces/tiinex-one.workspace.md';
    const parentPath = '.topics/tasks/001-parent.trace.md';
    const childPath = '.topics/tasks/001-1-evidence-child.trace.md';
    const parent = task('Parent task', '2026-10-18 10:00:00');
    // A second Task with a qualified Parent makes the first Task a nonleaf.
    const child = seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchema})\n- Parent\n  - Parent Schema: [tiinex.task.v1](${taskSchema})\n  - Created At: 2026-10-18 10:00:00\n  - Trace: [Parent task](001-parent.trace.md)\n  - Origin:\n    - [relative](001-parent.trace.md)\n- Current\n  - Current Schema: [tiinex.task.v1](${taskSchema})\n  - Created At: 2026-10-19 10:00:00\n  - Authors: Fixture\n  - Summary: Child Task.\n  - Status: ready/local\n\n---\n\n# Child\n\n## Objective\n\nInspect source without inventing authority.\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
    const bundle = manufactureHandoffPackageV1Direct({carrierMode:'workspace', carrierLineage:{dimension:'077-1',parentDimension:'077',checkpointKind:'progression'}, workspaceMaterializations:[{id:'one',entries:[
      finalizeFile({path:wp,mediaType:'text/markdown',content:ws('one')}),
      finalizeFile({path:parentPath,mediaType:'text/markdown',content:parent}),
      finalizeFile({path:childPath,mediaType:'text/markdown',content:child})
    ]}],workspaceTargets:[{workspaceId:'one',path:wp}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(bundle.status,'ready');
    const carrier=path.join(dir,'carrier.zip');
    await writeFile(carrier,handoffPackageV1ZipBytes(bundle.bundle));
    const frontier=await discoverCarrierFrontier({carrier,kind:'task',brief:true});
    assert.equal(frontier.status,'ready');
    assert.equal(frontier.feed.total,1);
    assert.equal(frontier.candidates[0].topologicalLeaf,true);
    assert.equal(frontier.frontierReconciliation.observedTaskInventory.total,2);
    const inventory=await discoverCarrierFrontier({carrier,kind:'task',view:'inventory',brief:true,limit:1});
    assert.equal(inventory.feed.total,2);
    assert.equal(inventory.feed.hasMore,true);
    assert.equal(inventory.summary.selectedTopologicalLeaves,1);
    assert.equal(inventory.candidates[0].classification,'schema-typed-inventory-not-current-work');
    const second=await discoverCarrierFrontier({carrier,kind:'task',view:'inventory',brief:true,cursor:inventory.feed.nextCursor,limit:1});
    assert.equal(second.candidates[0].topologicalLeaf,false);
    assert.equal((await discoverCarrierFrontier({carrier,kind:'task',cursor:inventory.feed.nextCursor})).reason,'cursor-invalid-or-stale');
    const read=await discoverCarrierFrontier({carrier,focus:`one/${parentPath}`,readContent:true,brief:true});
    assert.equal(read.sourceRead.content,parent);
    assert.equal(read.sourceRead.sha256.length,64);
    assert.equal(read.sourceRead.focusArg,`one/${parentPath}`);
    assert.match(read.sourceRead.authorityBoundary,/not currentness/i);
    assert.ok(read.focus.nodes.length>0);
    assert.equal((await discoverCarrierFrontier({carrier,readContent:true})).reason,'read-content-requires-focus');
    assert.equal((await discoverCarrierFrontier({carrier,view:'unsafe'})).reason,'view-invalid');
    assert.equal((await discoverCarrierFrontier({carrier,focus:'one/non-existent.trace.md',readContent:true})).status,'blocked');
    const out=[];
    const io={log:(x)=>out.push(x),error:(x)=>out.push(x)};
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--view','inventory','--kind','task','--brief','--limit','1'],io),0);
    assert.equal(JSON.parse(out.at(-1)).feed.total,2);
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--focus',`one/${parentPath}`,'--read-content','--brief'],io),0);
    assert.equal(JSON.parse(out.at(-1)).sourceRead.content,parent);
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--read-content'],io),2);
    assert.equal(JSON.parse(out.at(-1)).reason,'read-content-requires-focus');
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--brief','unexpected'],io),2);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('Process inventory reveals exact canonical identity collision without selecting or activating either root', async () => {
  const processSchema = currentSchemaTarget('tiinex.process.v1');
  const id='tiinex.process.synthetic-shared.v1';
  const process=(name,canonicalId)=>seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchema})\n- Current\n  - Current Schema: [tiinex.process.v1](${processSchema})\n  - Created At: 2026-10-20 10:00:00\n  - Authors: Fixture\n  - Summary: Distinct qualified Process\n  - Status: ready/local\n\n---\n\n# ${name}\n\n## Process Identity\n\n- Name: ${name}\n- Canonical Identifier: ${canonicalId}\n\n## Purpose\n\nDemonstrate exact source identity, not applicability.\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
  const dir=await mkdtemp(path.join(tmpdir(),'tiinex-process-identity-shadow-'));
  try {
    const workspaces=['portable','profile','other'];
    const material=workspaces.map((workspace,i)=>{
      const descriptor=`.topics/.workspaces/tiinex-${workspace}.workspace.md`;
      return {id:workspace,entries:[
        finalizeFile({path:descriptor,mediaType:'text/markdown',content:ws(workspace)}),
        finalizeFile({path:'.topics/processes/001-process.trace.md',mediaType:'text/markdown',content:process(workspace,i===2?'tiinex.process.unique.v1':id)})
      ]};
    });
    const built=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'088-1',parentDimension:'088',checkpointKind:'progression'},workspaceMaterializations:material,workspaceTargets:workspaces.map(id=>({workspaceId:id,path:`.topics/.workspaces/tiinex-${id}.workspace.md`})),additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(built.status,'ready');
    const carrier=path.join(dir,'processes.zip'); await writeFile(carrier,handoffPackageV1ZipBytes(built.bundle));
    const inventory=await discoverCarrierFrontier({carrier,view:'inventory',kind:'process',brief:true});
    assert.equal(inventory.feed.total,3);
    assert.deepEqual(inventory.processIdentifierCollisions,[{
      canonicalIdentifier:id,
      sources:['portable/.topics/processes/001-process.trace.md','profile/.topics/processes/001-process.trace.md'],
      disposition:'ambiguous-exact-source-selection-required; no-process-applicability-or-execution-inferred'
    }]);
    assert.equal(inventory.candidates.find(c=>c.workspaceId==='portable').canonicalIdentifier,id);
    assert.match(inventory.candidates[0].canonicalIdentifierBoundary,/not a source-unique key/);
    const narrowed=await discoverCarrierFrontier({carrier,view:'inventory',kind:'process',workspace:'portable',brief:true});
    assert.equal(narrowed.candidates.length,1);
    assert.equal(narrowed.processIdentifierCollisions.length,1,'cross-Workspace ambiguity stays visible when listing one Workspace');
    const defaultFrontier=await discoverCarrierFrontier({carrier,brief:true});
    assert.deepEqual(defaultFrontier.processIdentifierCollisions,[],'default frontier never silently becomes a Process selector');
    assert.equal((await discoverCarrierFrontier({carrier,view:'inventory',kind:'task',brief:true})).processIdentifierCollisions.length,0);
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('qualified selected context references preserve citation without manufacturing Process invocation', async () => {
  const { projectExplicitContextReferences } = await import('../src/tooling/portable/adapters/node/carrierFrontier.discovery.js');
  const context='one/.topics/work/001-task.trace.md';
  const process='one/.topics/processes/001-procedure.trace.md';
  const sealed=seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchema})\n- Current\n  - Current Schema: [tiinex.task.v1](${taskSchema})\n  - Created At: 2026-10-18 10:00:00\n  - Authors: Fixture\n  - Summary: Task with source reference, not invocation.\n  - Status: ready/local\n\n---\n\n# Task\n\n## Required Context\n\n- Selectable reference: [Process](../processes/001-procedure.trace.md)\n- External: [Process](https://example.invalid/reference)\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
  const input={contextPath:context,processPath:process,
    sourceBytesByPath:new Map([[context,sealed]]),recordsByPath:new Map([[context,{schemaId:'tiinex.task.v1'}]])};
  const positive=projectExplicitContextReferences(input);
  assert.equal(positive.status,'exact-process-reference-observed');
  assert.equal(positive.exactReferences.length,1);
  assert.equal(positive.exactReferences[0].resolvedTarget,process);
  assert.equal(positive.invocation,'not-qualified-from-link');
  assert.equal(positive.executionAuthority,'not-granted');
  const other=projectExplicitContextReferences({...input,processPath:'one/.topics/processes/002-different.trace.md'});
  assert.equal(other.status,'no-exact-process-reference-observed');
  assert.equal(other.exactReferences.length,0);
  assert.equal(projectExplicitContextReferences({...input,contextPath:'one/.topics/missing.trace.md'}).reason,'context-source-not-qualified');
  const corrupted=new Map([[context,sealed.replace('Selectable reference','Forged reference')]]);
  assert.equal(projectExplicitContextReferences({...input,sourceBytesByPath:corrupted}).reason,'context-source-integrity-unqualified');
  assert.equal(projectExplicitContextReferences({...input,recordsByPath:new Map([[context,{schemaId:'tiinex.external.payload.v1'}]])}).reason,'context-source-kind-not-authoritative');
});

test('first-read carrier census reveals embedded Process roots and standalone Transition Definitions across Workspaces, even with a leaf-only page', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'tiinex-embedded-process-census-'));
  const processSchema = currentSchemaTarget('tiinex.process.v1');
  const transitionSchema = currentSchemaTarget('tiinex.transition.definition.v1');
  const artifact = (name, schemaId, parent = '') => seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchema})\n${parent}- Current\n  - Current Schema: [${schemaId}](${currentSchemaTarget(schemaId)})\n  - Created At: 2026-10-20 10:00:00\n  - Authors: Fixture\n  - Summary: ${name}\n  - Status: draft/local\n\n---\n\n# ${name}\n\n## Process Identity\n\n- Name: ${name}\n- Canonical Identifier: tiinex.process.${name.toLowerCase().replaceAll(' ','-')}.v1\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
  try {
    const embeddedRoot = '.topics/.processes/hidden/001-root.trace.md';
    const child = '.topics/.processes/hidden/001-1-step.trace.md';
    const standalone = '.topics/.schemas/coordination/handoff/.transitions/001-independent.trace.md';
    const parent = `- Parent\n  - Parent Schema: [tiinex.process.v1](${processSchema})\n  - Created At: 2026-10-20 10:00:00\n  - Trace: [Embedded Process](001-root.trace.md)\n  - Origin:\n    - [relative](001-root.trace.md)\n`;
    const packageResult = manufactureHandoffPackageV1Direct({carrierMode:'workspace',
      carrierLineage:{dimension:'090-1',parentDimension:'090',checkpointKind:'progression'},
      workspaceMaterializations:[
        {id:'embedded',entries:[
          finalizeFile({path:'.topics/.workspaces/tiinex-embedded.workspace.md',mediaType:'text/markdown',content:ws('embedded')}),
          finalizeFile({path:embeddedRoot,mediaType:'text/markdown',content:artifact('Embedded Process','tiinex.process.v1')}),
          finalizeFile({path:child,mediaType:'text/markdown',content:artifact('Embedded Step','tiinex.transition.definition.v1',parent)})
        ]},
        {id:'standalone',entries:[
          finalizeFile({path:'.topics/.workspaces/tiinex-standalone.workspace.md',mediaType:'text/markdown',content:ws('standalone')}),
          finalizeFile({path:standalone,mediaType:'text/markdown',content:artifact('Independent Handoff Transition','tiinex.transition.definition.v1')})
        ]}
      ],
      workspaceTargets:[
        {workspaceId:'embedded',path:'.topics/.workspaces/tiinex-embedded.workspace.md'},
        {workspaceId:'standalone',path:'.topics/.workspaces/tiinex-standalone.workspace.md'}
      ],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(packageResult.status,'ready');
    const carrier=path.join(dir,'embedded.zip');
    await writeFile(carrier,handoffPackageV1ZipBytes(packageResult.bundle));
    const defaultRead = await discoverCarrierFrontier({carrier,brief:true,limit:1,kind:'other'});
    assert.notEqual(defaultRead.status,'blocked',JSON.stringify(defaultRead));
    assert.equal(defaultRead.capabilityAvailability.processRoots,1);
    assert.equal(defaultRead.capabilityAvailability.transitionDefinitions,2);
    assert.deepEqual(defaultRead.capabilityAvailability.processWorkspaces,['embedded']);
    assert.deepEqual(defaultRead.capabilityAvailability.transitionDefinitionWorkspaces,['embedded','standalone']);
    assert.equal(defaultRead.capabilityAvailability.processSources[0].focusArg,`embedded/${embeddedRoot}`);
    assert.match(defaultRead.capabilityAvailability.boundary,/no applicability/i);
    const processRead=await discoverCarrierFrontier({carrier,view:'inventory',kind:'process',brief:true});
    assert.equal(processRead.feed.total,1);
    assert.equal(processRead.candidates[0].topologicalLeaf,false);
    const transitionRead=await discoverCarrierFrontier({carrier,view:'inventory',kind:'transition-definition',brief:true});
    assert.equal(transitionRead.feed.total,2);
    assert.ok(transitionRead.candidates.some((entry)=>entry.workspaceId==='standalone'&&entry.focusArg===`standalone/${standalone}`));
    const exact=await discoverCarrierFrontier({carrier,focus:`standalone/${standalone}`,readContent:true,brief:true});
    assert.match(exact.sourceRead.content,/Independent Handoff Transition/);
    const consoleOutput=[];const io={log:(x)=>consoleOutput.push(x),error:(x)=>consoleOutput.push(x)};
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--view','inventory','--kind','transition-definition','--brief'],io),0);
    assert.equal(JSON.parse(consoleOutput.at(-1)).feed.total,2);
    assert.equal((await discoverCarrierFrontier({carrier,view:'inventory',kind:'process',workspace:'standalone',brief:true})).capabilityAvailability.processRoots,1,
      'carrier-wide capability availability must not vanish under a selected Workspace filter');
    assert.equal(transitionSchema.includes('tiinex.transition.definition.v1'),true);
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('Entry method lens is source-bound, non-authoritative and omits no hidden clauses silently', async () => {
  const { projectSourceBoundEntryMethodLens } = await import('../src/tooling/portable/adapters/node/carrierFrontier.discovery.js');
  const source = seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchema})\n- Current\n  - Current Schema: [tiinex.entry.session.v1](${currentSchemaTarget('tiinex.entry.session.v1')})\n  - Created At: 2026-10-23 10:00:00\n  - Authors: Fixture\n  - Summary: Entry with real source-owned method.\n  - Status: draft/local\n\n---\n\n# Fixture Entry\n\n## Purpose And Scope\n\n- Purpose: Make the next useful step understandable without inventing authority.\n\n## Preparation\n\n- Uncertainty Policy: Recommend reversible work if no goal is given; do not perform remote writes.\n\n## Entry Method\n\n- Method: Recommend one reversible experiment and describe its expected result. Do not claim the method is executed by merely reading this line.\n\n## Interpretation Limits\n\n- Does Not Establish: Any Role holder or active Process.\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
  const lens = projectSourceBoundEntryMethodLens(source, 'example/.topics/.entries/001-entry.trace.md');
  assert.equal(lens.status, 'verified-source-excerpts');
  assert.equal(lens.excerpts.length,3);
  assert.equal(lens.excerpts[2].sourceField,'Method');
  assert.match(lens.excerpts[2].verbatim, /Recommend one reversible experiment/);
  assert.match(lens.boundary,/does not select, activate or complete/);
  assert.equal(lens.sourceSha256.length,64);
  const tampered=projectSourceBoundEntryMethodLens(source.replace('next useful step','next automated step'),lens.focusArg);
  assert.equal(tampered.status,'unqualified-source-integrity');
  assert.equal(tampered.excerpts,undefined);
  const long = seal(source.replace('Recommend one reversible experiment','Recommend one reversible experiment')); // source length unchanged; no override
  assert.equal(projectSourceBoundEntryMethodLens(long,lens.focusArg).status,'verified-source-excerpts');
});

test('Role/Handoff focus surfaces schema-locator distinction without treating it as historical proof or holder authority', async () => {
  const {projectFocusedSchemaContinuity} = await import('../src/tooling/portable/adapters/node/carrierFrontier.discovery.js');
  const {schemaRegistry} = await import('../src/schemas/registry.js');
  const current = schemaRegistry.byId.get('tiinex.party.role.v1')?.binding?.permalink;
  assert.ok(current);
  const roleSchema = currentSchemaTarget('tiinex.party.role.v1');
  const base = seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchema})\n- Current\n  - Current Schema: [tiinex.party.role.v1](${roleSchema})\n  - Created At: 2026-10-25 14:00:00\n  - Authors: Fixture\n  - Summary: Synthetic Role\n  - Status: draft/local\n\n---\n\n# Synthetic Role\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
  const same=projectFocusedSchemaContinuity(base,'business/.topics/roles/test.trace.md');
  assert.equal(same.status,'exact-registered-target-observed');
  assert.equal(same.historicalByteEquivalence,'not-proven');
  assert.match(same.boundary,/not schema byte equivalence/);
  const old=`https://github.com/Tiinex/docs/blob/${'b'.repeat(40)}/.topics/.schemas/party/role/tiinex.party.role.v1.schema.md`;
  const historical=seal(base.replace(roleSchema,old));
  const distinct=projectFocusedSchemaContinuity(historical,'business/.topics/roles/test.trace.md');
  assert.equal(distinct.status,'different-pinned-target-requires-source-proof');
  assert.match(distinct.next,/independently verified immutable repository-read receipt/);
  assert.equal(projectFocusedSchemaContinuity(historical.replace('Synthetic Role','Tampered Role'),'business/.topics/roles/test.trace.md').status,'source-self-unqualified');
  assert.equal(projectFocusedSchemaContinuity(seal(base.replace(roleSchema,'https://example.invalid/role.schema.md')),'business/.topics/roles/test.trace.md').status,'unqualified-schema-target');
});


test('exact ordinary Workspace text reads use verified member bytes without promoting files to lineage', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'tiinex-carrier-member-read-'));
  try {
    const wp = '.topics/.workspaces/tiinex-one.workspace.md';
    const text = '\ufeff# Källa\r\nVåning 0\r\n';
    const code = 'export const value = 42;\n';
    const entries = [
      finalizeFile({path:wp,mediaType:'text/markdown',content:ws('one')}),
      finalizeFile({path:'.topics/tasks/001-task.trace.md',mediaType:'text/markdown',content:task('Task','2026-10-19 10:00:00')}),
      finalizeFile({path:'inputs/01-seed.md',mediaType:'text/markdown',content:text}),
      finalizeFile({path:'src/check.mjs',mediaType:'text/javascript',content:code}),
      finalizeFile({path:'inputs/empty.txt',mediaType:'text/plain',content:''}),
      finalizeFile({path:'inputs/large.txt',mediaType:'text/plain',content:'x'.repeat(65537)}),
      finalizeFile({path:'inputs/binary.dat',mediaType:'application/octet-stream',data:new Uint8Array([0,255,1])})
    ];
    const bundle=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'078-1',parentDimension:'078',checkpointKind:'progression'},workspaceMaterializations:[{id:'one',entries}],workspaceTargets:[{workspaceId:'one',path:wp}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(bundle.status,'ready',JSON.stringify(bundle.findings));
    const carrier=path.join(dir,'carrier.zip');
    await writeFile(carrier,handoffPackageV1ZipBytes(bundle.bundle));
    const baseline=await discoverCarrierFrontier({carrier,view:'inventory',scope:'all',brief:true});
    assert.equal(baseline.summary.loadedRecords,2);
    assert.equal(baseline.memberInventory.total,5);
    assert.equal(baseline.memberInventory.byWorkspace[0].members,5);
    assert.ok(baseline.candidates.every(x => x.materialKind !== 'ordinary-workspace-member'));
    const memberPage = await discoverCarrierFrontier({carrier,view:'members',workspace:'one',limit:2,brief:true});
    assert.equal(memberPage.status,'ready');
    assert.equal(memberPage.scope,'all');
    assert.equal(memberPage.summary.scopedOrdinaryMembers,5);
    assert.equal(memberPage.feed.total,5);
    assert.equal(memberPage.feed.hasMore,true);
    assert.equal(memberPage.candidates.length,2);
    for (const candidate of memberPage.candidates) {
      assert.equal(candidate.materialKind,'ordinary-workspace-member');
      assert.equal(candidate.schemaId,undefined);
      assert.equal(candidate.content,undefined);
      assert.match(candidate.sha256,/^[a-f0-9]{64}$/);
    }
    const nextMembers = await discoverCarrierFrontier({carrier,view:'members',workspace:'one',limit:2,cursor:memberPage.feed.nextCursor});
    assert.equal(nextMembers.feed.offset,2);
    assert.ok(!nextMembers.candidates.some(x => memberPage.candidates.some(y => x.path === y.path)));
    const lastMembers = await discoverCarrierFrontier({carrier,view:'members',workspace:'one',limit:2,cursor:nextMembers.feed.nextCursor});
    assert.equal(lastMembers.feed.offset,4);
    assert.equal(lastMembers.feed.hasMore,false);
    assert.equal((await discoverCarrierFrontier({carrier,view:'members',workspace:'one',query:'seed',cursor:memberPage.feed.nextCursor})).reason,'cursor-invalid-or-stale');
    assert.equal((await discoverCarrierFrontier({carrier,view:'inventory',cursor:memberPage.feed.nextCursor})).reason,'cursor-invalid-or-stale');
    assert.equal((await discoverCarrierFrontier({carrier,view:'members',scope:'topics'})).feed.total,0);
    assert.equal((await discoverCarrierFrontier({carrier,view:'members',kind:'task'})).reason,'members-view-incompatible');
    assert.equal((await discoverCarrierFrontier({carrier,view:'members',workspace:'missing'})).reason,'workspace-filter-unqualified');
    assert.equal((await discoverCarrierFrontier({carrier,query:'seed'})).reason,'query-requires-members-view');
    const matched = await discoverCarrierFrontier({carrier,view:'members',workspace:'one',query:'SEED.MD'});
    assert.equal(matched.feed.total,1);
    assert.equal(matched.candidates[0].focusArg,'one/inputs/01-seed.md');
    const recovered = await discoverCarrierFrontier({carrier,focus:matched.candidates[0].focusArg,readContent:true,brief:true});
    assert.equal(recovered.sourceRead.content,text);
    assert.equal(recovered.sourceRead.sha256,matched.candidates[0].sha256);
    const absent = await discoverCarrierFrontier({carrier,view:'members',query:'no-matching-name'});
    assert.equal(absent.feed.total,0);
    assert.equal(absent.summary.scopedOrdinaryMembers,5);
    assert.match(absent.feed.interpretation,/not global absence/);
    const output=[]; const memberIo={log:(line)=>output.push(line),error:(line)=>output.push(line)};
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--view','members','--workspace','one','--query','seed','--brief'],memberIo),0);
    assert.equal(JSON.parse(output.at(-1)).candidates[0].path,'inputs/01-seed.md');
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--view','members','--query'],memberIo),2);
    assert.equal(JSON.parse(output.at(-1)).reason,'cli-arguments-invalid');
    for (const [member,expected] of [['inputs/01-seed.md',text],['src/check.mjs',code],['inputs/empty.txt','']]) {
      const focus=`one/${member}`;
      const result=await discoverCarrierFrontier({carrier,focus,readContent:true,brief:true});
      assert.equal(result.status,'ready',JSON.stringify(result));
      assert.equal(result.focus,null);
      assert.equal(result.processTopology,null);
      assert.equal(result.sourceRead.focusArg,focus);
      assert.equal(result.sourceRead.materialKind,'ordinary-workspace-member');
      assert.equal(result.sourceRead.content,expected);
      assert.equal(result.sourceRead.byteLength,Buffer.byteLength(expected));
      assert.equal(result.sourceRead.sha256,createHash('sha256').update(expected).digest('hex'));
      assert.match(result.sourceRead.authorityBoundary,/not.*lineage/i);
      assert.equal(result.summary.loadedRecords,2);
    }
    const stdout=[]; const io={log:x=>stdout.push(x),error:x=>stdout.push(x)};
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--focus','one/inputs/01-seed.md','--read-content','--brief'],io),0);
    assert.equal(JSON.parse(stdout.at(-1)).sourceRead.content,text);
    for(const focus of ['one/inputs/missing.md','other/inputs/01-seed.md','one/inputs/../inputs/01-seed.md','one//inputs/01-seed.md','one/./inputs/01-seed.md','one/inputs/01-SEED.md','inputs/01-seed.md']) {
      const result=await discoverCarrierFrontier({carrier,focus,readContent:true,brief:true});
      assert.equal(result.status,'blocked',focus);
      assert.equal(result.sourceRead,undefined);
    }
    for (const [focus,reason] of [['one/inputs/large.txt','read-content-too-large'],['one/inputs/binary.dat','read-content-not-lossless-text']]) {
      const result=await discoverCarrierFrontier({carrier,focus,readContent:true,brief:true});
      assert.equal(result.reason,reason);
      assert.equal(result.sourceRead,undefined);
    }
    assert.equal((await discoverCarrierFrontier({carrier,focus:'one/inputs/01-seed.md'})).reason,'focus-unresolved');
    assert.equal((await discoverCarrierFrontier({carrier,focus:'one/inputs/01-seed.md',readContent:true,processTopology:true})).status,'blocked');
    assert.equal((await discoverCarrierFrontier({carrier,focus:'one/inputs/01-seed.md',readContent:true,depth:2})).status,'blocked');
    const trace=await discoverCarrierFrontier({carrier,focus:'one/.topics/tasks/001-task.trace.md',readContent:true,brief:true});
    assert.ok(trace.focus.nodes.length>0);
    assert.equal(trace.sourceRead.content,task('Task','2026-10-19 10:00:00'));
  } finally { await rm(dir,{recursive:true,force:true}); }
});
