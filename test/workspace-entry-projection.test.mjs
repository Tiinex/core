import assert from 'node:assert/strict';
import test from 'node:test';
import { projectWorkspaceCarrierEntry } from '../src/tooling/portable/handoff/workspaceEntryProjection.js';
import { renderHandoffPackageV1Start } from '../src/tooling/portable/handoff/handoffPackageV1.render.js';
import { nativeEntryByName, nativeEntryContentSource } from './helpers/native-entry-fixtures.mjs';
import { currentSchemaTarget } from './helpers/current-schema-targets.mjs';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { C14N_V2_VALIDATOR_TARGET } from '../src/integrity/integrity.methodReference.js';

const ROOT_SCHEMA_TARGET = currentSchemaTarget('tiinex.root.v1');
const ROLE_SCHEMA_TARGET = currentSchemaTarget('tiinex.party.role.v1');

function roleFixture(label, modes = 'explicit-session', status = 'active/local') {
  const sealed = sealC14nV2Self(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${ROOT_SCHEMA_TARGET})\n- Current\n  - Current Schema: [tiinex.party.role.v1](${ROLE_SCHEMA_TARGET})\n  - Created At: 2026-10-01 00:00:00\n  - Authors: Fixture\n  - Summary: ${label} role.\n  - Status: ${status}\n\n---\n\n# ${label} Role\n\n## Role Identity\n\n- Role Label: ${label}\n- Role Kind: fixture\n\n## Role Boundary\n\n- In Scope: fixture work\n- Out Of Scope: everything else\n\n## Authority And Responsibility Boundary\n\n- May Do: fixture work\n- Does Not Authorize: external mutation\n\n## Holder Relationship\n\n- Holder State: assignable per explicit session\n- Assignment Modes: ${modes}\n\n## Interpretation Limits\n\n- Does Not Prove: durable holder identity\n- Must Not Be Treated As: broader authority\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
  assert.equal(sealed.state, 'sealed');
  return `${sealed.markdown}\n`;
}

function targetEntryFixture({ label = 'Example Web', canonicalIdentifier = 'example.entry.target.web.v1' } = {}) {
  const source = nativeEntryByName('start');
  assert.ok(source);
  let markdown = source
    .replace(/  - Current Schema: \[tiinex\.entry\.session\.v1\]\([^\n]+\)\n/, '  - Current Schema: [tiinex.entry.target.v1](tiinex.entry.target.v1.schema.md)\n')
    .replace('# Start\n', `# ${label}\n`)
    .replace('- Name: Start\n', `- Name: ${label}\n`)
    .replace('- Canonical Identifier: tiinex.core.entry.start.v1\n', `- Canonical Identifier: ${canonicalIdentifier}\n`)
    .replace('- Entry Family: tiinex.guided-entry.native.v1\n', '- Entry Family: example.target-entry.v1\n')
    .replace('- Human Label: Start\n', `- Human Label: ${label}\n`)
    .replace('- Purpose: Establish an initial qualified working orientation from the available carried material before substantive work begins.\n', '- Purpose: Augment a purpose Entry with one example web execution environment.\n')
    .replace('\n## Interpretation Limits\n', `\n## Target Identity\n\n- Target Handle: example-web\n- Target Kind: interactive-web-host\n- Canonical Target Identifier: example.web\n- Provider: Example\n- Host: Example Web\n- Human Label: ${label}\n\n## Target Capabilities\n\n- Provides: file upload, conversation branching\n- Limitations: finite context\n\n## Target Compatibility\n\n- Compatible Entry Families: tiinex.guided-entry.native.v1\n- Compatibility Notes: Compatible with the first-party purpose Entry family.\n\n## Target Material\n\n- Example host process\n  - Reference: https://example.invalid/process\n  - Purpose: Supply host-specific continuity guidance.\n\n## Interpretation Limits\n`)
    .replace(/  - Value:[^\n]*/, '  - Value: ');
  const sealed = sealC14nV2Self(markdown);
  assert.equal(sealed.state, 'sealed');
  return `${sealed.markdown}\n`;
}

