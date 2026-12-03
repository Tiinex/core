import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildArtifactCreationContract } from '../src/schemas/creation.contracts.js';
import { renderArtifactCreationDraftMarkdown } from '../src/schemas/creation.renderer.js';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { validateArtifact } from '../src/validation/validateArtifact.js';
import { runCommonAuthorCli } from '../src/tooling/portable/adapters/cli/cli.common-author.js';
import { parseRoleMaterial } from '../src/tooling/portable/handoff/coldStartQualification.materials.js';
import { projectHolderBindingAuthorization } from '../src/tooling/portable/grounding/grounding.holderBindingAuthorization.js';
const NATIVE_ROOT = path.resolve(process.env.TIINEX_TEST_NATIVE_ROOT || fileURLToPath(new URL('../../native', import.meta.url)));
import { businessFixtureRoot } from './helpers/business-fixtures.mjs';
import { inspectPortableHistoricalSchemaSource } from '../src/tooling/portable/schema/schema.historicalSource.inspect.js';
import { PORTABLE_HOST_ACTION_RECEIPT_SCHEMA_ID } from '../src/tooling/portable/host/tool.bindings.js';
import { currentSchemaMarkdown, currentSchemaSourcePath } from './helpers/current-schema-targets.mjs';
const BUSINESS_ROOT = businessFixtureRoot;
const binding = JSON.parse(await readFile(path.join(NATIVE_ROOT, '.topics', '.schemas', 'party', 'role', 'tiinex.party.role.v1.schema.json'), 'utf8'));
const runtimeProjection = JSON.parse(await readFile(path.join(NATIVE_ROOT, '.topics', '.schemas', 'party', 'role', 'tiinex.party.role.v1.schema.runtime.json'), 'utf8'));

const ROLE_SCHEMA_SHA = '2887aef16cf827b78fe38c1a2ba97cb5820d79049729d2cf8696ecf1de828871';
const EXACT_PRE_MIGRATION_AXIOM_SHA = 'f17e74db07c6a2d1288119c330a20b3b19cd0eb01f6a2c9f207d21102d9488d5';
const EXACT_PRE_MIGRATION_AXIOM_PARENT = new URL('./fixtures/roles/001-2-axiom-role.pre-migration.trace.md', import.meta.url);
const EXACT_PRE_MIGRATION_AXIOM_REFERENCE = 'https://github.com/Tiinex/business/blob/0123456789abcdef0123456789abcdef01234567/.topics/roles/001-2-axiom-role.trace.md';
// Synthetic immutable locator for the byte-equivalent historical-schema test only.
const HISTORICAL_SCHEMA_COMMIT = '0123456789abcdef0123456789abcdef01234567';
const HISTORICAL_SCHEMA_PATH = currentSchemaSourcePath('tiinex.party.role.v1');
const HISTORICAL_SCHEMA_TARGET = `https://github.com/Tiinex/docs/blob/${HISTORICAL_SCHEMA_COMMIT}/${HISTORICAL_SCHEMA_PATH}`;
const CURRENT_ROLE_SCHEMA_TARGET = binding.permalink;
const VALUES = Object.freeze({
  'Role Label': 'Historical Loom',
  'Role Kind': 'bounded role',
  'In Scope': 'bounded work',
  'Out Of Scope': 'everything else',
  'May Do': 'act within bounded work',
  'Does Not Authorize': 'semantic expansion',
  'Holder State': 'assignable only through bounded evidence',
  'Assignment Modes': 'explicit-session, explicit-role-invocation, handoff',
  'Does Not Prove': 'durable identity',
  'Must Not Be Treated As': 'participant proof'
});

function roleBody(assignmentModes = VALUES['Assignment Modes'], includeAssignmentModes = true) {
  return `# Loom Role\n\n## Role Identity\n\n- Role Label: ${VALUES['Role Label']}\n- Role Kind: ${VALUES['Role Kind']}\n\n## Role Boundary\n\n- In Scope: ${VALUES['In Scope']}\n- Out Of Scope: ${VALUES['Out Of Scope']}\n\n## Authority And Responsibility Boundary\n\n- May Do: ${VALUES['May Do']}\n- Does Not Authorize: ${VALUES['Does Not Authorize']}\n\n## Holder Relationship\n\n- Holder State: ${VALUES['Holder State']}${includeAssignmentModes ? `\n- Assignment Modes: ${assignmentModes}` : ''}\n\n## Interpretation Limits\n\n- Does Not Prove: ${VALUES['Does Not Prove']}\n- Must Not Be Treated As: ${VALUES['Must Not Be Treated As']}`;
}

