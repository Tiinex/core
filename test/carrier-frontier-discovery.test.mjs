import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile, readFile, mkdir, symlink, readdir, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { discoverCarrierFrontier, materializeCarriedMember } from '../src/tooling/portable/adapters/node/carrierFrontier.discovery.js';
import { materializeCarriedWorkspace } from '../src/tooling/portable/adapters/node/carriedWorkspace.materialize.js';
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
    const search=await discoverCarrierFrontier({carrier,view:'search',query:'inventing',limit:1,brief:true});
    assert.equal(search.status,'ready');
    assert.equal(search.summary.eligibleTypedRecords,4);
    assert.equal(search.summary.matchingTypedRecords,2);
    assert.equal(search.candidates[0].focusArg,'one/.topics/tasks/001-one.trace.md');
    assert.equal(search.candidates[0].currentness,'unresolved');
    assert.equal(search.candidates[0].content,undefined);
    assert.equal(search.candidates[0].matchField,'body');
    assert.match(search.candidates[0].matchExcerpt,/without inventing/);
    assert.equal(search.feed.hasMore,true);
    const searchNext=await discoverCarrierFrontier({carrier,view:'search',query:'inventing',limit:1,cursor:search.feed.nextCursor});
    assert.equal(searchNext.candidates[0].focusArg,'two/.topics/tasks/001-two.trace.md');
    assert.equal(searchNext.feed.hasMore,false);
    const searchExact=await discoverCarrierFrontier({carrier,focus:search.candidates[0].focusArg,readContent:true,brief:true});
    assert.equal(searchExact.sourceRead.sha256,search.candidates[0].sha256);
    assert.match(searchExact.sourceRead.content,/without inventing/);
    const compactFocus=await discoverCarrierFrontier({carrier,view:'focus',focus:search.candidates[0].focusArg,readContent:true});
    assert.equal(compactFocus.status,'ready',JSON.stringify(compactFocus));
    assert.equal(compactFocus.selected.sha256,search.candidates[0].sha256);
    assert.equal(compactFocus.selected.schemaId,'tiinex.task.v1');
    assert.equal(compactFocus.selected.currentness,'unresolved');
    assert.deepEqual(compactFocus.sourceRead,searchExact.sourceRead);
    assert.equal(compactFocus.focus.depth,1);
    assert.equal(compactFocus.candidates,undefined);
    assert.equal(compactFocus.feed,undefined);
    assert.equal(compactFocus.integrity.materialErrors,0);
    assert.equal((await discoverCarrierFrontier({carrier,view:'focus',focus:'one/deliverables/reference.md',readContent:true})).selected.materialKind,'ordinary-workspace-member');
    assert.equal((await discoverCarrierFrontier({carrier,view:'focus',focus:'one/deliverables/reference.md'})).status,'blocked');
    assert.equal((await discoverCarrierFrontier({carrier,view:'focus',focus:search.candidates[0].focusArg,workspace:'two'})).reason,'focus-view-member-unqualified');
    assert.equal((await discoverCarrierFrontier({carrier,view:'focus',focus:'one//.topics/tasks/001-one.trace.md',readContent:true})).reason,'focus-view-member-unqualified');
    assert.equal((await discoverCarrierFrontier({carrier,view:'focus',focus:search.candidates[0].focusArg,limit:1})).reason,'focus-view-incompatible');
    assert.equal((await discoverCarrierFrontier({carrier,view:'focus'})).reason,'focus-view-requires-exact-focus');

    assert.equal((await discoverCarrierFrontier({carrier,view:'search',query:'inventing',workspace:'two',kind:'task'})).feed.total,1);
    assert.equal((await discoverCarrierFrontier({carrier,view:'search',query:'inventing',kind:'decision'})).feed.total,0);
    assert.equal((await discoverCarrierFrontier({carrier,view:'search',query:'Reference'})).feed.total,0);
    assert.equal((await discoverCarrierFrontier({carrier,view:'search',query:'inventing',full:true})).reason,'search-view-incompatible');
    assert.equal((await discoverCarrierFrontier({carrier,view:'search',query:'!!!'})).reason,'search-query-invalid');
    assert.equal((await discoverCarrierFrontier({carrier,view:'search'})).reason,'search-query-invalid');
    assert.equal((await discoverCarrierFrontier({carrier,view:'search',query:'currentness',cursor:search.feed.nextCursor})).reason,'cursor-invalid-or-stale');
    assert.equal((await discoverCarrierFrontier({carrier,view:'search',query:'inventing',workspace:'two',cursor:search.feed.nextCursor})).reason,'cursor-invalid-or-stale');
    const searchIo=[];
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--view','search','--query','inventing','--limit','1','--brief'],{log:x=>searchIo.push(x),error:x=>searchIo.push(x)}),0);
    assert.equal(JSON.parse(searchIo.at(-1)).candidates[0].sha256,search.candidates[0].sha256);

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
    assert.equal((await discoverCarrierFrontier({carrier:changedCarrier,view:'search',query:'inventing',cursor:search.feed.nextCursor})).reason,'cursor-invalid-or-stale');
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


