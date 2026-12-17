import test from 'node:test';
import assert from 'node:assert/strict';
import { projectWorkspaceSessionRoles } from '../src/tooling/portable/handoff/workspaceSessionRoleProjection.js';
import { currentSchemaTarget } from './helpers/current-schema-targets.mjs';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { C14N_V2_VALIDATOR_TARGET } from '../src/integrity/integrity.methodReference.js';

const rootSchemaTarget = currentSchemaTarget('tiinex.root.v1');
const workspaceSchemaTarget = currentSchemaTarget('tiinex.workspace.v1');
const roleSchemaTarget = currentSchemaTarget('tiinex.party.role.v1');

function seal(markdown) {
  const result = sealC14nV2Self(markdown);
  assert.equal(result.state, 'sealed');
  return `${result.markdown}\n`;
}
function workspaceFixture() {
  return seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchemaTarget})\n- Current\n  - Current Schema: [tiinex.workspace.v1](${workspaceSchemaTarget})\n  - Created At: 2026-10-01 10:00:00\n  - Authors: Fixture\n  - Summary: Business workspace.\n  - Status: active/local\n\n---\n\n# Business\n\n## Workspace Entrypoints\n\n### Repository source\n\n- Source Kind: local-directory\n- Root Path: .\n- Repo Files Discovery: on\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
}
function roleFixture(label, parentTrace = '', assignmentModes = 'explicit-session') {
  return seal(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${rootSchemaTarget})\n${parentTrace ? `- Parent\n  - Parent Schema: [tiinex.party.role.v1](${roleSchemaTarget})\n  - Created At: 2026-10-01 10:00:00\n  - Trace: [Parent](${parentTrace})\n  - Origin:\n    - [relative](${parentTrace})\n` : ''}- Current\n  - Current Schema: [tiinex.party.role.v1](${roleSchemaTarget})\n  - Created At: 2026-10-01 10:01:00\n  - Authors: Fixture\n  - Summary: ${label} role.\n  - Status: ready/local\n\n---\n\n# ${label} Role\n\n## Role Identity\n\n- Role Label: ${label}\n- Role Kind: fixture\n\n## Role Boundary\n\n- In Scope: fixture work\n- Out Of Scope: everything else\n\n## Authority And Responsibility Boundary\n\n- May Do: fixture work\n- Does Not Authorize: external mutation\n\n## Holder Relationship\n\n- Holder State: assignable\n- Assignment Modes: ${assignmentModes}\n\n## Interpretation Limits\n\n- Does Not Prove: durable holder identity\n- Must Not Be Treated As: broader authority\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`);
}

test('Guided Entry session Role projection exposes current leaves and never leaks .schemas Role material', () => {
  const result = projectWorkspaceSessionRoles({ workspaceId: 'business', records: [
    { path: '.topics/.workspaces/tiinex-business.workspace.md', markdown: workspaceFixture() },
    { path: '.topics/roles/001-anchor-role.trace.md', markdown: roleFixture('Anchor') },
    { path: '.topics/roles/001-1-anchor-current-role.trace.md', markdown: roleFixture('Anchor', '001-anchor-role.trace.md') },
    { path: '.topics/roles/001-sigma-role.trace.md', markdown: roleFixture('Sigma', '', 'explicit-participation') },
    { path: '.topics/.schemas/party/role/tiinex.party.role.v1.schema.md', markdown: roleFixture('Schema Masquerade') }
  ] });
  assert.equal(result.status, 'ready', JSON.stringify(result.findings || [], null, 2));
  assert.deepEqual(result.candidates.map((item) => [item.label, item.artifactPath]), [
    ['Anchor', '.topics/roles/001-1-anchor-current-role.trace.md'],
    ['Sigma', '.topics/roles/001-sigma-role.trace.md']
  ]);
  assert.equal(result.candidates.every((item) => item.currentLeaf === true), true);
  assert.deepEqual(result.candidates.map(item => [item.label,item.assignmentQualification,item.assignmentModes]), [['Anchor','qualified',['explicit-session']],['Sigma','qualified',['explicit-participation']]]);
  assert.equal(result.candidates.some((item) => item.artifactPath.includes('/.schemas/')), false);
});

