import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverInstalledTiinexContentSources, discoverLocalTiinexContentSource } from '../src/tooling/portable/adapters/node/contentSource.discovery.js';
import { prepareNodeWorkspaceCarrierManufacturingInput } from '../src/tooling/portable/adapters/node/workspaceCarrier.manufacture.js';
import { buildToolingBootstrapTransportFiles } from '../src/tooling/portable/adapters/node/handoff.manufacture.bootstrap.js';
import { resolveContentSourceRequirementMaterials, expandContentSourceParentBoundaryClosure } from '../src/tooling/portable/adapters/node/handoff.manufacture.requirements.js';
import { inspectPortableToolingBootstrap } from '../src/tooling/portable/handoff/toolingBootstrap.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

async function write(target, content = '') {
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
}

test('registered content surfaces are recursive and unknown dot directories are semantically inert', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'tiinex-content-source-'));
  try {
    await write(path.join(root, 'package.json'), JSON.stringify({ name: '@example/content', version: '1.2.3' }));
    await write(path.join(root, '.topics', '.workspaces', 'example.workspace.md'), 'primary workspace identity');
    await write(path.join(root, '.topics', 'module-a', '.workspaces', 'module.workspace.md'), 'nested workspace identity');
    await write(path.join(root, '.topics', '.entries', 'start.trace.md'), 'entry root');
    await write(path.join(root, '.topics', 'module-a', '.processes', 'flow.trace.md'), 'process nested');
    await write(path.join(root, '.topics', 'module-b', 'deep', '.scaffolds', 'shape.trace.md'), 'scaffold nested');
    await write(path.join(root, '.topics', 'module-c', '.schemas', 'schema.md'), 'schema nested');
    await write(path.join(root, '.topics', 'module-c', '.vscode', 'settings.json'), '{}');
    await write(path.join(root, '.topics', 'module-c', '.vscode', '.entries', 'ignored.trace.md'), 'not a Tiinex surface through hidden editor state');
    await write(path.join(root, '.topics', 'module-b', 'deep', '.scaffolds', 'nested', '.entries', 'inside-scaffold.trace.md'), 'nested registered entry surface');
    await write(path.join(root, '.topics', 'ordinary', 'local.trace.md'), 'ordinary workspace material');

    const source = await discoverLocalTiinexContentSource({ root });
    assert.equal(source.status, 'ready');
    assert.equal(source.source.capabilities.declaredContentSource, false);
    assert.deepEqual(source.surfaces.map((item) => item.path), [
      '.topics/.entries',
      '.topics/.workspaces',
      '.topics/module-a/.processes',
      '.topics/module-a/.workspaces',
      '.topics/module-b/deep/.scaffolds',
      '.topics/module-b/deep/.scaffolds/nested/.entries',
      '.topics/module-c/.schemas'
    ]);
    assert.deepEqual(source.entries.map((item) => item.sourcePath), [
      '.topics/.entries/start.trace.md',
      '.topics/module-a/.processes/flow.trace.md',
      '.topics/module-b/deep/.scaffolds/shape.trace.md',
      '.topics/module-b/deep/.scaffolds/nested/.entries/inside-scaffold.trace.md',
      '.topics/module-c/.schemas/schema.md'
    ]);
    assert.equal(source.entries.some((item) => item.sourcePath.includes('.workspaces')), false);
    assert.equal(source.entries.some((item) => item.sourcePath.includes('.vscode')), false);
    assert.equal(source.findings.length, 0);

    const plain = await buildToolingBootstrapTransportFiles({ runtimeRoot: ROOT, builtAt: '2026-10-04T10:00:00.000Z' });
    const composed = await buildToolingBootstrapTransportFiles({ runtimeRoot: ROOT, builtAt: '2026-10-04T10:00:00.000Z', contentSources: [{ root }] });
    assert.equal(plain.manifest.runtime.representationSha256, composed.manifest.runtime.representationSha256);
    assert.notEqual(plain.manifest.content.representationSha256, composed.manifest.content.representationSha256);
    assert.notEqual(plain.manifest.composition.sha256, composed.manifest.composition.sha256);
    assert.equal(composed.manifest.content.sources, 1);
    assert.equal(composed.manifest.content.files, 5);
    assert.equal(inspectPortableToolingBootstrap({ files: composed.files }).status, 'valid');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('installed Tiinex content sources follow declared dependencies of discovered content packages', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'tiinex-content-install-'));
  try {
    await write(path.join(root, 'package.json'), JSON.stringify({ name: 'host', version: '1.0.0', dependencies: { '@example/a': '1.0.0' } }));
    const a = path.join(root, 'node_modules', '@example', 'a');
    const b = path.join(root, 'node_modules', '@example', 'b');
    await write(path.join(a, 'package.json'), JSON.stringify({ name: '@example/a', version: '1.0.0', dependencies: { '@example/b': '1.0.0' }, tiinex: { contentSource: {} } }));
    await write(path.join(a, '.topics', 'module', '.processes', 'a.trace.md'), 'a');
    await write(path.join(b, 'package.json'), JSON.stringify({ name: '@example/b', version: '1.0.0', tiinex: { contentSource: {} } }));
    await write(path.join(b, '.topics', '.entries', 'b.trace.md'), 'b');

    const installed = await discoverInstalledTiinexContentSources({ compositionRoot: root });
    assert.deepEqual(installed.sources.map((item) => item.source.id), ['@example/a', '@example/b']);
    const composed = await buildToolingBootstrapTransportFiles({ runtimeRoot: ROOT, builtAt: '2026-10-04T10:00:00.000Z', compositionRoot: root });
    assert.equal(composed.manifest.content.sources, 2);
    assert.equal(composed.manifest.content.files, 2);
    assert.equal(inspectPortableToolingBootstrap({ files: composed.files }).status, 'valid');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});



