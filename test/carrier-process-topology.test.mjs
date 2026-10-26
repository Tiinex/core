import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { discoverCarrierFrontier } from '../src/tooling/portable/adapters/node/carrierFrontier.discovery.js';
import { runPortableCli } from '../src/tooling/portable/adapters/cli/cli.run.js';
import { manufactureHandoffPackageV1Direct } from '../src/tooling/portable/handoff/handoffPackageV1.manufacture.js';
import { handoffPackageV1ZipBytes } from '../src/tooling/portable/handoff/handoffPackageV1.zip.js';
import { finalizeFile } from '../src/export/package.fileMap.js';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { C14N_V2_VALIDATOR_TARGET } from '../src/integrity/integrity.methodReference.js';
import { currentSchemaTarget } from './helpers/current-schema-targets.mjs';

const schema = (id) => currentSchemaTarget(id);
const sealed = (markdown) => sealC14nV2Self(markdown).markdown;
const workspace = sealed(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${schema('tiinex.root.v1')})\n- Current\n  - Current Schema: [tiinex.workspace.v1](${schema('tiinex.workspace.v1')})\n  - Created At: 2026-10-20 00:00:00\n  - Authors: Fixture\n  - Summary: Local Process graph fixture\n  - Status: ready/local\n\n---\n\n# Graph Workspace\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
function artifact(title, id, parent = null) {
  const parentPart = parent ? `- Parent\n  - Parent Schema: [${parent.schema}](${schema(parent.schema)})\n  - Created At: 2026-10-20 00:00:00\n  - Trace: [${parent.label}](${parent.path})\n  - Origin:\n    - [relative](${parent.path})\n` : '';
  return sealed(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${schema('tiinex.root.v1')})\n${parentPart}- Current\n  - Current Schema: [${id}](${schema(id)})\n  - Created At: 2026-10-20 00:00:00\n  - Authors: Fixture\n  - Summary: Fixture ${title}\n  - Status: ready/local\n\n---\n\n# ${title}\n\n## ${id === 'tiinex.process.v1' ? 'Process Identity' : 'Transition Identity'}\n\n- Name: ${title}\n- Version: 1\n- Canonical Identifier: fixture.${title.toLowerCase().replace(/ /g,'-')}.v1\n- Transition Family: fixture-process\n\n## Applicability And Conditions\n\n- Applicability Meaning: only when selected by qualified authority\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
}