function sessionEntryFixture() {
  const source = nativeEntryByName('start');
  assert.ok(source);
  let markdown = source
    .replace('- Name: Start\n', '- Name: Grounded Session\n')
    .replace('- Canonical Identifier: tiinex.core.entry.start.v1\n', '- Canonical Identifier: example.grounded.session.v1\n')
    .replace('- Human Label: Start\n', '- Human Label: Grounded Session\n')
    .replace('\n## Interpretation Limits\n', `\n## Grounding Material\n\n- Ownership boundary\n  - Reference: https://example.invalid/ownership\n  - Purpose: Establish the ownership boundary that should shape session interpretation.\n\n## Interpretation Limits\n`)
    .replace(/  - Value:[^\n]*/, '  - Value: ');
  const sealed = sealC14nV2Self(markdown);
  assert.equal(sealed.state, 'sealed');
  return `${sealed.markdown}\n`;
}
const reusableEntrySources = Object.freeze([nativeEntryContentSource()]);


test('bootstrap-only carrier exposes reusable Entries and renders qualified Start intent without inventing Workspace authority', () => {
  const inspection = { status: 'valid', carrierProjection: {
    status: 'ready', mode: 'bootstrap', routes: [], workspaces: [],
    startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md'
  }, findings: [] };
  const catalog = projectWorkspaceCarrierEntry({ inspection, contentSources: reusableEntrySources });
  assert.equal(catalog.status, 'ready');
  assert.equal(catalog.state, 'catalog');
  assert.equal(catalog.carrierKind, 'bootstrap-only');
  assert.ok(catalog.modes.some(mode => mode.label === 'Start'));
  const rendered = projectWorkspaceCarrierEntry({ inspection, mode: 'START', contentSources: reusableEntrySources });
  assert.equal(rendered.status, 'ready', rendered.reasonCode);
  assert.equal(rendered.carrierKind, 'bootstrap-only');
  assert.match(rendered.transportText, /Cold start: read Start directly/);
  assert.doesNotMatch(rendered.transportText, /This is a bootstrap-only carrier|Runtime reuse check|composition\.sha256/);
  assert.match(rendered.transportText, /Entry intent: Start/);
  assert.match(rendered.transportText, /Qualified Entry: tiinex\.core\.entry\.start\.v1/);
  assert.doesNotMatch(rendered.transportText, /Pointerless Workspace carrier:/);
  assert.equal(rendered.routeId, '');
  assert.equal(rendered.continueFrom, '');
  assert.equal(rendered.primaryRole, null);
  assert.deepEqual(rendered.participants, []);
  assert.match(rendered.boundary, /No Handoff, recipient, Role, holder, work, mutation/);
  assert.equal(projectWorkspaceCarrierEntry({ inspection, mode: 'START', route: 'route:fictional', contentSources: reusableEntrySources }).reasonCode, 'bootstrap-entry-route-unavailable');
  assert.equal(projectWorkspaceCarrierEntry({ inspection, mode: 'START', independentEntry: true, contentSources: reusableEntrySources }).reasonCode, 'independent-entry-route-conflict');
});

test('bootstrap-only cannot claim purpose grounding from absent reusable content sources', () => {
  const inspection = { status: 'valid', carrierProjection: { status: 'ready', mode: 'bootstrap', routes: [], workspaces: [] }, findings: [] };
  const rendered = projectWorkspaceCarrierEntry({ inspection, mode: 'START', contentSources: [] });
  assert.equal(rendered.status, 'blocked');
  assert.equal(rendered.reasonCode, 'entry-mode-invalid');
});

