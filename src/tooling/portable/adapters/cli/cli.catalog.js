import { discoverBundledTiinexContentSources } from '../node/bootstrapContent.discovery.js';
import { projectPortableEntryCatalog } from '../../entry/entry.catalog.js';
import { projectPortableProcessCatalog } from '../../process/process.catalog.js';
import { projectPortableScaffoldCatalog } from '../../../../scaffolds/scaffold.catalog.js';
import { SCAFFOLD_PLAN_SCHEMA_ID } from '../../../../scaffolds/scaffold.plan.js';
import { SCAFFOLD_COMPOSITE_PLAN_SCHEMA_ID } from '../../../../scaffolds/scaffold.compose.js';
import { schemaRegistry } from '../../../../schemas/registry.js';
import { readPortableSelectedContent } from '../../content/contentSource.read.js';
import { projectPortableCliOperation } from './cli.invocation.js';

export async function runCatalogCli(parsed = {}, runtime = {}) {
  const runtimeSources = Array.isArray(runtime?.contentSources) ? runtime.contentSources.filter((source) => source?.status === 'ready') : [];
  const bundled = runtimeSources.length ? null : await discoverBundledTiinexContentSources({ entrypoint: runtime?.commandInvocation?.entrypoint });
  const contentSources = runtimeSources.length ? runtimeSources : (bundled?.sources || []);
  const discovery = runtimeSources.length
    ? Object.freeze({
        status: 'ready',
        sources: Object.freeze(contentSources),
        compositionSha256: String(runtime?.runtimeInitialization?.schemaRuntime?.compositionSha256 || ''),
        contentRepresentationSha256: '',
        basis: String(runtime?.runtimeInitialization?.discoveryBasis || 'runtime-selected-content-sources')
      })
    : bundled;
  const entries = projectPortableEntryCatalog({ contentSources });
  const processes = projectPortableProcessCatalog({ contentSources });
  const documentation = projectPortableDocumentationCatalog(contentSources);
  const scaffolds = projectPortableScaffoldCatalog({ contentSources });
  const schemaRuntime = runtime?.runtimeInitialization?.schemaRuntime || null;
  const schemaQuery = String(parsed?.flags?.query || '').trim().toLowerCase();
  const visibleModules = schemaRuntime?.status === 'ready' || schemaRuntime?.status === 'degraded' ? schemaRegistry.modules : [];
  const schemaEntries = visibleModules.map((module) => Object.freeze({
    schemaId: String(module.id || ''),
    label: String(module.label || module.id || ''),
    summary: String(module.summary || ''),
    parentSchemaId: String(module.parentSchemaId || ''),
    sourcePath: String(module.binding?.sourcePath || ''),
    discoverability: 'selected-runtime-schema-not-applicability'
  })).filter((entry) => entry.schemaId).sort((a,b) => a.schemaId.localeCompare(b.schemaId));
  const schemaMatches = schemaQuery ? schemaEntries.filter((entry) => [entry.schemaId,entry.label,entry.summary].some((value) => value.toLowerCase().includes(schemaQuery))) : schemaEntries;
  const schemas = Object.freeze({
    state: schemaRuntime?.status || (contentSources.some((source) => (source.entries || []).some((entry) => entry.surface === '.schemas')) ? 'available-not-initialized' : 'not-present'),
    total: Number(schemaRuntime?.schemas?.total || 0),
    specialized: Number(schemaRuntime?.schemas?.specialized || 0),
    generic: Number(schemaRuntime?.schemas?.generic || 0),
    companionFiles: Number(schemaRuntime?.companions?.files || 0),
    companionModules: Number(schemaRuntime?.companions?.modules || 0),
    registrySource: String(schemaRuntime?.registry?.source || ''),
    query: schemaQuery,
    entries: Object.freeze(schemaMatches),
    matching: schemaMatches.length
  });
  const errors = [entries, processes, scaffolds].flatMap((catalog) => catalog?.findings || []).filter((finding) => finding?.severity === 'error');
  const result = Object.freeze({
    schema: 'tiinex.portable.reusable-content-catalog.v1',
    status: discovery.status === 'ready' && !errors.length ? 'ready' : discovery.status === 'not-bundled' ? 'not-bundled' : errors.length ? 'blocked' : discovery.status,
    discovery: Object.freeze({
      state: discovery.status,
      sources: contentSources.length,
      compositionSha256: String(discovery.compositionSha256 || ''),
      contentRepresentationSha256: String(discovery.contentRepresentationSha256 || '')
    }),
    sources: Object.freeze(contentSources.map((source) => Object.freeze({
      id: source.source?.id || '',
      kind: source.source?.kind || '',
      package: source.source?.package || {},
      surfaces: source.surfaces || [],
      files: source.entries?.length || 0,
      representationSha256: source.representationSha256 || ''
    }))),
    entries,
    processes,
    documentation,
    scaffolds,
    schemas,
    capabilities: Object.freeze({
      scaffoldCatalog: true,
      scaffoldPlanSchema: SCAFFOLD_PLAN_SCHEMA_ID,
      scaffoldCompositePlanSchema: SCAFFOLD_COMPOSITE_PLAN_SCHEMA_ID
    }),
    boundary: 'Read-only projection of exact reusable content selected by this runtime, including bundled, installed, or explicitly supplied qualified content sources. Schema labels and summaries aid discovery but are not normative contracts; read schema-guide and qualified schema/companion material before authoring. Catalog presence does not create applicability, Entry occurrence, Role/work authority, target binding, acceptance, or mutation authority.'
  });
  return parsed?.flags?.brief === true ? projectBriefCatalog(result, runtime, schemaQuery) : result;
}