function historicalParentMarkdown(target = HISTORICAL_SCHEMA_TARGET) {
  const contract = buildArtifactCreationContract({ schemaId: 'tiinex.party.role.v1', transitionType: 'create-artifact' });
  assert.equal(contract.status, 'ready');
  const current = renderArtifactCreationDraftMarkdown(contract, { values: VALUES, title: 'Historical Loom', summary: 'Historical Loom', createdAt: '2026-09-01T10:00:00Z' });
  const changed = current.replace(/^  - Current Schema: .*$/m, `  - Current Schema: [tiinex.party.role.v1](${target})`);
  const resealed = sealC14nV2Self(changed);
  assert.equal(resealed.state, 'sealed');
  return `${resealed.markdown}\n`;
}

function axiomCurrentRoleBody() {
  return `# Axiom Role

## Role Identity

- Role Label: Axiom
- Role Kind: Tiinex schema recovery, design, and semantic reconciliation role

## Role Boundary

- In Scope: bounded current migration continuation
- Out Of Scope: unrelated authority

## Authority And Responsibility Boundary

- May Do: bounded schema work under supplied controlling artifacts
- Does Not Authorize: unrelated implementation or organizational authority

## Holder Relationship

- Holder State: assignable per explicit session or Handoff; no permanent holder asserted
- Assignment Modes: explicit-session, handoff

## Interpretation Limits

- Does Not Prove: durable holder identity
- Must Not Be Treated As: universal authority or participant proof`;
}

test('bundled Role schema material is the Axiom-amended Assignment Modes revision', async () => {
  assert.equal(binding.checksum.value, ROLE_SCHEMA_SHA);
  assert.equal(runtimeProjection.sourceChecksum, ROLE_SCHEMA_SHA);
  assert.equal(runtimeProjection.bindingChecksum, ROLE_SCHEMA_SHA);
  assert.equal(runtimeProjection.sourceBytes, 13216);
  assert.ok(runtimeProjection.creation.requiredInputs.includes('Assignment Modes'));
  const holder = runtimeProjection.validationContract.validation.ordinaryGroups.find((group) => group.group === 'Holder Relationship');
  assert.deepEqual(holder.requiredFields, ['Holder State', 'Assignment Modes']);
  const snapshot = await readFile(path.join(NATIVE_ROOT, '.topics', '.schemas', 'party', 'role', 'tiinex.party.role.v1.schema.md'), 'utf8');
  assert.match(snapshot, /- Assignment Modes$/m);
});

test('Role Assignment Modes validator accepts only exact canonical serialization', () => {
  const contract = buildArtifactCreationContract({ schemaId: 'tiinex.party.role.v1', transitionType: 'create-artifact' });
  const render = (modes) => renderArtifactCreationDraftMarkdown(contract, { values: { ...VALUES, 'Assignment Modes': modes }, title: 'Loom Role', summary: 'Loom Role', createdAt: '2026-09-15T20:00:00Z' });
  const good = validateArtifact({ markdown: render('explicit-session, explicit-role-invocation, handoff') });
  assert.equal(good.findings.some((finding) => finding.severity === 'error'), false);
  for (const invalid of ['explicit-role-invocation, explicit-session', 'explicit-session,explicit-role-invocation', '`explicit-session`', 'explicit-session, explicit-session', 'explicit-ish-session']) {
    const result = validateArtifact({ markdown: render(invalid) });
    assert.ok(result.findings.some((finding) => finding.code === 'party.role.assignmentModes.invalid' && finding.severity === 'error'), invalid);
  }
});



test('current Business Sigma Role authority is consumed from canonical schema qualification, not raw Assignment Modes parsing', async () => {
  const currentPath = path.join(BUSINESS_ROOT, '.topics', 'roles', '001-4-sigma-role.trace.md');
  const currentMarkdown = await readFile(currentPath, 'utf8');
  // Deliberately invalid synthetic legacy-style serialization; not a historical Business source.
  const legacyMarkdown = currentMarkdown.replace('- Assignment Modes: handoff, explicit-participation', '- Assignment Modes: handoff,explicit-participation');
  assert.notEqual(legacyMarkdown, currentMarkdown);
  const legacySeal = sealC14nV2Self(legacyMarkdown);
  assert.equal(legacySeal.state, 'sealed');
  const legacy = parseRoleMaterial({ path: 'synthetic-legacy-sigma-role.trace.md', markdown: legacySeal.markdown });
  const current = parseRoleMaterial({ path: currentPath, markdown: currentMarkdown });
  assert.equal(legacy?.canonicalQualification?.state, 'unresolved');
  assert.ok((legacy?.canonicalQualification?.findings || []).some((finding) => finding.code === 'party.role.assignmentModes.invalid'));
  assert.equal(current?.canonicalQualification?.state, 'qualified');
  assert.deepEqual(current.canonicalQualification.assignmentModes, ['handoff', 'explicit-participation']);

  const role = {
    state: 'qualified',
    endpoint: { label: current.label, kind: 'role' },
    material: { state: 'qualified', artifact: { path: current.path, sha256: current.sha256, schemaId: current.schemaId, roleLabel: current.label, roleKind: current.roleKind } },
    canonicalQualificationLoaded: current.canonicalQualification,
    holderRelationshipLoaded: current.holderRelationship
  };
  const handoff = projectHolderBindingAuthorization(role, { assertionMode: 'handoff' });
  const participation = projectHolderBindingAuthorization(role, { assertionMode: 'explicit-participation' });
  assert.equal(handoff.state, 'qualified');
  assert.equal(participation.state, 'qualified');
  assert.deepEqual(handoff.authorizedModes, ['handoff', 'explicit-participation']);
  assert.equal(handoff.modeAuthority.provenance.basis, 'canonical-role-schema-qualified-assignment-modes');
});

