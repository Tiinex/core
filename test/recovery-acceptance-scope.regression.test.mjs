import test from 'node:test';
import assert from 'node:assert/strict';
import { auditPortableRecoveryAcceptance } from '../src/tooling/portable/handoff/recoveryAcceptanceAudit.js';
import { manufactureHandoffPackageV1Direct } from '../src/tooling/portable/handoff/handoffPackageV1.manufacture.js';
import { finalizeFile } from '../src/export/package.fileMap.js';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { C14N_V2_VALIDATOR_TARGET } from '../src/integrity/integrity.methodReference.js';
import { currentSchemaTarget } from './helpers/current-schema-targets.mjs';

const ROOT=currentSchemaTarget('tiinex.root.v1');
const WS=currentSchemaTarget('tiinex.workspace.v1');
function workspaceMarkdown(id){
 const text=`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${ROOT})\n- Current\n  - Current Schema: [tiinex.workspace.v1](${WS})\n  - Created At: 2026-09-24 01:00:00\n  - Authors: Fixture\n  - Summary: ${id} isolated Workspace fixture.\n  - Status: active/local\n\n---\n\n# Work\n\n## Workspace Entrypoints\n\n### Source\n\n- Source Kind: local-directory\n- Repository: Example/${id}\n- Root Path: .\n- Repo Files Discovery: on\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`;
 const s=sealC14nV2Self(text);assert.equal(s.state,'sealed');return `${s.markdown}\n`;
}
function fixture(ids){
 const materializations=ids.map(id=>({id,entries:[finalizeFile({path:`.topics/.workspaces/${id}.workspace.md`,mediaType:'text/markdown',content:workspaceMarkdown(id)})]}));
 const m=manufactureHandoffPackageV1Direct({carrierMode:'workspace',carrierLineage:{dimension:'001'},workspaceMaterializations:materializations,workspaceTargets:ids.map(id=>({workspaceId:id,path:`.topics/.workspaces/${id}.workspace.md`})),additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});
 assert.equal(m.status,'ready',JSON.stringify(m.findings)); assert.equal(m.inspection.status,'valid');return {bundle:m.bundle};
}
const basis=fixture(['w1','w2']);
const partial=fixture(['w1']);
const fullPlusNew=fixture(['w1','w2','w3']);

test('full acceptance default rejects missing predecessor Workspace instead of assessing only candidate ids',()=>{
 const result=auditPortableRecoveryAcceptance({basis,candidate:partial});
 assert.equal(result.status,'blocked');
 assert.equal(result.selectionMode,'all-basis-and-candidate-workspaces');
 assert.deepEqual(result.workspaces.map(x=>x.workspaceId), ['w1','w2']);
 assert(result.findings.some(x=>x.context.workspaceId==='w2'));
});
test('new complete Workspace is admitted as new candidate material when no matching basis exists',()=>{
 const result=auditPortableRecoveryAcceptance({basis,candidate:fullPlusNew});
 assert.equal(result.status,'ready',JSON.stringify(result.findings));
 assert.equal(result.counts.workspaces,3);
 assert.equal(result.workspaces.find(x=>x.workspaceId==='w3').comparisonState,'candidate-addition');
 assert.equal(result.suitability.semanticAcceptanceGranted,false);
});
test('explicitly limited Workspace subset remains a valid scoped comparison, not full recovery',()=>{
 const result=auditPortableRecoveryAcceptance({basis,candidate:partial,workspaceIds:['w1']});
 assert.equal(result.status,'ready',JSON.stringify(result.findings));
 assert.equal(result.selectionMode,'explicit-workspace-set');
 assert.equal(result.counts.workspaces,1);
});
test('explicit requested missing Workspace fails even when other Workspaces exist',()=>{
 const result=auditPortableRecoveryAcceptance({basis,candidate:partial,workspaceIds:['w2']});
 assert.equal(result.status,'blocked');
 assert(result.findings.some(x=>x.code==='portable.recovery-acceptance.workspace-unresolved'));
});
