import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildPortableSchemaGuide, planPortableArtifact } from '../src/tooling/portable/schema/schema.guide.js';
import { projectPortableSchemaRegistryMaterial } from '../src/tooling/portable/schema/registry.material.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const coreRoot = path.resolve(here, '..');
const nativeRoot = process.env.TIINEX_TEST_NATIVE_ROOT || path.resolve(coreRoot, '..', 'native');
const rootSchemaPath = path.join(nativeRoot, '.topics', '.schemas', 'tiinex.root.v1.schema.md');
const handoffSchemaPath = path.join(nativeRoot, '.topics', '.schemas', 'coordination', 'handoff', 'tiinex.handoff.v1.schema.md');
const rootSchemaMarkdown = await readFile(rootSchemaPath, 'utf8');
const handoffSchemaMarkdown = await readFile(handoffSchemaPath, 'utf8');
const evidenceSchemaMarkdown = await readFile(path.join(nativeRoot, '.topics', '.schemas', 'core', 'evidence', 'tiinex.evidence.v1.schema.md'), 'utf8');
const preservationSchemaMarkdown = await readFile(path.join(nativeRoot, '.topics', '.schemas', 'core', 'preservation', 'tiinex.preservation.v1.schema.md'), 'utf8');

function handoffValues() {
  return {
    Purpose: 'Transfer bounded work.',
    From: 'Anchor',
    'From Kind': 'role',
    To: 'Sigma',
    'To Kind': 'role',
    Transfers: [{ name: 'execute', fields: { 'Transfer Kind': 'work', Description: 'Execute the bounded work.' } }],
    'Required Context': 'none',
    'Reference Context': 'none',
    'Retained Responsibilities': 'none',
    'Exclusions And Dependencies': 'none',
    'Completion Expectation': { 'Signal Kind': 'result', 'Signal Meaning': 'Return one reviewable result.', 'Return To': 'Anchor' },
    'Interpretation Limits': { 'Does Not Mean': 'Acceptance.', 'Must Not Be Used To Claim': 'Authority beyond the bounded transfer.' }
  };
}

function plan(values) {
  return planPortableArtifact({
    files: [
      { path: '.topics/.schemas/tiinex.root.v1.schema.md', content: rootSchemaMarkdown, sourceMode: 'node-local' },
      { path: '.topics/.schemas/coordination/handoff/tiinex.handoff.v1.schema.md', content: handoffSchemaMarkdown, sourceMode: 'node-local' }
    ],
    schemaId: 'tiinex.handoff.v1',
    task: 'create',
    values
  });
}

test('portable Handoff plan treats ordinary-group values as structured authoring inputs rather than duplicate top-level fields', () => {
  const result = plan(handoffValues());
  assert.equal(result.plan.readyToDraft, true, JSON.stringify(result.plan));
  assert.deepEqual(result.plan.missingInputs, []);
  assert.ok(result.guide.requiredInputs.includes('Completion Expectation'));
  assert.ok(result.guide.requiredInputs.includes('Interpretation Limits'));
  assert.equal(result.guide.requiredInputs.includes('Signal Kind'), false);
  assert.equal(result.guide.requiredInputs.includes('Signal Meaning'), false);
  assert.equal(result.guide.requiredInputs.includes('Does Not Mean'), false);
  assert.equal(result.guide.requiredInputs.includes('Must Not Be Used To Claim'), false);
});

test('portable Handoff plan reports missing required fields inside ordinary groups with their owning input', () => {
  const values = handoffValues();
  delete values['Completion Expectation']['Signal Kind'];
  delete values['Interpretation Limits']['Does Not Mean'];
  const result = plan(values);
  assert.equal(result.plan.readyToDraft, false);
  assert.deepEqual(result.plan.missingInputs, [
    'Completion Expectation.Signal Kind',
    'Interpretation Limits.Does Not Mean'
  ]);
});

test('portable Handoff plan reports missing fields inside repeatable declarations and honors literal none where qualified', () => {
  const values = handoffValues();
  delete values.Transfers[0].fields.Description;
  const result = plan(values);
  assert.equal(result.plan.readyToDraft, false);
  assert.deepEqual(result.plan.missingInputs, ['Transfers[0].Description']);

  const withLiteralNone = handoffValues();
  withLiteralNone['Required Context'] = 'none';
  withLiteralNone['Reference Context'] = 'none';
  withLiteralNone['Retained Responsibilities'] = 'none';
  withLiteralNone['Exclusions And Dependencies'] = 'none';
  const noneResult = plan(withLiteralNone);
  assert.equal(noneResult.plan.readyToDraft, true, JSON.stringify(noneResult.plan));
  assert.deepEqual(noneResult.plan.missingInputs, []);
});

function evidenceValues() {
  return {
    'Supported Claim Or Question': {
      'Supported Claim Or Question': 'README images illustrate the authoring flow.',
      'Evidence Role': 'illustrates the flow'
    },
    'Known Source': 'Local README media',
    'Provenance Limits': 'Only one Windows session',
    'Preservation Basis': 'Source files retained locally',
    'Evidence Material': [{name:'readme-capture', fields: {Material:'[01-overview.gif](../../presentation/readme/01-overview.gif)', 'Material Kind':'image', Description:'README authoring flow screenshot'}}],
    'Preservation State': 'Captured unchanged',
    'Fidelity Notes': 'Original GIF',
    'Known Losses': 'No audio',
    'Does Not Prove': 'Release readiness',
    'Not Yet Used As': 'Final acceptance',
    'Must Not Be Treated As': 'Independent host certification'
  };
}