test('Process graph uses Parent solely for continuity, keeps branch IDs, requires exact Process focus, and never infers executable order', async () => {
  const root = await mkdtemp(path.join(tmpdir(),'tiinex-parent-process-'));
  try {
    const id = 'test';
    const base = '.topics/.processes/experiment';
    const paths = [`${base}/001-root.trace.md`,`${base}/001-1-observe.trace.md`,`${base}/001-2-repeat.trace.md`,`${base}/001-1-1-evaluate.trace.md`];
    const source = [
      artifact('Experiment','tiinex.process.v1'),
      artifact('Observe','tiinex.transition.definition.v1',{schema:'tiinex.process.v1',label:'Experiment',path:'001-root.trace.md'}),
      artifact('Repeat','tiinex.transition.definition.v1',{schema:'tiinex.process.v1',label:'Experiment',path:'001-root.trace.md'}),
      artifact('Evaluate','tiinex.transition.definition.v1',{schema:'tiinex.transition.definition.v1',label:'Observe',path:'001-1-observe.trace.md'})
    ];
    const wp='.topics/.workspaces/tiinex-test.workspace.md';
    const material = manufactureHandoffPackageV1Direct({ carrierMode:'workspace',
      carrierLineage:{dimension:'777-1',parentDimension:'777',checkpointKind:'progression'},
      workspaceMaterializations:[{id,entries:[finalizeFile({path:wp,mediaType:'text/markdown',content:workspace}),
        ...paths.map((p,i)=>finalizeFile({path:p,mediaType:'text/markdown',content:source[i]}))]}],
      workspaceTargets:[{workspaceId:id,path:wp}],
      additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],
      requirements:{},handoffRoutes:[] });
    assert.equal(material.status,'ready');
    const carrier=path.join(root,'test.handoff-package.zip');
    await writeFile(carrier,handoffPackageV1ZipBytes(material.bundle));
    const focus=`${id}/${paths[0]}`;
    const graph = await discoverCarrierFrontier({carrier,focus,processTopology:true,brief:true});
    assert.notEqual(graph.status,'blocked',JSON.stringify(graph));
    assert.equal(graph.processTopology.sourceProcess.path,focus);
    assert.equal(graph.processTopology.summary.transitionDefinitions,3);
    assert.equal(graph.processTopology.summary.parentContinuityEdges,3);
    assert.equal(graph.processTopology.summary.explicitNonParentRelationEdges,0);
    assert.equal(graph.processTopology.qualification.executableOrdering,'not-projected');
    assert.equal(graph.processTopology.qualification.applicability,'not-evaluated');
    assert.equal(graph.processTopology.qualification.execution,'not-authorized');
    assert.equal(graph.processTopology.processQualificationMap.identity.state,'no-duplicate-identifier-observed-in-qualified-carrier');
    assert.equal(graph.processTopology.processQualificationMap.transitionDefinitions.observed,3);
    assert.equal(graph.processTopology.processQualificationMap.relationTopology.executableOrdering,'unqualified');
    assert.equal(graph.processTopology.processQualificationMap.selection.applicability,'unresolved-without-qualified-owning-invocation');
    assert.match(graph.processTopology.processQualificationMap.boundary,/No extra schema/i);
    const children = graph.processTopology.parentContinuityEdges.filter((e)=>e.from===focus);
    assert.equal(children.length,2);
    assert.ok(graph.processTopology.parentContinuityEdges.some((e)=>e.from.endsWith(paths[1])&&e.to.endsWith(paths[3])));
    assert.ok(graph.processTopology.parentContinuityEdges.every((e)=>e.kind==='parent-continuity'&&e.executionOrder==='not-inferred-from-parent'));
    const invalids = [
      [{carrier,processTopology:true},'process-topology-requires-focus'],
      [{carrier,processTopology:true,focus:`${id}/${paths[1]}`},'process-topology-focus-not-process'],
      [{carrier,processTopology:true,focus:'test/.topics/.processes/missing.trace.md'},'focus-unresolved']
    ];
    for (const [request,reason] of invalids) assert.equal((await discoverCarrierFrontier(request)).reason,reason);
    const output=[];const io={log:(x)=>output.push(x),error:(x)=>output.push(x)};
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--focus',focus,'--process-topology','--brief'],io),0);
    assert.equal(JSON.parse(output.at(-1)).processTopology.summary.transitionDefinitions,3);
    assert.equal(await runPortableCli(['discover-carrier-frontier',carrier,'--process-topology'],io),2);
    assert.equal(JSON.parse(output.at(-1)).reason,'process-topology-requires-focus');
    // A correctly packaged archive does not make a tampered Process root a
    // semantically qualified Process merely because its Workspace digest matches.
    const tampered=manufactureHandoffPackageV1Direct({carrierMode:'workspace',
      carrierLineage:{dimension:'779-1',parentDimension:'779',checkpointKind:'progression'},
      workspaceMaterializations:[{id,entries:[finalizeFile({path:wp,mediaType:'text/markdown',content:workspace}),
        ...paths.map((p,i)=>finalizeFile({path:p,mediaType:'text/markdown',content:i===0?source[i].replace('# Experiment','# Altered Experiment'):source[i]}))]}],
      workspaceTargets:[{workspaceId:id,path:wp}],
      additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],
      requirements:{},handoffRoutes:[]});
    assert.equal(tampered.status,'ready');
    const tamperedCarrier=path.join(root,'tampered.handoff-package.zip');
    await writeFile(tamperedCarrier,handoffPackageV1ZipBytes(tampered.bundle));
    assert.equal((await discoverCarrierFrontier({carrier:tamperedCarrier,focus,processTopology:true})).reason,
      'process-topology-root-integrity-unqualified');
  } finally {await rm(root,{recursive:true,force:true});}
});