test('Role section parsing treats end-of-input structurally and does not truncate on the letter z inside Holder Relationship prose', () => {
  const contract = buildArtifactCreationContract({ schemaId: 'tiinex.party.role.v1', transitionType: 'create-artifact' });
  const markdown = renderArtifactCreationDraftMarkdown(contract, { values: { ...VALUES, 'Holder State': 'frozen locally; assignable only through bounded evidence' }, title: 'Loom Role', summary: 'Loom Role', createdAt: '2026-09-15T20:00:00Z' });
  const result = validateArtifact({ markdown });
  assert.equal(result.findings.some((finding) => finding.code === 'party.role.assignmentModes.missing'), false, JSON.stringify(result.findings, null, 2));
  assert.equal(result.findings.some((finding) => finding.severity === 'error'), false, JSON.stringify(result.findings, null, 2));
});

test('common author preserves exact historical Role Parent schema locator while validating continuation against current Role schema', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'tiinex-role-cutover-'));
  try {
    const parentPath = path.join(dir, '.topics', 'roles', '001-historical-role.trace.md');
    const bodyPath = path.join(dir, 'body.md');
    await import('node:fs/promises').then(({ mkdir }) => mkdir(path.dirname(parentPath), { recursive: true }));
    const parentMarkdown = historicalParentMarkdown();
    await writeFile(parentPath, parentMarkdown, 'utf8');
    await writeFile(bodyPath, roleBody(), 'utf8');
    const flags = { workspace: dir, schema: 'tiinex.party.role.v1', path: '.topics/roles/001-1-current-role.trace.md', body: bodyPath, parent: '.topics/roles/001-historical-role.trace.md', 'created-at': '2026-09-15T20:30:00Z', authors: 'Loom' };
    await assert.rejects(runCommonAuthorCli({ flags }, {}), /schema-revision-unqualified/);
    const tool = { id: 'github-test-fixture', name: 'GitHub fetch fixture', description: 'Synthetic read in regression only' };
    const inspected = inspectPortableHistoricalSchemaSource({ markdown: parentMarkdown, availableTools: [tool] });
    assert.equal(inspected.status, 'unresolved');
    const step = inspected.hostAction.steps[0];
    const proof = { availableTools: [tool], hostPlan: inspected.hostAction, hostReceipt: {
      schema: PORTABLE_HOST_ACTION_RECEIPT_SCHEMA_ID, actionId: inspected.hostAction.actionId, action: inspected.hostAction.action,
      steps: [{ stepId: step.stepId, toolId: tool.id, status: 'completed', normalized: { files: [{ path: HISTORICAL_SCHEMA_PATH, content: currentSchemaMarkdown('tiinex.party.role.v1'), source: { repository: 'Tiinex/docs', ref: HISTORICAL_SCHEMA_COMMIT, commit: HISTORICAL_SCHEMA_COMMIT, path: HISTORICAL_SCHEMA_PATH } }] } }]
    } };
    const proofFile = path.join(dir, 'proof.json');
    await writeFile(proofFile, JSON.stringify(proof));
    const result = await runCommonAuthorCli({ flags: { ...flags, 'historical-parent-proof': proofFile } }, {});
    assert.equal(result.status, 'qualified', JSON.stringify(result.actionableFindings || result.findingSummary));
    const candidate = await readFile(path.join(dir, '.topics', 'roles', '001-1-current-role.trace.md'), 'utf8');
    assert.match(candidate, new RegExp(`Parent Schema: \\[tiinex\\.party\\.role\\.v1\\]\\(${HISTORICAL_SCHEMA_TARGET.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`));
    assert.ok(candidate.includes(`Current Schema: [tiinex.party.role.v1](${CURRENT_ROLE_SCHEMA_TARGET})`));
    assert.match(candidate, /- Assignment Modes: explicit-session, explicit-role-invocation, handoff/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('common author blocks an unproved exact pre-migration Axiom Role schema revision without rewriting historical bytes', async () => {
  const parentMarkdown = await readFile(EXACT_PRE_MIGRATION_AXIOM_PARENT, 'utf8');
  assert.equal(Buffer.byteLength(parentMarkdown, 'utf8'), 4803);
  assert.equal(createHash('sha256').update(parentMarkdown, 'utf8').digest('hex'), EXACT_PRE_MIGRATION_AXIOM_SHA);
  assert.doesNotMatch(parentMarkdown, /- Assignment Modes:/);

  const dir = await mkdtemp(path.join(tmpdir(), 'tiinex-role-real-pre-migration-'));
  try {
    const bodyPath = path.join(dir, 'body.md');
    await writeFile(bodyPath, axiomCurrentRoleBody(), 'utf8');
    await assert.rejects(runCommonAuthorCli({ flags: {
      workspace: dir,
      schema: 'tiinex.party.role.v1',
      path: '.topics/roles/001-2-1-axiom-role.trace.md',
      body: bodyPath,
      parent: 'business::.topics/roles/001-2-axiom-role.trace.md',
      'parent-source': fileURLToPath(EXACT_PRE_MIGRATION_AXIOM_PARENT),
      'parent-reference': EXACT_PRE_MIGRATION_AXIOM_REFERENCE,
      'created-at': '2026-09-15T21:00:00Z',
      authors: 'Loom'
    } }, {}), /schema-revision-unqualified/);
    await assert.rejects(readFile(path.join(dir, '.topics', 'roles', '001-2-1-axiom-role.trace.md'), 'utf8'), { code: 'ENOENT' });
    assert.equal(await readFile(EXACT_PRE_MIGRATION_AXIOM_PARENT, 'utf8'), parentMarkdown);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('common author still fails closed when exact historical Parent bytes are tampered', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'tiinex-role-real-parent-tamper-'));
  try {
    const exactParent = await readFile(EXACT_PRE_MIGRATION_AXIOM_PARENT, 'utf8');
    const parentSource = path.join(dir, 'tampered-parent.md');
    const bodyPath = path.join(dir, 'body.md');
    await writeFile(parentSource, exactParent.replace('# Axiom Role', '# Axiom Role Tampered'), 'utf8');
    await writeFile(bodyPath, axiomCurrentRoleBody(), 'utf8');
    await assert.rejects(
      runCommonAuthorCli({ flags: {
        workspace: dir,
        schema: 'tiinex.party.role.v1',
        path: '.topics/roles/001-2-1-axiom-role.trace.md',
        body: bodyPath,
        parent: 'business::.topics/roles/001-2-axiom-role.trace.md',
        'parent-source': parentSource,
        'parent-reference': EXACT_PRE_MIGRATION_AXIOM_REFERENCE,
        'created-at': '2026-09-15T21:00:00Z',
        authors: 'Loom'
      } }, {}),
      /portable\.cli\.author\.parent\.integrity\./
    );
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('common Role authoring fails closed for missing or invalid Assignment Modes', async () => {
  for (const [name, body] of [['missing', roleBody('', false)], ['invalid', roleBody('explicit-session-ish')]]) {
    const dir = await mkdtemp(path.join(tmpdir(), `tiinex-role-${name}-`));
    try {
      const parentPath = path.join(dir, '.topics', 'roles', '001-historical-role.trace.md');
      const bodyPath = path.join(dir, 'body.md');
      await import('node:fs/promises').then(({ mkdir }) => mkdir(path.dirname(parentPath), { recursive: true }));
      await writeFile(parentPath, historicalParentMarkdown(CURRENT_ROLE_SCHEMA_TARGET), 'utf8');
      await writeFile(bodyPath, body, 'utf8');
      const result = await runCommonAuthorCli({ flags: { workspace: dir, schema: 'tiinex.party.role.v1', path: '.topics/roles/001-1-current-role.trace.md', body: bodyPath, parent: '.topics/roles/001-historical-role.trace.md', 'created-at': '2026-09-15T20:30:00Z', authors: 'Loom' } }, {});
      assert.equal(result.status, 'blocked');
      assert.ok((result.stage?.findings || []).some((finding) => /Assignment Modes|assignmentModes/.test(`${finding.code} ${finding.message}`)), JSON.stringify(result.stage?.findings || []));
    } finally { await rm(dir, { recursive: true, force: true }); }
  }
});