// Keep the full existing catalog contract available for integrations. The brief
// view is a navigation projection, never a second resolver or a currentness oracle.
export function projectBriefCatalog(catalog = {}, runtime = {}, query = '') {
  const q = String(query || '').trim().toLowerCase();
  const matches = (...values) => !q || values.some(value => String(value || '').toLowerCase().includes(q));
  const coord = item => Object.freeze({ sourceId: item.sourceId, artifactPath: item.artifactPath });
  const allEntries = catalog.entries?.entries || [];
  const allProcesses = catalog.processes?.processes || [];
  const roots = allProcesses.filter(item => item.schemaId === 'tiinex.process.v1');
  const allScaffolds = catalog.scaffolds?.scaffolds || [];
  const allDocs = catalog.documentation?.entries || [];
  const process = item => Object.freeze({ ...coord(item), schemaId: item.schemaId, title: item.title, summary: item.summary, sha256: item.sha256, selection: 'read-qualified-candidate-not-currentness', ...(item.schemaId === 'tiinex.process.v1' ? { relatedQuery: String(item.artifactPath || '').replace(/[^/]+$/, ''), relatedQueryBoundary: 'Directory-based discovery hint only, not a Parent or executable topology claim.' } : {}) });
  return Object.freeze({
    schema: catalog.schema,
    projection: 'brief-navigation',
    status: catalog.status,
    query: q,
    discovery: catalog.discovery,
    sources: catalog.sources,
    entries: Object.freeze({ status: catalog.entries?.status, reasonCode: catalog.entries?.reasonCode || '', total: allEntries.length, entries: Object.freeze(allEntries.filter(item => matches(item.label, item.canonicalIdentifier, item.summary, item.artifactPath)).map(item => Object.freeze({ ...coord(item), canonicalIdentifier: item.canonicalIdentifier, entryKind: item.entryKind, schemaId: item.schemaId, label: item.label, summary: item.summary, readQualified: item.readQualified }))) }),
    processes: Object.freeze({ status: catalog.processes?.status, total: allProcesses.length, roots: roots.length, processes: Object.freeze(roots.filter(item => matches(item.title, item.summary, item.artifactPath)).map(process)), relatedMatches: Object.freeze(q ? allProcesses.filter(item => item.schemaId !== 'tiinex.process.v1' && matches(item.title, item.summary, item.artifactPath)).map(process) : []), boundary: 'Root and matching position discovery only. Historical positions may coexist; read exact relevant sources and qualify lineage, invocation and applicability. Parent and path are not executable order.' }),
    scaffolds: Object.freeze({ status: catalog.scaffolds?.status, total: allScaffolds.length, scaffolds: Object.freeze(allScaffolds.filter(item => matches(item.handle, item.name, item.purpose, item.artifactPath)).map(item => Object.freeze({ ...coord(item), handle: item.handle, name: item.name, purpose: item.purpose, targetKind: item.targetKind, sha256: item.sha256, readQualified: item.readQualified }))) }),
    documentation: Object.freeze({ total: allDocs.length, entries: Object.freeze(q ? allDocs.filter(item => matches(item.title, item.sourcePath)).map(item => Object.freeze({ sourceId: item.sourceId, sourcePath: item.sourcePath, title: item.title, sha256: item.sha256 })) : []) }),
    schemas: Object.freeze({ state: catalog.schemas?.state, total: catalog.schemas?.total || 0, matching: q ? catalog.schemas?.matching || 0 : null, entries: Object.freeze(q ? catalog.schemas?.entries || [] : []) }),
    findings: Object.freeze([...(catalog.entries?.findings || []), ...(catalog.processes?.findings || []), ...(catalog.scaffolds?.findings || [])]),
    navigation: Object.freeze({
      search: projectPortableCliOperation(runtime, 'catalog', ['--brief', '--json', '--query', '<term>']),
      fullCatalog: projectPortableCliOperation(runtime, 'catalog', ['--json']),
      readExact: projectPortableCliOperation(runtime, 'read-content', ['--source', '<source-id>', '--path', '<artifact-or-source-path>']),
      planScaffold: projectPortableCliOperation(runtime, 'plan-scaffold', ['--root', '<explicit-local-workspace-root>', '--handles', '<comma-separated-exact-handles>']),
      schemaGuide: projectPortableCliOperation(runtime, 'schema-guide', ['--schema', '<schema-id>']),
      boundary: 'Choose only relevant reusable content; read the exact source before applying guidance. Plan is read-only and never authorizes apply.'
    }),
    capabilities: catalog.capabilities,
    boundary: catalog.boundary
  });
}