test('qualified repaired native Process retains two Parent branches and typed catalog semantics without asserting execution', async () => {
  const dir=await mkdtemp(path.join(tmpdir(),'tiinex-native-process-'));
  try {
    const native=process.env.TIINEX_TEST_NATIVE_ROOT;
    assert.ok(native,'Native source must be qualified by the test runtime');
    const processDir=path.join(native,'.topics/.processes/session-grounding-and-continuity');
    const {readdir}=await import('node:fs/promises');
    const entries=await readdir(processDir);
    const selected=entries.filter((name)=>name.endsWith('.trace.md')).sort();
    assert.equal(selected.length,13);
    const material=manufactureHandoffPackageV1Direct({carrierMode:'workspace',
      carrierLineage:{dimension:'778-1',parentDimension:'778',checkpointKind:'progression'},
      workspaceMaterializations:[{id:'native',entries:[
        finalizeFile({path:'.topics/.workspaces/tiinex-native.workspace.md',mediaType:'text/markdown',content:workspace}),
        ...await Promise.all(selected.map(async (name)=>finalizeFile({path:`.topics/.processes/session-grounding-and-continuity/${name}`,mediaType:'text/markdown',content:await readFile(path.join(processDir,name),'utf8')})))
      ]}], workspaceTargets:[{workspaceId:'native',path:'.topics/.workspaces/tiinex-native.workspace.md'}],
      additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
    assert.equal(material.status,'ready');
    const carrier=path.join(dir,'process.handoff-package.zip');
    await writeFile(carrier,handoffPackageV1ZipBytes(material.bundle));
    const focus='native/.topics/.processes/session-grounding-and-continuity/001-session-grounding-and-continuity-process.trace.md';
    const projected=await discoverCarrierFrontier({carrier,focus,processTopology:true,brief:true});
    assert.notEqual(projected.status,'blocked');
    const topology=projected.processTopology;
    assert.equal(topology.summary.transitionDefinitions,12);
    assert.equal(topology.summary.canonicalReadQualified,12);
    assert.equal(topology.summary.parentContinuityEdges,12);
    assert.equal(topology.parentContinuityEdges.filter((edge)=>edge.from===focus).length,2);
    assert.equal(topology.summary.parentIntegrityMismatches,0);
    assert.equal(topology.processQualificationMap.parentContinuity.mismatches,0);
    assert.equal(topology.processQualificationMap.transitionDefinitions.readQualified,12);
    assert.equal(topology.processQualificationMap.relationTopology.declaredEdges,0);
    assert.equal(topology.processQualificationMap.selection.execution,'not-authorized-by-definition-carriage');
    const gate=topology.processQualificationMap.decisionPreflight;
    assert.equal(gate.inspection.identity,'exact-identifier-unambiguous');
    assert.equal(gate.inspection.transitionDefinitions,'typed-sources-read-qualified');
    assert.equal(gate.inspection.transitionIdentities,'no-duplicate-canonical-transition-ids');
    assert.equal(gate.inspection.parentContinuity,'no-mismatch-observed');
    assert.equal(gate.invocation.state,'not-qualified-from-inventory-or-process-source');
    assert.equal(gate.actionAuthority.state,'not-established-by-process-definition');
    assert.equal(gate.executableTopology.state,'no-explicit-relation-topology');
    assert.ok(gate.unresolvedPrerequisites.includes('qualified-owning-invocation'));
    assert.ok(gate.unresolvedPrerequisites.includes('conditional-relation-and-order-qualification'));
    assert.ok(gate.forbiddenInferences.includes('parent-is-execution-order'));
    assert.ok(gate.forbiddenInferences.includes('port-match-is-relation'));
    assert.equal(topology.processQualificationMap.identity.state,'no-duplicate-identifier-observed-in-qualified-carrier');
    assert.equal(topology.processQualificationMap.exactNextSources.length,0);
    assert.equal(topology.summary.explicitNonParentRelationEdges,0);
    assert.equal(topology.summary.duplicateCanonicalTransitionIds,0);
    assert.equal(topology.transitions.filter((step)=>step.inputRoles.length>0).length,6);
    assert.equal(topology.transitions.filter((step)=>step.outputRoles.length>0).length,6);
    assert.equal(topology.qualification.executableOrdering,'not-projected');
    assert.equal(topology.qualification.applicability,'not-evaluated');
    assert.equal(topology.qualification.execution,'not-authorized');
    assert.equal(topology.portCompatibility.summary.qualifiedTransitions,12);
    assert.equal(topology.portCompatibility.summary.matchingPortPairs,5);
    assert.equal(topology.portCompatibility.summary.inputPortsWithoutInProcessMatch,1);
    assert.equal(topology.portCompatibility.summary.ambiguousPortPairs,0);
    assert.ok(topology.portCompatibility.possibleMatches.every(h=>h.boundary.includes('No Relation edge')));
    assert.equal(topology.explicitRelationEdges.length,0);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('advisory port hints distinguish exact compatible sources, ambiguity and incompatible schema, never creating execution edges', async () => {
  const {projectQualifiedProcessPortHints} = await import('../src/tooling/portable/adapters/node/carrierFrontier.discovery.js');
  const typed = (path, inputs=[], outputs=[], state='canonical-transition-read-qualified') => ({
    path,readQualification:state,
    inputRoles:inputs.map(([name,kind='',schemaConstraint=''])=>({name,fields:{'Target Kind':kind,'Schema Constraint':schemaConstraint}})),
    outputRoles:outputs.map(([name,kind='',schemaConstraint=''])=>({name,fields:{'Target Kind':kind,'Schema Constraint':schemaConstraint}}))
  });
  const a = projectQualifiedProcessPortHints([
    typed('a',[],[['Sample','artifact','specimen.v1']]),
    typed('b',[['Sample','artifact','specimen.v1']],[]),
    typed('c',[],[['Sample','artifact','specimen.v1']]),
    typed('d',[['Sample','artifact','incompatible.v1']],[]),
    typed('e',[],[['Sample','non-artifact','specimen.v1']]),
    typed('f',[['Unknown','non-artifact']],[]),
    typed('g',[],[['Unknown','non-artifact']],'self-integrity-unqualified')
  ]);
  assert.equal(a.summary.matchingPortPairs,2);
  assert.equal(a.summary.ambiguousPortPairs,2);
  assert.deepEqual(a.possibleMatches.map(x=>x.producer),['a','c']);
  assert.ok(a.possibleMatches.every(x=>x.consumer==='b' && x.status==='ambiguous-lexical-contract-match'));
  assert.ok(a.unmatchedInputPorts.some(x=>x.transitionPath==='d'));
  assert.ok(a.unmatchedInputPorts.some(x=>x.transitionPath==='f'));
  assert.match(a.boundary,/no Process applicability/i);
  assert.equal(Object.hasOwn(a,'executableEdges'),false);
});

test('advisory port hints are bounded and never promote unqualified source metadata', async () => {
  const {projectQualifiedProcessPortHints} = await import('../src/tooling/portable/adapters/node/carrierFrontier.discovery.js');
  const role = (name)=>({name,fields:{'Target Kind':'non-artifact'}});
  const huge=projectQualifiedProcessPortHints([
    {path:'many',readQualification:'canonical-transition-read-qualified',inputRoles:Array.from({length:1100},(_,i)=>role('input-'+i)),outputRoles:[]},
    {path:'unqualified',readQualification:'self-integrity-unqualified',inputRoles:[],outputRoles:[role('input-1')]}
  ]);
  assert.equal(huge.status,'port-declarations-over-limit');
  assert.equal(huge.possibleMatches.length,0);
  assert.match(huge.boundary,/no compatibility or executable edge/i);
});

test('Process qualification map preserves same-ID source collision and never promotes it to invocation', async () => {
  const root=await mkdtemp(path.join(tmpdir(),'tiinex-process-identity-audit-'));
  try {
    const ws='.topics/.workspaces/tiinex-test.workspace.md';
    const a='.topics/processes/alpha.trace.md';
    const b='.topics/processes/beta.trace.md';
    const source=artifact('Experiment','tiinex.process.v1');
    const material=manufactureHandoffPackageV1Direct({carrierMode:'workspace',
      carrierLineage:{dimension:'782-1',parentDimension:'782',checkpointKind:'progression'},
      workspaceMaterializations:[{id:'test',entries:[
        finalizeFile({path:ws,mediaType:'text/markdown',content:workspace}),
        finalizeFile({path:a,mediaType:'text/markdown',content:source}),
        finalizeFile({path:b,mediaType:'text/markdown',content:source})
      ]}],workspaceTargets:[{workspaceId:'test',path:ws}],
      additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],
      requirements:{},handoffRoutes:[]});
    assert.equal(material.status,'ready');
    const carrier=path.join(root,'collision.handoff-package.zip');
    await writeFile(carrier,handoffPackageV1ZipBytes(material.bundle));
    const graph=await discoverCarrierFrontier({carrier,focus:`test/${a}`,processTopology:true,brief:true});
    assert.notEqual(graph.status,'blocked',JSON.stringify(graph));
    const q=graph.processTopology.processQualificationMap;
    assert.equal(q.identity.state,'identifier-collides-in-qualified-carrier');
    assert.deepEqual(q.identity.competingSources,[`test/${b}`]);
    assert.equal(q.identity.exactSelectedSource,`test/${a}`);
    assert.deepEqual(q.exactNextSources,[`test/${a}`,`test/${b}`]);
    assert.equal(q.selection.applicability,'unresolved-without-qualified-owning-invocation');
    assert.equal(q.decisionPreflight.inspection.identity,'unresolved');
    assert.ok(q.decisionPreflight.unresolvedPrerequisites.includes('exact-process-identity'));
    assert.equal(q.decisionPreflight.invocation.source,null);
    assert.equal(q.relationTopology.executableOrdering,'unqualified');
  } finally {await rm(root,{recursive:true,force:true});}
});

test('Process Relation child targets remain distinct and unqualified source never becomes an executable edge', async () => {
  const dir = await mkdtemp(path.join(tmpdir(),'tiinex-process-relations-'));
  try {
    const base='.topics/.processes/experiment';
    const rootPath=`${base}/001-root.trace.md`;
    const stepPath=`${base}/001-1-review.trace.md`;
    const relationPath=`${base}/001-1-1-return.trace.md`;
    const nextProcessPath='.topics/.processes/next/001-next.trace.md';
    const root=artifact('Experiment','tiinex.process.v1');
    const step=artifact('Review','tiinex.transition.definition.v1',{schema:'tiinex.process.v1',label:'Experiment',path:'001-root.trace.md'});
    const target=artifact('Next','tiinex.process.v1');
    const relation=sealed(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${schema('tiinex.root.v1')})\n- Parent\n  - Parent Schema: [tiinex.transition.definition.v1](${schema('tiinex.transition.definition.v1')})\n  - Created At: 2026-10-20 00:00:00\n  - Trace: [Review](001-1-review.trace.md)\n  - Origin:\n    - [relative](001-1-review.trace.md)\n- Current\n  - Current Schema: [tiinex.relation.v1](${schema('tiinex.relation.v1')})\n  - Created At: 2026-10-20 00:00:00\n  - Authors: Fixture\n  - Summary: Explicit branch declaration\n  - Status: proposed/local\n\n---\n\n# Return\n\n## Relation Declaration\n\n- Relation Type: process branch uses sub-process\n- Relation Direction: review -> next process\n- Relation Scope: fixture topology\n- Relation Family: process composition\n\n## Relation Target\n\n- Target: [Next](../next/001-next.trace.md)\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
    const entries=[['.topics/.workspaces/tiinex-test.workspace.md',workspace],[rootPath,root],[stepPath,step],[relationPath,relation],[nextProcessPath,target]];
    const make=async (targetBytes)=>{
      const material=manufactureHandoffPackageV1Direct({carrierMode:'workspace',
        carrierLineage:{dimension:'784-1',parentDimension:'784',checkpointKind:'progression'},
        workspaceMaterializations:[{id:'test',entries:entries.map(([p,v])=>finalizeFile({path:p,mediaType:'text/markdown',content:p===nextProcessPath?targetBytes:v}))}],
        workspaceTargets:[{workspaceId:'test',path:'.topics/.workspaces/tiinex-test.workspace.md'}],
        additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
      assert.equal(material.status,'ready');
      const carrier=path.join(dir,`${targetBytes===target?'valid':'modified'}.zip`);
      await writeFile(carrier,handoffPackageV1ZipBytes(material.bundle));
      return discoverCarrierFrontier({carrier,focus:`test/${rootPath}`,processTopology:true,brief:true});
    };
    const clean=(await make(target)).processTopology;
    assert.equal(clean.summary.transitionDefinitions,1);
    assert.equal(clean.summary.relationSourceArtifacts,1);
    assert.equal(clean.summary.declaredRelationEdges,1);
    assert.equal(clean.summary.explicitNonParentRelationEdges,0);
    assert.equal(clean.summary.unqualifiedRelationDeclarations,1);
    assert.equal(clean.excludedNonTransitionChildren.length,0);
    assert.equal(clean.parentContinuityEdges.length,1);
    assert.equal(clean.relationSources[0].parentPaths[0],`test/${stepPath}`);
    assert.equal(clean.declaredRelationEdges[0].to,`test/${nextProcessPath}`);
    assert.equal(clean.declaredRelationEdges[0].declaration.type,'process branch uses sub-process');
    assert.equal(clean.declaredRelationEdges[0].sourceQualification,'relation-source-not-fully-qualified');
    assert.equal(clean.qualification.execution,'not-authorized');
    assert.equal(clean.processQualificationMap.decisionPreflight.executableTopology.qualification,'not-evaluated-for-execution');
    const changed=(await make(target.replace('# Next','# Altered Next'))).processTopology;
    assert.equal(changed.summary.declaredRelationEdges,1);
    assert.equal(changed.summary.explicitNonParentRelationEdges,0);
    assert.equal(changed.summary.unqualifiedRelationDeclarations,1);
  } finally {await rm(dir,{recursive:true,force:true});}
});