function evidencePlan(values) {
  return planPortableArtifact({
    files: [
      { path: '.topics/.schemas/tiinex.root.v1.schema.md', content: rootSchemaMarkdown, sourceMode: 'node-local' },
      { path: '.topics/.schemas/core/preservation/tiinex.preservation.v1.schema.md', content: preservationSchemaMarkdown, sourceMode: 'node-local' },
      { path: '.topics/.schemas/core/evidence/tiinex.evidence.v1.schema.md', content: evidenceSchemaMarkdown, sourceMode: 'node-local' }
    ],
    schemaId: 'tiinex.evidence.v1',
    task: 'continue',
    values
  });
}

test('portable Evidence plan accepts one fully populated Core-qualified repeatable material section without a shadow Evidence Role', () => {
  const result = evidencePlan(evidenceValues());
  assert.equal(result.plan.readyToDraft, true, JSON.stringify(result.plan));
  assert.deepEqual(result.plan.missingInputs, []);
  assert.ok(result.guide.requiredInputs.includes('Supported Claim Or Question'));
  assert.ok(!result.guide.requiredInputs.includes('Evidence Role'), 'the group owns Evidence Role; no flat shadow input');
});

test('portable Evidence plan reports a missing nested Evidence Role exactly at its owning group', () => {
  const values = evidenceValues();
  delete values['Supported Claim Or Question']['Evidence Role'];
  const result = evidencePlan(values);
  assert.equal(result.plan.readyToDraft, false);
  assert.deepEqual(result.plan.missingInputs, ['Supported Claim Or Question.Evidence Role']);
});

test('Feedback guide and plan include exact inherited Signal sections without inventing fields', async () => {
  const files = await Promise.all(['tiinex.root.v1.schema.md','core/signal/tiinex.signal.v1.schema.md','core/feedback/tiinex.feedback.v1.schema.md'].map(async name => ({path: `.topics/.schemas/${name}`, content: await readFile(path.join(nativeRoot,'.topics/.schemas',name),'utf8'), sourceMode:'node-local'})));
  const values = {Summary:'Report bounded feedback','Feedback Target':'Tooling','Feedback Received':'Observed a failure',Disposition:'Investigate',Limits:'One exact test'};
  const result = planPortableArtifact({files,schemaId:'tiinex.feedback.v1',task:'create',values});
  for(const name of ['Observed Signal','Source','Interpretation']) {
    assert.ok(result.guide.requiredStructure.includes(name),name);
    assert.ok(result.guide.requiredInputs.includes(name),name);
    assert.ok(result.plan.missingInputs.includes(name),name);
    values[name]='Bounded observation';
  }
  assert.equal(result.plan.readyToDraft,false);
  const complete=planPortableArtifact({files,schemaId:'tiinex.feedback.v1',task:'create',values});
  assert.equal(complete.plan.readyToDraft,true,JSON.stringify(complete.plan));
});


test('schema guide exposes the active inherited Evidence requirement and its exact owning heading for read and authoring', () => {
  const files = projectPortableSchemaRegistryMaterial().files.filter(file => ['tiinex.root.v1.schema.md','tiinex.preservation.v1.schema.md','tiinex.evidence.v1.schema.md'].some(name=>file.path.endsWith(name)));
  for (const task of ['read','create','continue']) {
    const {guide} = buildPortableSchemaGuide({files,schemaId:'tiinex.evidence.v1',task});
    assert.equal(guide.validationProjection.state,'qualified-composed-runtime-contract');
    assert.ok(guide.requiredFields.includes('Not Yet Used As'));
    const group = guide.validationProjection.ordinaryFieldGroups.find(x=>x.group==='Interpretation Limits');
    assert.equal(group.target.heading,'## Interpretation Limits');
    assert.ok(group.requiredFields.includes('Not Yet Used As'));
    assert.ok(group.contributors.some(x=>x.schemaId==='tiinex.preservation.v1'&&x.requiredFields.includes('Not Yet Used As')));
    assert.ok(guide.declarationContracts.some(x=>x.group==='Evidence Material'&&x.requiredFields.includes('Material Kind')));
    assert.match(guide.cacheBasis.validationProjectionSha256,/^[0-9a-f]{64}$/);
    assert.ok(!guide.requiredInputs.includes('Envelope Schema'));
  }
  const alternate = files.map(file=>file.path.endsWith('tiinex.evidence.v1.schema.md')?{path:file.path,sourceMode:'node-local',content:file.content.replace('Evidence artifacts should keep the lineage label first.','Evidence artifacts should keep their own label first.')}:file);
  const {guide:other} = buildPortableSchemaGuide({files:alternate,schemaId:'tiinex.evidence.v1',task:'read'});
  assert.equal(other.validationProjection.state,'leaf-only-or-unavailable');
  assert.equal(other.cacheBasis.validationProjectionSha256,'');
  assert.ok(!other.requiredFields.includes('Not Yet Used As'));
});