test('installed content discovery traverses non-content aggregation packages to reusable dependency sources', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'tiinex-content-aggregate-'));
  try {
    await write(path.join(root, 'package.json'), JSON.stringify({ name: 'host', version: '1.0.0', dependencies: { '@example/interop': '1.0.0' } }));
    const interop = path.join(root, 'node_modules', '@example', 'interop');
    const defaults = path.join(root, 'node_modules', '@example', 'defaults');
    await write(path.join(interop, 'package.json'), JSON.stringify({ name: '@example/interop', version: '1.0.0', optionalDependencies: { '@example/defaults': '1.0.0' } }));
    await write(path.join(interop, '.topics', '.schemas', 'transport-only.schema.md'), 'must not auto-select undeclared aggregation package content');
    await write(path.join(defaults, 'package.json'), JSON.stringify({ name: '@example/defaults', version: '1.0.0', tiinex: { contentSource: {} } }));
    await write(path.join(defaults, '.topics', '.processes', 'portable.trace.md'), 'portable');
    const installed = await discoverInstalledTiinexContentSources({ compositionRoot: root });
    assert.deepEqual(installed.sources.map((item) => item.source.id), ['@example/defaults']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});


test('carried Workspaces are not implicitly active content sources unless their package declares tiinex.contentSource', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'tiinex-carried-content-selection-'));
  try {
    const docs = path.join(root, 'docs-like');
    const native = path.join(root, 'native-like');
    await write(path.join(docs, 'package.json'), JSON.stringify({ name: '@example/docs-like', version: '1.0.0' }));
    await write(path.join(docs, '.topics', '.schemas', 'docs.schema.md'), 'docs schema');
    await write(path.join(native, 'package.json'), JSON.stringify({ name: '@example/native-like', version: '1.0.0', tiinex: { contentSource: { registeredSurfaces: 'recursive', workspaceIds: ['native-like'] } } }));
    await write(path.join(native, '.topics', '.schemas', 'native.schema.md'), 'native schema');

    const auto = await prepareNodeWorkspaceCarrierManufacturingInput({
      workspaceRoot: docs,
      workspaceId: 'docs-like',
      additionalWorkspaces: [{ id: 'native-like', root: native }],
      runtimeRoot: ROOT,
      verifyRoundtrip: false
    });
    assert.equal(auto.toolingBootstrap.contentSources, 1);
    const manifestFile = auto.additionalTransportFiles.find((file) => file.path === 'tiinex.bootstrap/manifest.json');
    assert.ok(manifestFile);
    const manifest = JSON.parse(new TextDecoder().decode(manifestFile.data));
    assert.deepEqual(manifest.content.sourceRecords.map((item) => item.id), ['@example/native-like']);
    assert.deepEqual(manifest.content.entries.map((item) => item.sourcePath), ['.topics/.schemas/native.schema.md']);

    const explicit = await prepareNodeWorkspaceCarrierManufacturingInput({
      workspaceRoot: docs,
      workspaceId: 'docs-like',
      additionalWorkspaces: [{ id: 'native-like', root: native }],
      contentSources: [{ id: 'docs-explicit', root: docs, workspaceIds: ['docs-like'] }],
      runtimeRoot: ROOT,
      verifyRoundtrip: false
    });
    const explicitManifestFile = explicit.additionalTransportFiles.find((file) => file.path === 'tiinex.bootstrap/manifest.json');
    const explicitManifest = JSON.parse(new TextDecoder().decode(explicitManifestFile.data));
    assert.deepEqual(explicitManifest.content.sourceRecords.map((item) => item.id), ['@example/native-like', 'docs-explicit']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('workspace-qualified Handoff material resolves from reusable content sources with bounded Parent closure', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'tiinex-content-workspace-qualified-'));
  try {
    await write(path.join(root, 'package.json'), JSON.stringify({ name: '@example/native-like', version: '1.0.0', tiinex: { contentSource: { registeredSurfaces: 'recursive', workspaceIds: ['native'] } } }));
    const processPath = '.topics/.processes/session-grounding-and-continuity/001-session-grounding-and-continuity-process.trace.md';
    const parentPath = '.topics/.processes/001-processes.trace.md';
    await write(path.join(root, ...parentPath.split('/')), `# Continuity Context\n\n- Envelope Schema: tiinex.root.v1\n- Current\n  - Current Schema: tiinex.topic.v1\n  - Created At: 2026-10-04 00:00:00\n  - Summary: Process catalog\n\n---\n\n# Processes\n`);
    await write(path.join(root, ...processPath.split('/')), `# Continuity Context\n\n- Envelope Schema: tiinex.root.v1\n- Parent\n  - Parent Schema: tiinex.topic.v1\n  - Created At: 2026-10-04 00:00:00\n  - Trace: ../001-processes.trace.md\n  - Origin:\n    - relative: ../001-processes.trace.md\n- Current\n  - Current Schema: tiinex.topic.v1\n  - Created At: 2026-10-04 00:01:00\n  - Summary: Portable process\n\n---\n\n# Portable Process\n`);
    const source = await discoverLocalTiinexContentSource({ root });
    assert.equal(source.status, 'ready');
    assert.ok((source.source.capabilities.workspaceIds || []).includes('native'));
    const requirements = Object.freeze({
      required: Object.freeze([Object.freeze({
        id: 'portable-process',
        name: 'Portable process',
        routeWorkspaceId: 'core',
        routePath: '.topics/work/acceptance-handoff.trace.md',
        reference: Object.freeze({ target: `native::${processPath}` })
      })]),
      reference: Object.freeze([]),
      endpointRoles: Object.freeze([]),
      participantRoles: Object.freeze([]),
      dependencies: Object.freeze([]),
      counts: Object.freeze({ required: 1, reference: 0, endpointRoles: 0, participantRoles: 0, dependencies: 0 }),
      findings: Object.freeze([])
    });

    const materials = resolveContentSourceRequirementMaterials(requirements, [source]);
    assert.equal(materials.length, 1);
    assert.equal(materials[0].providerKind, 'qualified-content-source');
    assert.equal(materials[0].provenance.workspaceId, 'native');
    assert.equal(materials[0].provenance.path, processPath);

    const expanded = expandContentSourceParentBoundaryClosure({ requirements, materials, contentSources: [source] });
    assert.equal(expanded.requirements.dependencies.length, 1);
    assert.equal(expanded.requirements.dependencies[0].targetWorkspaceId, 'native');
    assert.equal(expanded.requirements.dependencies[0].targetPath, parentPath);
    const parent = expanded.materials.find((item) => item.provenance?.path === parentPath);
    assert.ok(parent);
    assert.equal(parent.providerKind, 'qualified-content-source');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('manufacture resolves a conflicting content revision by the exact effective selected Workspace, not input order', async t => {
  const { resolveSelectedTiinexContentSources } = await import('../src/tooling/portable/adapters/node/contentSource.discovery.js');
  const { enumerateNodeWorkspace } = await import('../src/tooling/portable/adapters/node/handoff.manufacture.enumeration.js');
  const { manufactureHandoffPackageV1Direct } = await import('../src/tooling/portable/handoff/handoffPackageV1.manufacture.js');
  const { sealC14nV2Self } = await import('../src/integrity/integrity.c14nV2.js');
  const { currentSchemaTarget } = await import('./helpers/current-schema-targets.mjs');
  const { C14N_V2_VALIDATOR_TARGET } = await import('../src/integrity/integrity.methodReference.js');
  const root = await mkdtemp(path.join(tmpdir(), 'tiinex-effective-content-')); t.after(()=>rm(root,{recursive:true,force:true}));
  const descriptor = id => sealC14nV2Self(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${currentSchemaTarget('tiinex.root.v1')})\n- Current\n  - Current Schema: [tiinex.workspace.v1](${currentSchemaTarget('tiinex.workspace.v1')})\n  - Created At: 2026-09-24 01:00:00\n  - Authors: Fixture\n  - Summary: ${id} Workspace.\n  - Status: active/local\n\n---\n\n# ${id}\n\n## Workspace Entrypoints\n\n### Source\n\n- Source Kind: local-directory\n- Repository: Example/${id}\n- Root Path: .\n- Repo Files Discovery: on\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`).markdown;
  const wp = id => `.topics/.workspaces/${id}.workspace.md`;
  const first = path.join(root,'first'), second = path.join(root,'second'), chrome = path.join(root,'chrome'), app = path.join(root,'app');
  for (const [dir,id] of [[first,'interop'],[second,'interop'],[chrome,'chrome'],[app,'app']]) await write(path.join(dir,wp(id)),descriptor(id));
  for (const [dir,value] of [[first,'previous'],[second,'selected']]) {
    await write(path.join(dir,'package.json'),JSON.stringify({name:'@example/interop',version:'1.0.0',tiinex:{contentSource:{workspaceIds:['interop']}}}));
    await write(path.join(dir,'.topics/.entries/entry.md'),value);
    await write(path.join(dir,'.topics/.entries/.unknown/.processes/internal.md'),'inside entry, not a discovered process');
    await write(path.join(dir,'.topics/.entries/.processes/inner.md'),'nested process');
    await write(path.join(dir,'.topics/.entries/.workspaces/identity.md'),'not reusable content');
    await write(path.join(dir,'.topics/.unknown/.entries/not-reusable.md'),'ignored hidden surface');
  }
  await write(path.join(second,'.topics/.entries/additional.md'),'new distinct content');
  const a = await discoverLocalTiinexContentSource({root:first}), b = await discoverLocalTiinexContentSource({root:second});
  const selected = (await enumerateNodeWorkspace(second,{workspaceId:'interop'})).materialization;
  await assert.rejects(resolveSelectedTiinexContentSources({contentSources:[a,b]}),/identity-conflict:@example\/interop/);
  for (const contentSources of [[a,b],[b,a]]) {
    const result = await resolveSelectedTiinexContentSources({contentSources, selectedWorkspaceMaterializations:[selected]});
    assert.equal(result.sources[0].representationSha256,b.representationSha256);
    assert.equal(result.findings[0].workspaceId,'interop');
    assert.deepEqual(result.findings[0].excludedRepresentationSha256,[a.representationSha256]);
  }
  await assert.rejects(resolveSelectedTiinexContentSources({contentSources:[a,b],selectedWorkspaceMaterializations:[{...selected,state:'bounded'}]}),/identity-conflict/);
  await assert.rejects(resolveSelectedTiinexContentSources({contentSources:[a,b],selectedWorkspaceMaterializations:[{...selected,source:{kind:'qualified-package-parent-workspace',parentWorkspaceCoverage:'bounded'}}]}),/identity-conflict/);
  await assert.rejects(resolveSelectedTiinexContentSources({contentSources:[a,b],selectedWorkspaceMaterializations:[{...selected,completenessEvidence:{state:'unqualified'}}]}),/identity-conflict/);
  await assert.rejects(resolveSelectedTiinexContentSources({contentSources:[a,b],selectedWorkspaceMaterializations:[{...selected,entries:selected.entries.map(e=>e.path==='package.json'?{...e,sha256:'0'.repeat(64)}:e)}]}),/identity-conflict/);
  await assert.rejects(resolveSelectedTiinexContentSources({contentSources:[a,b],selectedWorkspaceMaterializations:[{...selected,entries:selected.entries.filter(e=>!e.path.endsWith('additional.md')).map(e=>e.path.endsWith('entry.md')?{...e,bytes:999}:e)}]}),/identity-conflict/);
  await assert.rejects(resolveSelectedTiinexContentSources({contentSources:[a,b],selectedWorkspaceMaterializations:[selected,{...selected,id:'other'}]}),/identity-conflict/);
  const parentInput = await prepareNodeWorkspaceCarrierManufacturingInput({workspaceRoot:second,workspaceId:'interop',workspaceTargetPath:wp('interop'),runtimeRoot:ROOT});
  const parent = manufactureHandoffPackageV1Direct(parentInput);
  assert.equal(parent.status,'ready',JSON.stringify(parent.findings));
  // Mixed local app/Chrome plus inherited interop; no duplicate Workspace.
  const common = {workspaceRoot:app,workspaceId:'app',workspaceTargetPath:wp('app'),additionalWorkspaces:[{id:'chrome',root:chrome,workspaceTargetPath:wp('chrome')}],packageParentBundle:parent.bundle,packageParentWorkspaceIds:['all'],contentSources:[a,b],runtimeRoot:ROOT};
  const mixed = await prepareNodeWorkspaceCarrierManufacturingInput(common);
  assert.deepEqual(mixed.workspaceMaterializations.map(w=>w.id).sort(),['app','chrome','interop']);
  assert.equal(mixed.toolingBootstrap.contentSelectionFindings[0].selectedRepresentationSha256,b.representationSha256);
  const outgoing = manufactureHandoffPackageV1Direct(mixed);
  assert.equal(outgoing.status,'ready',JSON.stringify(outgoing.findings));
  // A local interop Workspace replaces the inherited same ID, not its global semantic authority.
  const override = await prepareNodeWorkspaceCarrierManufacturingInput({...common,additionalWorkspaces:[...common.additionalWorkspaces,{id:'interop',root:first,workspaceTargetPath:wp('interop')}]});
  assert.equal(override.workspaceMaterializations.filter(w=>w.id==='interop').length,1);
  assert.equal(override.toolingBootstrap.contentSelectionFindings[0].selectedRepresentationSha256,a.representationSha256);
  assert.equal(manufactureHandoffPackageV1Direct(override).status,'ready');
});