export function formatCatalogHuman(result = {}) {
  const lines = [
    'Tiinex Reusable Content',
    '',
    `State: ${result.status || 'unknown'}`,
    `Sources: ${result.discovery?.sources || 0}`,
    `Entries: ${result.entries?.entries?.length || 0}`,
    `Processes: ${result.processes?.processes?.length || 0}`,
    `Documentation: ${result.documentation?.entries?.length || 0}`,
    `Scaffolds: ${result.scaffolds?.scaffolds?.length || 0}`,
    `Schemas: ${result.schemas?.total || 0}${result.schemas?.state ? ` (${result.schemas.state})` : ''}`
  ];
  if (result.sources?.length) {
    lines.push('', 'Content sources:');
    for (const source of result.sources) lines.push(`- ${source.id}${source.package?.version ? ` ${source.package.version}` : ''}`);
  }
  if (result.entries?.entries?.length) {
    lines.push('', 'Entries:');
    for (const entry of result.entries.entries) lines.push(`- ${entry.label || entry.id} [${entry.schemaId}] — ${entry.sourceId}`);
  }
  if (result.processes?.processes?.length) {
    lines.push('', 'Processes:');
    for (const process of result.processes.processes) lines.push(`- ${process.title || process.artifactPath} — ${process.sourceId}`);
  }
  if (result.documentation?.entries?.length) {
    lines.push('', 'Documentation (read a selected guide by source and path):');
    for (const item of result.documentation.entries) lines.push(`- ${item.title} — ${item.sourceId} :: ${item.sourcePath}`);
    lines.push('Use read-content --source <source-id> --path <source-path> to retrieve exact qualified transport bytes.');
  }
  if (result.schemas?.entries?.length) {
    lines.push('', 'Available schema contracts (discoverability only):');
    for (const schema of result.schemas.entries) lines.push(`- ${schema.schemaId} — ${schema.label}${schema.summary ? `: ${schema.summary}` : ''}`);
  }
  if (result.scaffolds?.scaffolds?.length) {
    lines.push('', 'Scaffolds:');
    for (const scaffold of result.scaffolds.scaffolds) lines.push(`- ${scaffold.handle}${scaffold.version ? ` ${scaffold.version}` : ''}${scaffold.purpose ? `: ${scaffold.purpose}` : ''} — ${scaffold.sourceId}`);
  }
  lines.push('', 'Discovery only: availability does not imply applicability or mutation authority.');
  return lines.join('\n');
}

// Documentation is maintained source material, not an authoritative schema registry.
// Cataloguing it never grants an Entry, Role, Process, or work assignment.
export function projectPortableDocumentationCatalog(contentSources = []) {
  const entries = [];
  for (const source of contentSources) {
    for (const item of source.entries || []) {
      if (item.surface !== 'documentation' || !/\.trace\.md$/i.test(item.sourcePath)) continue;
      const raw = new TextDecoder('utf-8', { fatal: true }).decode(item.data);
      const body = raw.includes('\n---\n') ? raw.split('\n---\n', 2)[1] : raw;
      const title = body.match(/^# (.+)$/m)?.[1] || item.sourcePath.split('/').pop();
      entries.push(Object.freeze({ sourceId: source.source.id, sourcePath: item.sourcePath, title,
        sha256: item.sha256, bytes: item.bytes, sourceQualification: 'selected-content-source-exact-bytes-not-semantic-acceptance' }));
    }
  }
  entries.sort((a,b) => a.sourceId.localeCompare(b.sourceId) || a.sourcePath.localeCompare(b.sourcePath));
  return Object.freeze({ entries: Object.freeze(entries), boundary: 'Read a selected exact source document when relevant. Documentation describes when and why; actual schema/companion sources define validity. Presence does not grant authority.' });
}

export function readCatalogContent(contentSources, sourceId, sourcePath) {
  return readPortableSelectedContent({ contentSources, sourceId, sourcePath });
}