// These assertions exercise the pure text/intent projection boundary without
// weakening package inspection; integration coverage supplies a qualified
// pointerless carrier to the public operation.
test('Guided Entry mode catalog uses reusable content sources and remains transport-only', () => {
  const result = projectWorkspaceCarrierEntry({ inspection: { status: 'valid', carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' }, findings: [] }, contentSources: reusableEntrySources });
  assert.equal(result.state, 'catalog');
  assert.deepEqual(result.modes.map((mode) => mode.label), ['Explore', 'Resume', 'Start', 'Custom']);
  assert.deepEqual(result.modes.map((mode) => mode.sourceKind), ['content-source', 'content-source', 'content-source', 'runtime']);
  assert.match(result.boundary, /does not alter the carrier/i);
});

test('Guided Entry catalog separates WHAT purpose Entries from WHERE Target Entries and composes a selected target', () => {
  const targetPath = '.topics/.entries/where/example-web/001-example-web-target-entry.trace.md';
  const inspection = {
    status: 'valid',
    carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' },
    workspaces: [{ workspaceId: 'interop-example', archive: { state: 'qualified', entries: [
      { path: targetPath, data: new TextEncoder().encode(targetEntryFixture()) }
    ] } }],
    findings: []
  };
  const catalog = projectWorkspaceCarrierEntry({ inspection, contentSources: reusableEntrySources });
  assert.equal(catalog.state, 'catalog');
  assert.deepEqual(catalog.modes.map((mode) => mode.label), ['Explore', 'Resume', 'Start', 'Custom']);
  assert.deepEqual(catalog.targets.map((target) => target.label), ['Generic / no target', 'Example Web']);
  assert.equal(catalog.targetEntries.length, 1);
  assert.equal(catalog.targetEntries[0].entryKind, 'target');
  assert.ok(!catalog.modes.some((mode) => mode.label === 'Example Web'));

  const rendered = projectWorkspaceCarrierEntry({
    inspection,
    contentSources: reusableEntrySources,
    mode: 'EXPLORE',
    target: 'Example Web'
  });
  assert.equal(rendered.status, 'ready');
  assert.equal(rendered.targetOption.label, 'Example Web');
  assert.deepEqual(rendered.targetOptions.map((target) => target.label), ['Generic / no target', 'Example Web']);
  assert.match(rendered.transportText, /Entry intent: Explore/);
  assert.match(rendered.transportText, /Target intent: Example Web/);
  assert.match(rendered.transportText, /Qualified Target Entry: example\.entry\.target\.web\.v1/);
  assert.match(rendered.transportText, /Target material: carried in this package at/);
  assert.doesNotMatch(rendered.transportText, /Provides: file upload; conversation branching/);
  assert.equal(rendered.targetDefinition.target.canonicalIdentifier, 'example.web');
  assert.deepEqual(rendered.targetDefinition.target.provides, ['file upload', 'conversation branching']);
});

test('Core renders Session Entry grounding obligations without VS Code semantics', () => {
  const markdown = sessionEntryFixture();
  const inspection = {
    status: 'valid',
    carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' },
    workspaces: [{ workspaceId: 'business', archive: { state: 'qualified', entries: [
      { path: '.topics/entries/grounded-session.trace.md', data: new TextEncoder().encode(markdown) }
    ] } }],
    findings: []
  };
  const catalog = projectWorkspaceCarrierEntry({ inspection });
  const carried = catalog.modes.find((mode) => mode.canonicalIdentifier === 'example.grounded.session.v1');
  assert.ok(carried);
  assert.equal(carried.schemaId, 'tiinex.entry.session.v1');
  const rendered = projectWorkspaceCarrierEntry({ inspection, entryId: carried.id });
  assert.equal(rendered.status, 'ready');
  assert.match(rendered.transportText, /Qualified Entry: example\.grounded\.session\.v1/);
  assert.match(rendered.transportText, /Guided Entry selections \(interpret using Start:/);
  assert.doesNotMatch(rendered.transportText, /Grounding material \(required before this Entry is fully grounded\)/);
  assert.equal(rendered.entryDefinition.schemaId, 'tiinex.entry.session.v1');
  assert.equal(rendered.entryDefinition.groundingMaterial.length, 1);
  assert.equal(rendered.entryDefinition.groundingMaterial[0].reference, 'https://example.invalid/ownership');
  assert.match(rendered.entryDefinition.groundingMaterial[0].purpose, /Establish the ownership boundary/);
});



test('EXPLORE requires current cross-Workspace grounding before participant-facing directions', () => {
  const result = projectWorkspaceCarrierEntry({
    inspection: { status: 'valid', carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' }, findings: [] },
    mode: 'EXPLORE',
    contentSources: reusableEntrySources
  });
  assert.equal(result.status, 'ready');
  assert.match(result.transportText, /Entry intent: Explore/);
  assert.match(result.transportText, /Qualified Entry: tiinex\.core\.entry\.explore\.v1/);
  assert.match(result.transportText, /Guided Entry selections \(interpret using Start:/);
  assert.doesNotMatch(result.transportText, /do not stop at the Workspace containing the Role or at the first plausible active or ready artifact/);
  assert.match(result.entryDefinition.summary, /most current truthful multi-Workspace grounding reasonably available/);
  assert.match(result.entryDefinition.preparation['Discovery Breadth'], /do not stop at the Workspace containing the Role or at the first plausible active or ready artifact/);
  assert.match(result.entryDefinition.preparation['Reconciliation Policy'], /reconcile lineage, supersession, returns, dependencies, implementation state, and ownership boundaries/);
  assert.match(result.entryDefinition.preparation['Currentness Policy'], /duplicated responsibility, ownership drift, scope creep, and missing continuity/);
  assert.match(result.entryDefinition.method.Method, /present the useful current picture, material seams or contradictions, and plausible directions/);
  assert.match(result.entryDefinition.presentation['Preference Sources'], /presentation or communication preferences from participating Role material/);
  assert.match(result.entryDefinition.presentation['Presentation Guidance'], /concise, scan-friendly, current-first presentation/);
  assert.ok(result.transportText.length < 1400, `expected reference-first transport, got ${result.transportText.length} chars`);
  assert.doesNotMatch(result.transportText, /TL;DR/i);
});

test('Guided Entry renders canonical cold-start shell plus RESUME intent and session context', () => {
  const anchorPath = '.topics/roles/anchor.trace.md';
  const sigmaPath = '.topics/roles/sigma.trace.md';
  const result = projectWorkspaceCarrierEntry({
    inspection: {
      status: 'valid',
      carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' },
      workspaces: [{ workspaceId: 'business', archive: { state: 'qualified', entries: [
        { path: anchorPath, data: new TextEncoder().encode(roleFixture('Anchor')) },
        { path: sigmaPath, data: new TextEncoder().encode(roleFixture('Sigma')) }
      ] } }],
      findings: []
    },
    mode: 'RESUME',
    contentSources: reusableEntrySources,
    primaryRole: { label: 'Anchor', reference: 'https://github.com/Tiinex/business/blob/' + 'a'.repeat(40) + '/' + anchorPath, workspaceId: 'business', path: anchorPath },
    participants: [{ label: 'Sigma', reference: 'https://github.com/Tiinex/business/blob/' + 'b'.repeat(40) + '/' + sigmaPath, workspaceId: 'business', path: sigmaPath }]
  });
  assert.equal(result.state, 'rendered');
  assert.match(result.transportText, /Cold start: read Start directly; do not enumerate or broadly extract this package/);
  assert.doesNotMatch(result.transportText, /First-response verification gate:|If tooling is unavailable or verification fails/);
  assert.match(result.transportText, /Guided Entry selections \(interpret using Start: Guided Entry Selection Interpretation\)/);
  assert.match(result.transportText, /Cold start: read Start directly/);
  assert.doesNotMatch(result.transportText, /Pointerless Workspace carrier:|Runtime reuse check/);
  assert.match(result.transportText, /Entry intent: Resume/);
  assert.match(result.transportText, /Session Role: Anchor/);
  assert.match(result.transportText, /Primary Session Role: Anchor — carried in this package at `business::\.topics\/roles\/anchor\.trace\.md`/);
  assert.match(result.transportText, /Participant 1 \(context\): Sigma — carried in this package at `business::\.topics\/roles\/sigma\.trace\.md`/);
  assert.doesNotMatch(result.transportText, /operator selected this Primary Session Role|operate as the selected Role|permanent holder identity/);
  assert.ok(result.transportText.length < 1100, `compact transport too long: ${result.transportText.length}`);
  assert.doesNotMatch(result.transportText, /TL;DR/i);
  assert.doesNotMatch(result.transportText, /No Handoff route, recipient, or work transfer is declared or implied/);
});

test('Guided Entry rejects duplicate Primary Role participant and missing CUSTOM instruction', () => {
  const inspection = { status: 'valid', carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' }, findings: [] };
  assert.equal(projectWorkspaceCarrierEntry({ inspection, mode: 'CUSTOM' }).reasonCode, 'custom-instruction-required');
  assert.equal(projectWorkspaceCarrierEntry({ inspection, mode: 'RESUME', contentSources: reusableEntrySources, primaryRole: { label: 'Anchor', reference: 'r' }, participants: [{ label: 'Anchor', reference: 'r' }] }).reasonCode, 'primary-role-duplicate-participant');
});


test('Guided Entry uses a commit-pinned external Role reference only when the Role is not carried', () => {
  const inspection = { status: 'valid', carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' }, workspaces: [], findings: [] };
  const pinned = projectWorkspaceCarrierEntry({
    inspection,
    mode: 'START',
    contentSources: reusableEntrySources,
    primaryRole: {
      label: 'Anchor',
      workspaceId: 'business',
      path: '.topics/roles/anchor.trace.md',
      reference: `https://github.com/Tiinex/business/blob/${'a'.repeat(40)}/.topics/roles/anchor.trace.md`
    }
  });
  assert.equal(pinned.status, 'ready');
  assert.match(pinned.transportText, /Session Role: Anchor/);
  assert.match(pinned.transportText, /\[Anchor\]\(https:\/\/github\.com\/Tiinex\/business\/blob\/[a]{40}\/\.topics\/roles\/anchor\.trace\.md\)/);

  const floating = projectWorkspaceCarrierEntry({
    inspection,
    mode: 'START',
    contentSources: reusableEntrySources,
    primaryRole: {
      label: 'Anchor',
      workspaceId: 'business',
      path: '.topics/roles/anchor.trace.md',
      reference: 'https://github.com/Tiinex/business/blob/main/.topics/roles/anchor.trace.md'
    }
  });
  assert.equal(floating.status, 'blocked');
  assert.equal(floating.reasonCode, 'session-role-material-unresolved');
});

test('Guided Entry deduplicates Roles by exact identity rather than human label alone', () => {
  const inspection = { status: 'valid', carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' }, workspaces: [], findings: [] };
  const result = projectWorkspaceCarrierEntry({
    inspection,
    mode: 'START',
    contentSources: reusableEntrySources,
    primaryRole: { label: 'Anchor', workspaceId: 'core', path: '.topics/roles/anchor.trace.md', reference: `https://github.com/Tiinex/core/blob/${'a'.repeat(40)}/.topics/roles/anchor.trace.md` },
    participants: [{ label: 'Anchor', workspaceId: 'business', path: '.topics/roles/anchor.trace.md', reference: `https://github.com/Tiinex/business/blob/${'b'.repeat(40)}/.topics/roles/anchor.trace.md` }]
  });
  assert.equal(result.status, 'ready');
  assert.match(result.transportText, /Session Role: Anchor/);
  assert.match(result.transportText, /Participant 1 \(context\): Anchor/);
});

test('routed carrier independent Guided Entry applies selected Anchor session Role without activating Sigma Handoff', () => {
  const path='.topics/roles/001-anchor-role.trace.md';
  const inspection={status:'valid',findings:[],carrierProjection:{status:'ready',mode:'handoff',startPath:'001-1-READ-BEFORE-PROCEEDING.trace.md',lineage:{prefix:'tiinex',dimension:'033-1'},routes:[
    {id:'route:sigma',state:'qualified',pointerPath:'001-3-1-1-1-handoff-pointer.trace.md',from:'Anchor',to:'Sigma'},
    {id:'route:anchor',state:'qualified',pointerPath:'001-3-1-2-handoff-pointer.trace.md',from:'Anchor',to:'Anchor'}
  ]},workspaces:[{workspaceId:'business',archive:{state:'qualified',entries:[{path,data:new TextEncoder().encode(roleFixture('Anchor'))}]}}]};
  const data={inspection,contentSources:reusableEntrySources,mode:'EXPLORE',independentEntry:true,filename:'tiinex-033-1.handoff-package.zip',primaryRole:{label:'Anchor',workspaceId:'business',path}};
  const entry=projectWorkspaceCarrierEntry(data);
  assert.equal(entry.status,'ready',entry.reasonCode);
  assert.equal(entry.carrierKind,'independent-entry');
  assert.equal(entry.routeId,'');
  assert.equal(entry.continueFrom,'');
  assert.equal(entry.primaryRole.label,'Anchor');
  assert.match(entry.transportText,/Session Role: Anchor/);
  assert.doesNotMatch(entry.transportText,/001-3-1-1-1-handoff-pointer|001-3-1-2-handoff-pointer/);
  assert.equal(projectWorkspaceCarrierEntry({...data,route:'route:sigma'}).reasonCode,'independent-entry-route-conflict');
});


test('draft/local Role remains usable for exact Guided Entry role selection without granting implicit holder authority', () => {
  const path = '.topics/roles/anchor.trace.md';
  const fixtureInspection = (status) => ({
    status: 'valid', findings: [],
    carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' },
    workspaces: [{ workspaceId: 'business', archive: { state: 'qualified', entries: [
      { path, data: new TextEncoder().encode(roleFixture('Anchor', 'explicit-session', status)) }
    ] } }]
  });
  for (const status of ['active/local', 'draft/local']) {
    const result = projectWorkspaceCarrierEntry({
      inspection: fixtureInspection(status), mode: 'EXPLORE', contentSources: reusableEntrySources,
      primaryRole: { label: 'Anchor', workspaceId: 'business', path }
    });
    assert.equal(result.status, 'ready', `${status}: ${result.reasonCode}`);
    assert.match(result.transportText, /Session Role: Anchor/);
    assert.doesNotMatch(result.transportText, /permanent holder identity|operator selected this Primary Session Role/);
  }
});

test('draft/local Role cannot bypass explicit assignment-mode restrictions', () => {
  const path = '.topics/roles/anchor.trace.md';
  const inspection = {
    status: 'valid', findings: [],
    carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' },
    workspaces: [{ workspaceId: 'business', archive: { state: 'qualified', entries: [
      { path, data: new TextEncoder().encode(roleFixture('Anchor', 'handoff', 'draft/local')) }
    ] } }]
  };
  const result = projectWorkspaceCarrierEntry({
    inspection, mode: 'EXPLORE', contentSources: reusableEntrySources,
    primaryRole: { label: 'Anchor', workspaceId: 'business', path }
  });
  assert.equal(result.status, 'blocked');
  assert.equal(result.reasonCode, 'session-role-explicit-session-not-authorized');
});

test('Guided Entry refuses a carried Role that forbids explicit-session even when selected as Primary', () => {
  const path = '.topics/roles/anchor.trace.md';
  const inspection = { status: 'valid', carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' },
    workspaces: [{ workspaceId: 'business', archive: { state: 'qualified', entries: [{ path, data: new TextEncoder().encode(roleFixture('Anchor', 'handoff')) }] } }], findings: [] };
  const result = projectWorkspaceCarrierEntry({ inspection, mode: 'EXPLORE', contentSources: reusableEntrySources, primaryRole: { label: 'Anchor', workspaceId: 'business', path } });
  assert.equal(result.status, 'blocked');
  assert.equal(result.reasonCode, 'session-role-explicit-session-not-authorized');
});

test('Guided Entry never mistakes participant context for Primary Role assignment', () => {
  const path = '.topics/roles/sigma.trace.md';
  const inspection = { status: 'valid', carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' },
    workspaces: [{ workspaceId: 'business', archive: { state: 'qualified', entries: [{ path, data: new TextEncoder().encode(roleFixture('Sigma')) }] } }], findings: [] };
  const result = projectWorkspaceCarrierEntry({ inspection, mode: 'EXPLORE', contentSources: reusableEntrySources, participants: [{ label: 'Sigma', workspaceId: 'business', path }] });
  assert.equal(result.status, 'ready');
  assert.doesNotMatch(result.transportText, /Primary Session Role:/);
  assert.doesNotMatch(result.transportText, /operate as the selected Role/);
  assert.match(result.transportText, /Participant 1 \(context\): Sigma/);
});

test('Guided Entry qualifies explicit chat-operator Sigma participation without assuming it from one contextual participant', () => {
  const path = '.topics/roles/sigma.trace.md';
  const inspection = { status: 'valid', carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' },
    workspaces: [{ workspaceId: 'business', archive: { state: 'qualified', entries: [{ path, data: new TextEncoder().encode(roleFixture('Sigma', 'handoff, explicit-participation')) }] } }], findings: [] };
  const identity = { label: 'Sigma', workspaceId: 'business', path };
  const context = projectWorkspaceCarrierEntry({ inspection, mode: 'EXPLORE', contentSources: reusableEntrySources, participants: [identity] });
  assert.equal(context.status, 'ready');
  assert.doesNotMatch(context.transportText, /operator, explicit-participation requested/);
  const qualified = projectWorkspaceCarrierEntry({ inspection, mode: 'EXPLORE', contentSources: reusableEntrySources, participants: [{ ...identity, operatorParticipant: true }] });
  assert.equal(qualified.status, 'ready', qualified.reasonCode);
  assert.match(qualified.transportText, /Participant 1 \(operator, explicit-participation requested\): Sigma/);
  assert.doesNotMatch(qualified.transportText, /when `explicit-participation` is authorized|address them using the Role's declared communication preferences/);
  assert.doesNotMatch(qualified.transportText, /Participant selections provide context and qualified presentation\/communication preferences only/);
  assert.deepEqual(qualified.participants.map(p => p.operatorParticipant), [true]);
});

test('Guided Entry rejects nonauthorized, ambiguous, and unqualified operator participation', () => {
  const p1 = '.topics/roles/sigma.trace.md';
  const p2 = '.topics/roles/other.trace.md';
  const inspection = { status: 'valid', carrierProjection: { status: 'ready', mode: 'workspace', routes: [], startPath: '001-1-READ-BEFORE-PROCEEDING.trace.md' },
    workspaces: [{ workspaceId: 'business', archive: { state: 'qualified', entries: [
      { path: p1, data: new TextEncoder().encode(roleFixture('Sigma', 'handoff')) },
      { path: p2, data: new TextEncoder().encode(roleFixture('Other', 'explicit-participation')) }
    ] } }], findings: [] };
  const sigma = { label: 'Sigma', workspaceId: 'business', path: p1, operatorParticipant: true };
  const other = { label: 'Other', workspaceId: 'business', path: p2, operatorParticipant: true };
  const input = { inspection, mode: 'EXPLORE', contentSources: reusableEntrySources };
  assert.equal(projectWorkspaceCarrierEntry({ ...input, participants: [sigma] }).reasonCode, 'operator-participant-explicit-participation-not-authorized');
  assert.equal(projectWorkspaceCarrierEntry({ ...input, participants: [sigma, other] }).reasonCode, 'operator-participant-ambiguous');
  const valid = projectWorkspaceCarrierEntry({ ...input, participants: [{ ...sigma, operatorParticipant: false }, other] });
  assert.equal(valid.status, 'ready');
  assert.match(valid.transportText, /Participant 1 \(context\): Sigma/);
  assert.match(valid.transportText, /Participant 2 \(operator, explicit-participation requested\): Other/);
});


test('Start owns the qualified Guided Entry selection rules absent from the compact operator transport', () => {
  const start = renderHandoffPackageV1Start({
    carrierMode: 'workspace', createdAt: '2026-10-19 00:00:00',
    bootstrapArtifactPath: '001-2-bootstrap.trace.md', bootstrapArchivePath: '001-2-bootstrap.zip'
  });
  assert.match(start, /## Guided Entry Selection Interpretation/);
  assert.match(start, /Primary Session Role.*explicit-session/);
  assert.match(start, /Participant N.*explicit-participation/);
  assert.match(start, /report the concrete unverified step/);
  assert.match(start, /cannot manufacture holder permanence, Handoff routing or transfer/);
});

test('qualified Role locator emitted by Tooling roundtrips as exact carried Role input, including duplicate and conflict negatives', () => {
  const path='.topics/roles/anchor.trace.md';
  const ref=`business::${path}`;
  const inspection={status:'valid', findings:[], carrierProjection:{status:'ready',mode:'workspace',routes:[],startPath:'001-1-READ-BEFORE-PROCEEDING.trace.md'},workspaces:[
    {workspaceId:'business',archive:{state:'qualified',entries:[{path,data:new TextEncoder().encode(roleFixture('Anchor'))}]}}
  ]};
  const fields=projectWorkspaceCarrierEntry({inspection,contentSources:reusableEntrySources,mode:'EXPLORE',primaryRole:{label:'Anchor',workspaceId:'business',artifactPath:path}});
  assert.equal(fields.status,'ready');
  assert.equal(fields.primaryRole.reference,ref);
  const roundtrip=projectWorkspaceCarrierEntry({inspection,contentSources:reusableEntrySources,mode:'EXPLORE',primaryRole:fields.primaryRole});
  assert.equal(roundtrip.status,'ready');
  assert.equal(roundtrip.transportText,fields.transportText);
  assert.match(roundtrip.transportText,/Primary Session Role: Anchor — carried in this package/);
  const missing=projectWorkspaceCarrierEntry({inspection,contentSources:reusableEntrySources,mode:'EXPLORE',primaryRole:{label:'Anchor',reference:'business::.topics/roles/missing.trace.md'}});
  assert.equal(missing.reasonCode,'session-role-material-unresolved');
  const contradictory=projectWorkspaceCarrierEntry({inspection,contentSources:reusableEntrySources,mode:'EXPLORE',primaryRole:{label:'Anchor',reference:ref,workspaceId:'other',artifactPath:path}});
  assert.equal(contradictory.reasonCode,'session-role-material-unresolved');
  const repeated=projectWorkspaceCarrierEntry({inspection,contentSources:reusableEntrySources,mode:'EXPLORE',primaryRole:{label:'Anchor',reference:ref},participants:[{label:'Anchor',workspaceId:'business',artifactPath:path}]});
  assert.equal(repeated.reasonCode,'primary-role-duplicate-participant');
});