test('materialize exact carried member to an explicitly new local file without source decoding or authority', async () => {
  const dir = await realpath(await mkdtemp(path.join(tmpdir(), 'tiinex-materialize-member-')));
  try {
    const wp = '.topics/.workspaces/tiinex-one.workspace.md';
    const text = Buffer.from('\ufeff# Källa\r\nVåning 0\r\n');
    const binary = Buffer.from([0,255,1,128,13,10]);
    const large = Buffer.alloc(65537, 120);
    const entries = [finalizeFile({path:wp,mediaType:'text/markdown',content:ws('one')}),
      finalizeFile({path:'inputs/exact.txt',mediaType:'text/plain',data:text}),
      finalizeFile({path:'inputs/binary.dat',mediaType:'application/octet-stream',data:binary}),
      finalizeFile({path:'inputs/large.txt',mediaType:'text/plain',data:large}),
      finalizeFile({path:'inputs/empty.txt',mediaType:'text/plain',content:''}),
      finalizeFile({path:'.topics/tasks/001-task.trace.md',mediaType:'text/markdown',content:task('Task','2026-10-19 10:00:00')})];
    const bundle=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'078-1',parentDimension:'078',checkpointKind:'progression'},workspaceMaterializations:[{id:'one',entries}],workspaceTargets:[{workspaceId:'one',path:wp}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(bundle.status,'ready',JSON.stringify(bundle.findings));
    const carrier=path.join(dir,'carrier.zip');
    const original=handoffPackageV1ZipBytes(bundle.bundle); await writeFile(carrier,original);
    const dest=path.join(dir,'work'); await mkdir(dest);
    const digest=b=>createHash('sha256').update(b).digest('hex');
    for (const [member,expected] of [['inputs/exact.txt',text],['inputs/binary.dat',binary],['inputs/large.txt',large],['inputs/empty.txt',Buffer.alloc(0)],['.topics/tasks/001-task.trace.md',Buffer.from(task('Task','2026-10-19 10:00:00'))]]) {
      const output=path.join(dest,path.basename(member));
      const r=await materializeCarriedMember({carrier,focus:`one/${member}`,output,expectedSha256:digest(expected)});
      assert.equal(r.status,'ready',JSON.stringify(r));
      assert.equal(r.output.sha256,digest(expected));
      assert.equal(r.output.bytes,expected.length);
      assert.equal(r.source.workspaceId,'one');
      assert.equal(r.source.workspaceRelativePath,member);
      assert.match(r.source.archiveSha256,/^[a-f0-9]{64}$/);
      assert.ok(!Object.hasOwn(r,'content'));
      assert.deepEqual(await readFile(output),expected);
      assert.equal((await materializeCarriedMember({carrier,focus:`one/${member}`,output})).reason,'destination-exists');
    }
    const absent=path.join(dest,'not-written');
    for(const focus of ['one/inputs/missing.md','other/inputs/exact.txt','one/inputs/../inputs/exact.txt','one//inputs/exact.txt','one/./inputs/exact.txt','one/inputs/EXACT.txt','inputs/exact.txt']) {
      assert.equal((await materializeCarriedMember({carrier,focus,output:absent})).status,'blocked',focus);
    }
    assert.equal((await materializeCarriedMember({carrier,focus:'one/inputs/exact.txt',output:absent,expectedSha256:'0'.repeat(64)})).reason,'expected-member-sha256-mismatch');
    assert.equal((await materializeCarriedMember({carrier,focus:'one/inputs/exact.txt',output:path.join(dir,'missing','file')})).status,'blocked');
    // On Windows a symlink may require host privilege; the POSIX test also
    // verifies both final symlink and ancestor symlink are never followed.
    if(process.platform!=='win32') {
      const finalLink=path.join(dest,'link'); await symlink(path.join(dest,'exact.txt'),finalLink);
      assert.equal((await materializeCarriedMember({carrier,focus:'one/inputs/binary.dat',output:finalLink})).reason,'destination-exists');
      const dirLink=path.join(dir,'dir-link'); await symlink(dest,dirLink);
      assert.equal((await materializeCarriedMember({carrier,focus:'one/inputs/exact.txt',output:path.join(dirLink,'new')})).reason,'destination-parent-not-canonical-directory');
      assert.deepEqual(await readFile(path.join(dest,'exact.txt')),text);
    }
    const badCarrier=path.join(dir,'bad.zip'); await writeFile(badCarrier,Buffer.from('bad zip'));
    assert.equal((await materializeCarriedMember({carrier:badCarrier,focus:'one/inputs/exact.txt',output:absent})).status,'blocked');
    const results=[]; const io={log:x=>results.push(JSON.parse(x)),error:x=>results.push(JSON.parse(x))};
    const args=['materialize-carried-member',carrier,'--focus','one/inputs/exact.txt','--output',absent];
    for(const more of [['--overwrite'],['--output',absent],['--expected-sha256'],['--compact','true']]) {
      assert.equal(await runPortableCli([...args,...more],io),2);
      assert.equal(results.at(-1).reason,'cli-arguments-invalid');
    }
    assert.equal(await runPortableCli([...args,'--compact'],io),0);
    assert.equal(results.at(-1).status,'ready');
    assert.deepEqual(await readFile(absent),text);
    assert.ok(!(await readdir(dest)).some(n=>n.startsWith('.tiinex-member-')));
    assert.deepEqual(await readFile(carrier),Buffer.from(original));
  } finally { await rm(dir,{recursive:true,force:true}); }
});


