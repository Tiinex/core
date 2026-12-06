import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArtifactCreationContract, validateArtifactCreationResult } from '../src/schemas/creation.contracts.js';
import { renderArtifactCreationDraftMarkdown } from '../src/schemas/creation.renderer.js';
import { registeredContractResolvers } from '../src/schemas/contract.authority.js';
import { validatePortableContractInstance } from '../src/tooling/portable/schema/contract.validate.js';
import { portableRuntimeValidationContractForSchema } from '../src/tooling/portable/schema/qualifiedLocalRoot.runtime.js';
import { projectPortableEditorAssistance } from '../src/tooling/portable/editor/editor.assistance.js';
import { auditPortableRecord } from '../src/tooling/portable/audit/audit.capability.js';
import { canonicalC14nV2SelfState } from '../src/integrity/integrity.c14nV2.js';

const schemaId = 'tiinex.transition.definition.v1';
const generationCode = 'portable.contract.authority.target-schema.unresolved';
const namingCode = 'portable.contract.naming.target-schema.unresolved';
const path = '.topics/testing/001-record-observation.transition.trace.md';
const named = (name,fields) => ({name,fields});
function fixture(targets = ['tiinex.evidence.v1'], naming = 'explicit-binding') {
  const contract = buildArtifactCreationContract({schemaId});
  const values = {
    Name:'Record observations', Version:'1', 'Canonical Identifier':'fixture.record-observations.v1',
    Purpose:'Record qualified observations.', 'Semantic Boundary':'Does not execute or authorize work.',
    'Input Roles': [named('source',{Meaning:'Actual observation source.','Minimum Count':'1','Maximum Count':'1','Target Kind':'non-artifact'})],
    'Output Roles': targets.map((target,i)=>named(`result-${i}`,{Meaning:'One bounded result.','Minimum Count':'1','Maximum Count':'1','Target Kind':'artifact','Schema Constraint':target,'Generation Binding':'target-schema'})),
    'Lifecycle And Continuity Effects':{'Lifecycle Effects':targets.map((_,i)=>named(`create-${i}`,{'Target Binding':`result-${i}`,Effect:'create-new','Required Materialization Operation':'create','Logical Continuity':'new-subject'})),'Parent Effects':'none'},
    'Relation Effects':'none','Applicability Meaning':'When a source is available.',
    'Placement Intent':{'Destination Bindings':[named('directory',{Meaning:'Selected directory.',Required:'yes'})],'Output Placements':targets.map((_,i)=>named(`placement-${i}`,{'Output Binding':`result-${i}`,'Placement Intent':'new-materialization','Destination Binding':'directory','Naming Authority':naming}))},
    'Interpretation Limits':{'Does Not Prove':'An observation occurred.','Must Not Be Inferred':'Execution or authorization.'}
  };
  const markdown = renderArtifactCreationDraftMarkdown(contract,{values,createdAt:'2026-12-06T00:00:00Z'});
  return {contract,markdown};
}
const editor = markdown => projectPortableEditorAssistance({records:[{path,markdown}],focusPath:path}).documents[0];
const audit = markdown => auditPortableRecord({path,markdown,schemaId},{requireExactSchemaAuthority:true});
const lines = markdown => markdown.split(/\r?\n/);

test('registry-aware audit and exact authoring resolve Evidence and Feedback generation and naming authority',()=>{
  const {contract,markdown}=fixture(['tiinex.evidence.v1','tiinex.feedback.v1'],'target-schema');
  assert.equal(canonicalC14nV2SelfState(markdown).state,'verified');
  const findings=audit(markdown).findings;
  assert.ok(!findings.some(f=>f.code===generationCode||f.code===namingCode||f.code==='portable.contract.classification.schema.unresolved'),JSON.stringify(findings));
  const result=validateArtifactCreationResult({schemaId,markdown,status:'local',sourceMode:'local-create'},{},{contract});
  assert.equal(result.ok,true,JSON.stringify(result.findings));
});
test('known Relation without creation authority and unknown schema remain unresolved; naming is independent',()=>{
  const resolver=registeredContractResolvers();
  assert.deepEqual(resolver.resolveSchemaAuthority('tiinex.relation.v1'),{targetKind:'artifact',generation:false,fileNaming:true});
  assert.equal(resolver.resolveSchemaAuthority('tiinex.missing-example.v1'),null);
  const {markdown}=fixture(['tiinex.evidence.v1','tiinex.relation.v1','tiinex.missing-example.v1'],'target-schema');
  const a=audit(markdown).findings;
  const unresolved=a.filter(f=>f.code===generationCode);
  assert.deepEqual(unresolved.map(f=>f.params.entry),['result-1','result-2']);
  assert.equal(a.filter(f=>f.code===namingCode).length,1);
  assert.equal(a.filter(f=>f.code===namingCode)[0].params.entry,'placement-2');
  const result=editor(markdown);
  const ds=result.diagnostics.filter(f=>f.code===generationCode);
  const all=lines(markdown).flatMap((line,i)=>line.includes('Generation Binding: target-schema')?[i+1]:[]);
  assert.deepEqual(ds.map(f=>f.line),all.slice(1));
  for(const finding of ds){assert.equal(finding.locationState,'deterministic');assert.match(lines(markdown)[finding.line-1],/Generation Binding: target-schema/);}
  assert.ok(!ds.some(f=>lines(markdown)[f.line-1].includes('Current Schema')));
});
test('pure contract validation does not infer a registry from an identifier',()=>{
  const {markdown}=fixture();
  const compiledContract=portableRuntimeValidationContractForSchema(schemaId).compiledContract;
  const unresolved=validatePortableContractInstance({markdown,compiledContract});
  assert.ok(unresolved.findings.some(f=>f.code===generationCode));
  const resolved=validatePortableContractInstance({markdown,compiledContract,resolvers:registeredContractResolvers()});
  assert.ok(!resolved.findings.some(f=>f.code===generationCode));
});
test('ambiguous duplicate declaration fields do not anchor to an unrelated Current Schema',()=>{
  const {markdown}=fixture(['tiinex.relation.v1']);
  const duplicate=markdown.replace('  - Generation Binding: target-schema','  - Generation Binding: target-schema\n  - Generation Binding: target-schema');
  const result=editor(duplicate);
  const d=result.diagnostics.find(f=>f.code===generationCode);
  assert.ok(d);assert.equal(d.locationState,'unresolved');assert.equal(d.line,null);
  assert.ok(result.diagnostics.some(f=>f.code==='portable.contract.declaration.field.duplicate'));
});