import { projectWorkspacePartyCatalog } from '../src/tooling/portable/handoff/workspacePartyCatalog.js';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const coreRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('one Core Party catalog discovers exact Role leaves in a selected carrier and local Workspace, without shipping Roles', async t => {
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'tiinex-party-catalog-'));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const root = path.join(scratch, 'work');
  const output = path.join(scratch, 'out');
  await mkdir(output);
  const target = '.topics/.workspaces/tiinex-business.workspace.md';
  const role = '.topics/roles/001-role.trace.md';
  const files = [{ path: target, content: workspaceFixture() }, { path: role, content: roleFixture('Fixture') }];
  for (const file of files) { await mkdir(path.dirname(path.join(root, file.path)), { recursive: true }); await writeFile(path.join(root, file.path), file.content); }
  const invoke = args => JSON.parse(execFileSync(process.execPath, [path.join(coreRoot, 'tools/tiinex-portable.mjs'), ...args], { cwd: coreRoot, env: process.env, maxBuffer: 32*1024*1024, encoding: 'utf8' }));
  const packed = invoke(['handoff', root, '--carrier-mode', 'workspace', '--new-root', '--workspace-id', 'business', '--workspace-target', target, '--output-dir', output, '--compact']);
  assert.equal(packed.status, 'ready');
  const carrier = packed.transport?.primary?.path || packed.primaryOutput?.path;
  assert.ok(carrier);
  const request = path.join(scratch, 'request.json');
  const catalog = async input => { await writeFile(request, JSON.stringify({ localSources: [], carrierSources: [], ...input })); return invoke(['project-workspace-party-catalog', '--request', request, '--compact']); };
  const none = await catalog({ localSources: [], carrierSources: [] });
  assert.deepEqual(none.roleCandidates, []);
  const local = await catalog({ localSources: [{ root }], includeEndpoints: true });
  const carried = await catalog({ carrierSources: [{ packagePath: carrier }], includeEndpoints: true });
  assert.equal(local.status, 'ready'); assert.equal(carried.status, 'ready');
  const identities = value => value.roleCandidates.map(item => [item.label,item.reference,item.artifactPath]);
  assert.deepEqual(identities(local), [['Fixture', `business::${role}`, role]]);
  assert.deepEqual(identities(carried), identities(local));
  assert.equal(carried.roleCandidates[0].sourceKind, 'carried');
  await writeFile(path.join(root, role), roleFixture('Different local revision'));
  const both = await catalog({localSources: [{root}], carrierSources: [{packagePath: carrier}]});
  assert.deepEqual(identities(both), identities(carried));
  const explicit = projectWorkspacePartyCatalog({localMaterials: [{root:'first',workspaceId:'business',material:{files}},{root:'second',workspaceId:'business',material:{files}}]});
  assert.equal(explicit.status,'blocked');
  // Real Guided Entry shape: the chosen carrier plus all open roots. Two
  // unrelated ambient Workspaces with the same identity must not block it.
  const extraTarget = '.topics/.workspaces/tiinex-extra.workspace.md';
  const roots = [path.join(scratch, 'extra-one'), path.join(scratch, 'extra-two')];
  for (const [index, extraRoot] of roots.entries()) {
    for (const file of [{ path: extraTarget, content: workspaceFixture() }, { path: role, content: roleFixture(`Extra ${index}`) }]) {
      await mkdir(path.dirname(path.join(extraRoot, file.path)), { recursive: true });
      await writeFile(path.join(extraRoot, file.path), file.content);
    }
  }
  const withAmbiguity = await catalog({ localSources: [{root}, ...roots.map(root => ({root}))], carrierSources: [{packagePath: carrier}], includeEndpoints: true });
  assert.equal(withAmbiguity.status, 'ready');
  assert.equal(withAmbiguity.state, 'partial-material');
  assert.deepEqual(identities(withAmbiguity), identities(carried));
  assert.ok(withAmbiguity.findings.some(item => item.code.endsWith('.ambient-workspace-ambiguous') && item.context.workspaceId === 'extra' && item.context.sources.length === 2));
  assert.equal(withAmbiguity.workspaces.some(item => item.workspaceId === 'extra'), false);
  const repeated = await catalog({localSources: [{root: roots[0]}, {root: roots[0]}], carrierSources: [{packagePath: carrier}]});
  assert.equal(repeated.state, 'qualified-material');
  assert.ok(repeated.roleCandidates.some(item => item.workspaceId === 'extra'));
  const explicitResolvesAmbient = await catalog({localSources: [{root: roots[1]}, {root: roots[0], workspaceId: 'extra'}], carrierSources: [{packagePath: carrier}]});
  assert.equal(explicitResolvesAmbient.state, 'qualified-material');
  assert.ok(explicitResolvesAmbient.roleCandidates.some(item => item.label === 'Extra 0' && item.workspaceId === 'extra'));

});