test('pointerless local copy preserves one explicitly selected Workspace and emits exact separate carrier choices', async () => {
  const dir=await realpath(await mkdtemp(path.join(tmpdir(),'tiinex-copy-workspace-')));
  try {
    const wp=id=>`.topics/.workspaces/tiinex-${id}.workspace.md`;
    const text=Buffer.from('\ufeff# Källa\r\nVåning 0\r\n');
    const binary=Buffer.from([0,255,1,128,13,10]);
    const materializations=['one','two'].map(id=>({id,entries:[
      finalizeFile({path:wp(id),mediaType:'text/markdown',content:ws(id)}),
      finalizeFile({path:'.topics/tasks/001-task.trace.md',mediaType:'text/markdown',content:task(id,'2026-10-19 10:00:00')}),
      finalizeFile({path:'inputs/exact.txt',mediaType:'text/plain',data:text}),
      finalizeFile({path:'inputs/binary.dat',mediaType:'application/octet-stream',data:binary}),
      finalizeFile({path:'inputs/empty.txt',mediaType:'text/plain',content:''}),
      ...(id==='two'?[finalizeFile({path:'only-two.txt',mediaType:'text/plain',content:'two only'})]:[])
    ]}));
    const make=items=>manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'078-1',parentDimension:'078',checkpointKind:'progression'},workspaceMaterializations:items,workspaceTargets:items.map(x=>({workspaceId:x.id,path:wp(x.id)})),additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    const bundle=make(materializations);assert.equal(bundle.status,'ready',JSON.stringify(bundle.findings));
    const carrier=path.join(dir,'source.zip');const bytes=Buffer.from(handoffPackageV1ZipBytes(bundle.bundle));await writeFile(carrier,bytes);
    const output=path.join(dir,'work');
    const r=await materializeCarriedWorkspace({carrier,workspace:'one',output});assert.equal(r.status,'ready',JSON.stringify(r));
    const hash=x=>createHash('sha256').update(x).digest('hex');
    assert.equal(r.source.carrierSha256,hash(bytes));assert.equal(r.source.workspaceId,'one');assert.match(r.source.archiveSha256,/^[a-f0-9]{64}$/);assert.equal(r.source.workspaceTarget,wp('one'));assert.equal(r.output.fileCount,5);assert.equal(r.output.workspaceTarget,wp('one'));assert.equal(r.remoteWrite,false);assert.equal(r.sourceMutation,false);
    for (const [member,expected] of [[wp('one'),Buffer.from(ws('one'))],['.topics/tasks/001-task.trace.md',Buffer.from(task('one','2026-10-19 10:00:00'))],['inputs/exact.txt',text],['inputs/binary.dat',binary],['inputs/empty.txt',Buffer.alloc(0)]]) assert.deepEqual(await readFile(path.join(output,member)),expected);
    assert.ok(!(await readdir(output)).includes('only-two.txt'));assert.ok(!(await readdir(output)).includes('.tiinex'));
    assert.equal((await materializeCarriedWorkspace({carrier,workspace:'two',output})).reason,'destination-exists');
    const empty=path.join(dir,'empty');await mkdir(empty);assert.equal((await materializeCarriedWorkspace({carrier,workspace:'one',output:empty})).reason,'destination-exists');assert.deepEqual(await readdir(empty),[]);
    const absent=path.join(dir,'not-written');
    assert.equal((await materializeCarriedWorkspace({carrier,workspace:'ONE',output:absent})).reason,'exact-workspace-unqualified');
    assert.equal((await materializeCarriedWorkspace({carrier,workspace:'one',output:absent,expectedArchiveSha256:'0'.repeat(64)})).reason,'expected-archive-sha256-mismatch');
    assert.equal((await materializeCarriedWorkspace({carrier,workspace:'one',output:absent,expectedArchiveSha256:'bad'})).reason,'expected-archive-sha256-invalid');
    assert.equal((await materializeCarriedWorkspace({carrier,workspace:'one',output:path.join(dir,'absent','work')})).status,'blocked');
    if(process.platform!=='win32') {
      const alias=path.join(dir,'alias');await symlink(output,alias,'dir');
      assert.equal((await materializeCarriedWorkspace({carrier,workspace:'one',output:path.join(alias,'work')})).reason,'destination-parent-not-canonical-directory');
      assert.equal((await materializeCarriedWorkspace({carrier,workspace:'one',output:alias})).reason,'destination-exists');
    }
    const invalid=path.join(dir,'invalid.zip');await writeFile(invalid,'not zip');assert.equal((await materializeCarriedWorkspace({carrier:invalid,workspace:'one',output:absent})).status,'blocked');
    const boot=manufactureHandoffPackageV1Direct({carrierMode:'bootstrap',carrierLineage:{dimension:'001',checkpointKind:'major',majorReason:'initial carrier root'},workspaceMaterializations:[],workspaceTargets:[],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(boot.status,'ready',JSON.stringify(boot.findings));const bootPath=path.join(dir,'bootstrap.zip');await writeFile(bootPath,handoffPackageV1ZipBytes(boot.bundle));assert.equal((await materializeCarriedWorkspace({carrier:bootPath,workspace:'one',output:absent})).reason,'pointerless-workspace-carrier-required');
    for(const unsafe of ['.tiinex/continuation.json','.git/config','Foo/x.txt','aux.txt','a.']) {
      const items=materializations.slice(0,1).map(w=>({...w,entries:[...w.entries,finalizeFile({path:unsafe,mediaType:'text/plain',content:'unsafe'}),...(unsafe==='Foo/x.txt'?[finalizeFile({path:'foo/y.txt',mediaType:'text/plain',content:'alias'})]:[])]}));
      const pack=make(items);
      if(pack.status==='ready') { const bad=path.join(dir,'unsafe.zip');await writeFile(bad,handoffPackageV1ZipBytes(pack.bundle));assert.equal((await materializeCarriedWorkspace({carrier:bad,workspace:'one',output:absent})).status,'blocked',unsafe); }
      // A producer can also reject the unsafe material before a carrier exists.
      else assert.notEqual(pack.status,'ready');
    }
    const log=[];const io={log:x=>log.push(JSON.parse(x)),error:x=>log.push(JSON.parse(x))};
    const args=['materialize-carried-workspace',carrier,'--workspace','one','--output',absent];
    for (const extra of [['--overwrite'],['--output',absent],['--expected-archive-sha256'],['--compact','true']]) {assert.equal(await runPortableCli([...args,...extra],io),2);assert.equal(log.at(-1).reason,'cli-arguments-invalid');}
    assert.equal(await runPortableCli([...args,'--expected-archive-sha256',r.source.archiveSha256,'--compact'],io),0);assert.equal(log.at(-1).status,'ready');assert.equal(log.at(-1).output.entriesSha256,r.output.entriesSha256);assert.ok(log.at(-1).nextOperations.continueSameCarrier.invocation.args.includes(carrier));assert.ok(log.at(-1).nextOperations.independentRoot.invocation.args.includes('--new-root'));
    const localSearch=log.at(-1).nextOperations.searchExisting.invocation;assert.ok(localSearch.args.includes(absent));assert.ok(localSearch.args.includes('title,summary,path,body'));assert.equal(localSearch.args.includes(carrier),false);
    assert.deepEqual(await readFile(carrier),bytes);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('simple blocked inventory query offers explicit retries and qualified inventory offers proportionate exact reads', async () => {
  const dir = await realpath(await mkdtemp(path.join(tmpdir(), 'tiinex-recovery-choice-')));
  try {
    const wp='.topics/.workspaces/tiinex-one.workspace.md';
    const tp='.topics/tasks/001-topic.trace.md';
    const ordinary='notes/inventing.md';
    const materializations=[{id:'one',entries:[
      finalizeFile({path:wp,mediaType:'text/markdown',content:ws('one')}),
      finalizeFile({path:tp,mediaType:'text/markdown',content:task('Selected task','2026-10-19 10:00:00')}),
      finalizeFile({path:ordinary,mediaType:'text/markdown',content:'# Ordinary note\n'})
    ]}];
    const bundle=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'001',checkpointKind:'major',majorReason:'initial carrier root'},workspaceMaterializations:materializations,workspaceTargets:[{workspaceId:'one',path:wp}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(bundle.status,'ready');
    const carrier=path.join(dir,'source with spaces.zip');const bytes=handoffPackageV1ZipBytes(bundle.bundle);await writeFile(carrier,bytes);
    const second=path.join(dir,'second.zip');await writeFile(second,bytes);
    const runtime={commandInvocation:{executable:process.execPath,entrypoint:'/runtime/tools/tiinex-portable.mjs'}};
    const call=async args=>{const out=[];const exit=await runPortableCli(args,{log:x=>out.push(x),error:x=>out.push(x)},runtime);return {exit,receipt:JSON.parse(out.at(-1))}};
    const run=op=>call(op.invocation.args.slice(1));
    const original=['discover-carrier-frontier',carrier,'--view','inventory','--query','inventing','--workspace','one','--limit','1','--brief'];
    const wrong=await call(original);assert.equal(wrong.exit,2);assert.equal(wrong.receipt.status,'blocked');assert.equal(wrong.receipt.reason,'query-requires-members-view');assert.equal(wrong.receipt.feed,undefined);assert.equal(wrong.receipt.recovery.state,'unexecuted-choice');
    const alternatives=wrong.receipt.recovery.alternatives;
    for (const op of Object.values(alternatives)) { assert.equal(op.invocation.executable,process.execPath);assert.equal(op.invocation.args[2],carrier); }
    const typed=await run(alternatives.typedText);assert.equal(typed.exit,0);assert.equal(typed.receipt.feed.total,1);assert.equal(typed.receipt.candidates[0].focusArg,'one/'+tp);assert.equal(typed.receipt.feed.limit,1);
    const member=await run(alternatives.ordinaryPaths);assert.equal(member.exit,0);assert.equal(member.receipt.feed.total,1);assert.equal(member.receipt.candidates[0].focusArg,'one/'+ordinary);
    const readMember=await call(member.receipt.nextOperations.focus.invocation.args.slice(1).map(x=>x==='<candidate.focusArg>'?member.receipt.candidates[0].focusArg:x==='<candidate.sha256>'?member.receipt.candidates[0].sha256:x));
    assert.equal(readMember.exit,0);assert.equal(readMember.receipt.sourceRead.content,'# Ordinary note\n');assert.equal(readMember.receipt.selected.materialKind,'ordinary-workspace-member');assert.equal(readMember.receipt.feed,undefined);
    const inventory=await call(['discover-carrier-frontier',carrier,'--view','inventory','--kind','task','--workspace','one','--brief']);assert.equal(inventory.exit,0);
    const read=await call(inventory.receipt.nextOperations.focus.invocation.args.slice(1).map(x=>x==='<candidate.focusArg>'?inventory.receipt.candidates[0].focusArg:x));assert.equal(read.exit,0);assert.equal(read.receipt.sourceRead.content,task('Selected task','2026-10-19 10:00:00'));assert.equal(read.receipt.feed,undefined);
    const find=await call(inventory.receipt.nextOperations.typedText.invocation.args.slice(1).map(x=>x==='<text>'?'inventing':x));assert.equal(find.exit,0);assert.equal(find.receipt.feed.total,1);
    const legacy=await call(['discover-carrier-frontier',carrier,'--focus','one/'+tp,'--read-content','--depth','1','--brief']);assert.equal(legacy.exit,0);assert.deepEqual(legacy.receipt.sourceRead,read.receipt.sourceRead);assert.deepEqual(legacy.receipt.focus.edges,read.receipt.focus.edges);assert.ok(legacy.receipt.feed);
    const scoped=await call([...original,'--scope','topics','--kind','task','--compare-carrier',second]);assert.equal(scoped.exit,2);assert.equal(scoped.receipt.recovery.alternatives.ordinaryPaths,undefined);
    const pair=await run(scoped.receipt.recovery.alternatives.typedText);assert.equal(pair.exit,0);assert.equal(pair.receipt.mode,'paired-independent-carriers');assert.deepEqual(pair.receipt.sources.map(x=>x.sourceBinding.carrier),[carrier,second]);assert.ok(pair.receipt.sources.every(x=>x.feed.total===1));
    for(const flags of [['--cursor','opaque'],['--focus','one/'+tp],['--depth','2'],['--full'],['--expected-sha256','bad'],['--kind','no-such-kind'],['--limit','1'],['--compare-carrier',carrier],['--bogus']]) {const r=await call([...original,...flags]);assert.equal(r.exit,2,JSON.stringify(flags));assert.equal(r.receipt.recovery,undefined,JSON.stringify(flags));}
    const absent=await call(['discover-carrier-frontier',path.join(dir,'missing.zip'),'--view','inventory','--query','inventing']);assert.equal(absent.exit,2);const notReady=await run(absent.receipt.recovery.alternatives.typedText);assert.equal(notReady.exit,2);assert.equal(notReady.receipt.feed,undefined);
    assert.deepEqual(await readFile(carrier),Buffer.from(bytes));assert.deepEqual(await readFile(second),Buffer.from(bytes));
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('paired carried search preserves separate exact identities even with identical Workspace and artifact coordinates', async () => {
  const dir=await realpath(await mkdtemp(path.join(tmpdir(),'tiinex-paired-carried-search-')));
  try {
    const wp='.topics/.workspaces/tiinex-one.workspace.md';
    const commonPath='.topics/tasks/001-shared.trace.md';
    const secondPath='.topics/tasks/002-secondary.trace.md';
    const build=async (filename,label,extra='')=>{
      const entries=[finalizeFile({path:wp,mediaType:'text/markdown',content:ws('one')}),
        finalizeFile({path:commonPath,mediaType:'text/markdown',content:task('Shared '+label,'2026-10-19 10:00:00')}),
        finalizeFile({path:secondPath,mediaType:'text/markdown',content:task('Secondary','2026-10-19 10:00:00')})];
      if(extra) entries.push(finalizeFile({path:'ordinary.txt',mediaType:'text/plain',content:extra}));
      const bundle=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'001',checkpointKind:'major',majorReason:'initial carrier root'},workspaceMaterializations:[{id:'one',entries}],workspaceTargets:[{workspaceId:'one',path:wp}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
      assert.equal(bundle.status,'ready',JSON.stringify(bundle.findings));
      const p=path.join(dir,filename);await writeFile(p,handoffPackageV1ZipBytes(bundle.bundle));return p;
    };
    const left=await build('left.zip','Alpha'); const right=await build('right.zip','Beta');const other=await build('same-member-different-snapshot.zip','Alpha','different ordinary material');
    const input={carrier:left,compareCarrier:right,view:'search',query:'inventing',workspace:'one',kind:'task',limit:1};
    const pair=await discoverCarrierFrontier(input); assert.equal(pair.status,'ready');assert.equal(pair.mode,'paired-independent-carriers');
    assert.deepEqual(pair.sources.map(s=>s.side),['left','right']);
    const [l,r]=pair.sources;assert.equal(l.sourceBinding.carrier,left);assert.equal(r.sourceBinding.carrier,right);
    assert.deepEqual(l.candidates,(await discoverCarrierFrontier({...input,compareCarrier:undefined})).candidates);
    assert.deepEqual(r.candidates,(await discoverCarrierFrontier({...input,carrier:right,compareCarrier:undefined})).candidates);
    assert.equal(l.candidates[0].focusArg,r.candidates[0].focusArg);assert.notEqual(l.candidates[0].sha256,r.candidates[0].sha256);
    assert.equal(l.feed.total,2);assert.equal(r.feed.total,2);assert.ok(l.feed.nextCursor&&r.feed.nextCursor);assert.notEqual(l.feed.nextCursor,r.feed.nextCursor);
    const focus={carrier:left,view:'focus',focus:l.candidates[0].focusArg,readContent:true,expectedSha256:l.candidates[0].sha256,expectedArchiveSha256:l.sourceBinding.workspaces[0].archiveSha256};
    const good=await discoverCarrierFrontier(focus);assert.equal(good.status,'ready');assert.equal(good.sourceRead.sha256,l.candidates[0].sha256);assert.match(good.sourceRead.content,/Shared Alpha/);
    assert.equal((await discoverCarrierFrontier({...focus,carrier:right})).reason,'expected-member-sha256-mismatch');
    assert.equal((await discoverCarrierFrontier({...focus,carrier:other})).reason,'expected-archive-sha256-mismatch');
    assert.equal((await discoverCarrierFrontier({...focus,expectedSha256:'bad'})).reason,'expected-digest-invalid');
    assert.equal((await discoverCarrierFrontier({...input,expectedSha256:l.candidates[0].sha256})).reason,'expected-digest-requires-focus-view');
    assert.equal((await discoverCarrierFrontier({...input,cursor:l.feed.nextCursor})).reason,'paired-search-cursor-invalid');
    assert.equal((await discoverCarrierFrontier({...input,carrier:right,compareCarrier:undefined,cursor:l.feed.nextCursor})).reason,'cursor-invalid-or-stale');
    assert.equal((await discoverCarrierFrontier({...input,compareCarrier:left})).reason,'paired-search-requires-distinct-carrier-paths');
    const bad=await discoverCarrierFrontier({...input,compareCarrier:path.join(dir,'missing.zip')});assert.equal(bad.reason,'paired-search-source-unqualified');assert.equal(bad.sources[0].status,'ready');assert.equal(bad.sources[1].status,'blocked');assert.equal(bad.sources[0].candidates,undefined);
    const zero=await discoverCarrierFrontier({...input,query:'Alpha'});assert.equal(zero.status,'ready');assert.equal(zero.sources[0].feed.total,1);assert.equal(zero.sources[1].feed.total,0);
    const responses=[];const io={log:x=>responses.push(JSON.parse(x)),error:x=>responses.push(JSON.parse(x))};const runtime={commandInvocation:{executable:process.execPath,entrypoint:'/runtime/tools/tiinex-portable.mjs'}};
    const args=['discover-carrier-frontier',left,'--view','search','--query','inventing','--workspace','one','--kind','task','--limit','1','--compare-carrier',right,'--brief'];
    assert.equal(await runPortableCli(args,io,runtime),0);const paired=responses.at(-1);
    for (const [source,carrier] of paired.sources.map((s,i)=>[s,[left,right][i]])) {
      const replacements={'<candidate.focusArg>':source.candidates[0].focusArg,'<candidate.sha256>':source.candidates[0].sha256,'<selected-source-workspace.archiveSha256>':source.sourceBinding.workspaces[0].archiveSha256};
      const a=source.nextOperations.focus.invocation.args.slice(1).map(x=>replacements[x]||x);assert.equal(a[1],carrier);assert.equal(await runPortableCli(a,io,runtime),0);assert.equal(responses.at(-1).sourceRead.sha256,source.candidates[0].sha256);
      assert.equal(await runPortableCli(source.nextOperations.nextPage.invocation.args.slice(1),io,runtime),0);assert.equal(responses.at(-1).candidates[0].focusArg,'one/'+secondPath);assert.equal(responses.at(-1).nextOperations.nextPage,null);
    }
    for (const extra of [['--query','other'],['--carrier',right],['--expected-sha256'],['--compare-carrier']]) { assert.equal(await runPortableCli([...args,...extra],io,runtime),2);assert.equal(responses.at(-1).reason,'cli-arguments-invalid'); }
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('oversized focus projects exact UTF-8 bounded reads and materialization with both digest guards', async t => {
  const dir = await realpath(await mkdtemp(path.join(tmpdir(),'tiinex-paged-read-')));t.after(()=>rm(dir,{recursive:true,force:true}));
  const wp='.topics/.workspaces/tiinex-one.workspace.md';
  const exact=Buffer.from('x'.repeat(65535)+'😀'+'å'+'end\r\n');
  const markdown=Buffer.from('# Start å\r\n'+Array.from({length:30},(_,i)=>'## Middle '+i+'\n').join('')+'```md\n# Fake heading\n```\n'+'x'.repeat(66000)+'\n## Next Artifacts 😀\ncurrent\n');
  const entries=[finalizeFile({path:wp,mediaType:'text/markdown',content:ws('one')}),
    finalizeFile({path:'inputs/large.md',mediaType:'text/markdown',data:markdown}),
    ...[[65535,'small'],[65536,'edge'],[65537,'large']].map(([n,name])=>finalizeFile({path:`inputs/${name}.txt`,mediaType:'text/plain',data:Buffer.alloc(n,120)})),
    finalizeFile({path:'inputs/exact.txt',mediaType:'text/plain',data:exact}),
    finalizeFile({path:'inputs/binary.txt',mediaType:'text/plain',data:Buffer.concat([Buffer.alloc(65536,120),Buffer.from([255])])})];
  const bundle=manufactureHandoffPackageV1Direct({carrierMode:'workspace',workspaceMaterializations:[{id:'one',entries}],workspaceTargets:[{workspaceId:'one',path:wp}],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
  assert.equal(bundle.status,'ready',JSON.stringify(bundle.findings));
  const carrier=path.join(dir,'test.zip');await writeFile(carrier,handoffPackageV1ZipBytes(bundle.bundle));
  const input={carrier,view:'focus',readContent:true};
  for(const name of ['small','edge']) assert.equal((await discoverCarrierFrontier({...input,focus:`one/inputs/${name}.txt`})).status,'ready');
  const blocked=await discoverCarrierFrontier({...input,focus:'one/inputs/large.txt'});assert.equal(blocked.reason,'read-content-too-large');assert.equal(blocked.sourceRead,undefined);
  const focus='one/inputs/exact.txt';const first=await discoverCarrierFrontier({...input,focus,readOffset:0});assert.equal(first.status,'ready',JSON.stringify(first));assert.equal(first.sourceRead.range.endByteExclusive,65535);assert.equal(first.sourceRead.range.nextOffset,65535);
  const guard={expectedSha256:first.sourceRead.sha256,expectedArchiveSha256:first.sourceRead.archiveSha256};
  const second=await discoverCarrierFrontier({...input,focus,readOffset:65535,...guard});assert.equal(second.status,'ready');assert.equal(second.sourceRead.range.nextOffset,null);assert.deepEqual(Buffer.from(first.sourceRead.content+second.sourceRead.content),exact);
  assert.equal((await discoverCarrierFrontier({...input,focus,readOffset:65536,...guard})).reason,'read-offset-not-utf8-boundary');
  assert.equal((await discoverCarrierFrontier({...input,focus,readOffset:0,expectedSha256:'0'.repeat(64)})).reason,'expected-member-sha256-mismatch');
  assert.equal((await discoverCarrierFrontier({...input,focus,readOffset:0,expectedArchiveSha256:'0'.repeat(64)})).reason,'expected-archive-sha256-mismatch');
  for(const readOffset of [-1,0.5,'1e2',exact.length]) assert.equal((await discoverCarrierFrontier({...input,focus,readOffset})).status,'blocked');
  for(const readBytes of [0,3,65537]) assert.equal((await discoverCarrierFrontier({...input,focus,readOffset:0,readBytes})).reason,'read-range-invalid');
  assert.equal((await discoverCarrierFrontier({...input,focus:'one/inputs/binary.txt',readOffset:0})).reason,'read-content-not-lossless-text');
  const out=[];const io={log:x=>out.push(x),error:x=>out.push(x)};
  assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--view','focus','--focus',focus,'--read-content'],io),2);
  const receipt=JSON.parse(out.at(-1));assert.equal(receipt.reason,'read-content-too-large');
  const next=receipt.nextOperations.readFirstPage.invocation.args;assert.ok(next.includes(guard.expectedSha256));assert.ok(next.includes(guard.expectedArchiveSha256));
  assert.equal(await runPortableCli(next,io),0);const page=JSON.parse(out.at(-1));assert.equal(page.sourceRead.range.byteLength,16384);assert.ok(page.nextOperations.readNextPage);
  const mdFocus='one/inputs/large.md';
  assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--view','focus','--focus',mdFocus,'--read-content'],io),2);
  const mdReceipt=JSON.parse(out.at(-1));assert.equal(mdReceipt.headingNavigation.total,32);assert.equal(mdReceipt.headingNavigation.omitted,8);assert.equal(mdReceipt.headingNavigation.headings.length,24);assert.ok(!mdReceipt.headingNavigation.headings.some(h=>h.title==='Fake heading'));
  const heading=mdReceipt.headingNavigation.headings.at(-1);assert.equal(heading.title,'Next Artifacts 😀');assert.equal(heading.startByte,markdown.indexOf(Buffer.from('## Next Artifacts')));
  const selectedRead=mdReceipt.nextOperations.readAtHeading.invocation.args.map(x=>x==='<heading.startByte>'?String(heading.startByte):x);
  assert.equal(await runPortableCli(selectedRead,io),0);assert.deepEqual(Buffer.from(JSON.parse(out.at(-1)).sourceRead.content),markdown.subarray(heading.startByte));
  const materialize=receipt.nextOperations.materializeExactMember.invocation.args.map(x=>x==='<new-local-file>'?path.join(dir,'recovered.txt'):x);
  assert.equal(await runPortableCli(materialize,io),0);assert.deepEqual(await readFile(path.join(dir,'recovered.txt')),exact);
  assert.equal((await materializeCarriedMember({carrier,focus,output:path.join(dir,'never-written'),expectedArchiveSha256:'0'.repeat(64)})).reason,'expected-archive-sha256-mismatch');
});
