import { discoverBundledTiinexContentSources } from '../node/bootstrapContent.discovery.js';
import { projectPortableEntryCatalog } from '../../entry/entry.catalog.js';
import { projectPortableProcessCatalog } from '../../process/process.catalog.js';
import { projectPortableScaffoldCatalog } from '../../../../scaffolds/scaffold.catalog.js';
import { SCAFFOLD_PLAN_SCHEMA_ID } from '../../../../scaffolds/scaffold.plan.js';
import { SCAFFOLD_COMPOSITE_PLAN_SCHEMA_ID } from '../../../../scaffolds/scaffold.compose.js';
import { schemaRegistry } from '../../../../schemas/registry.js';
import { readPortableSelectedContent } from '../../content/contentSource.read.js';
import { discoverGuidanceSections, readExactBodySection } from '../../content/contentSource.sections.js';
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
  if (parsed?.flags?.view === 'entries') return projectEntrySelection(parsed, runtime, contentSources, discovery);
  if (parsed?.flags?.view === 'guidance') return projectGuidanceSelection(parsed, runtime, contentSources, discovery);
  const schemaRuntime = runtime?.runtimeInitialization?.schemaRuntime || null;
  const schemaQuery = String(parsed?.flags?.query || '').trim().toLowerCase();
  const schemaEntries = catalogSchemaEntries(schemaRuntime);
  const schemaMatches = schemaQuery ? schemaEntries.filter((entry) => [entry.schemaId,entry.label,entry.summary].some((value) => value.toLowerCase().includes(schemaQuery))) : schemaEntries;
  // Focus the existing registry projection before enumerating unrelated Entry,
  // Process, Scaffold and documentation catalogs. No second schema resolver.
  if (parsed?.flags?.view !== undefined || parsed?.flags?.['schema-ids'] !== undefined) return projectSchemaSelection(parsed, runtime, schemaRuntime, schemaEntries, schemaMatches);
  const entries = projectPortableEntryCatalog({ contentSources });
  const processes = projectPortableProcessCatalog({ contentSources });
  const documentation = projectPortableDocumentationCatalog(contentSources);
  const scaffolds = projectPortableScaffoldCatalog({ contentSources });
  const counts = reusableCatalogCounts({ entries, processes, documentation, scaffolds });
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
    entries: Object.freeze({ ...entries, ...counts.entries }),
    processes: Object.freeze({ ...processes, ...counts.processes }),
    documentation: Object.freeze({ ...documentation, ...counts.documentation }),
    scaffolds: Object.freeze({ ...scaffolds, ...counts.scaffolds }),
    methodSelection: METHOD_SELECTION_NAVIGATION,
    schemas,
    capabilities: Object.freeze({
      scaffoldCatalog: true,
      scaffoldPlanSchema: SCAFFOLD_PLAN_SCHEMA_ID,
      scaffoldCompositePlanSchema: SCAFFOLD_COMPOSITE_PLAN_SCHEMA_ID
    }),
    boundary: 'Read-only projection of exact reusable content selected by this runtime, including bundled, installed, or explicitly supplied qualified content sources. Schema labels and summaries aid discovery but are not normative contracts; read schema-guide and qualified schema/companion material before authoring. Catalog presence does not create applicability, Entry occurrence, Role/work authority, target binding, acceptance, or mutation authority.'
  });
  return parsed?.flags?.brief === true ? projectBriefCatalog(result, runtime, schemaQuery, contentSources, parsed.flags) : result;
}

// A focused discovery view of the existing exact Entry catalog, not a second
// selection or applicability resolver. No unrelated Process/schema scan.
function projectEntrySelection(parsed, runtime, contentSources, discovery) {
  const flags=parsed.flags || {};
  const schema='tiinex.portable.reusable-content-catalog.v1';
  const reject=(reason)=>({schema,projection:'entry-selection',status:'blocked',reason});
  const allowed=new Set(['view','entry-kind','query','json','compact','brief','content-sources','content-roots']);
  if (Object.keys(flags).some(k=>!allowed.has(k)) || (parsed.positionals||[]).length || (parsed.repeatedFlags||[]).length || ['json','compact','brief'].some(k=>flags[k]!==undefined&&flags[k]!==true)) return reject('entry-selection-arguments-invalid');
  const kind=flags['entry-kind'] || 'all';
  if (!['all','purpose','target'].includes(kind) || (flags.query!==undefined && typeof flags.query !== 'string')) return reject('entry-selection-selector-invalid');
  const catalog=projectPortableEntryCatalog({contentSources});
  const query=String(flags.query || '').trim().toLowerCase();
  const all=catalog.entries || [];
  const matches=all.filter(item=>(kind==='all'||item.entryKind===kind)&&(!query||[item.label,item.canonicalIdentifier,item.summary,item.artifactPath,item.target?.host,item.target?.provider,item.target?.handle].some(v=>String(v||'').toLowerCase().includes(query))));
  return Object.freeze({schema,projection:'entry-selection',status: discovery?.status==='ready'&&catalog.status==='ready'?'ready':'blocked',kind,query,total:all.length,matching:matches.length,
    entries:Object.freeze(matches.map(item=>Object.freeze({entryKind:item.entryKind,label:item.label,canonicalIdentifier:item.canonicalIdentifier,summary:item.summary,sourceId:item.sourceId,artifactPath:item.artifactPath,readQualified:item.readQualified,...(item.target?{target:Object.freeze({host:item.target.host,provider:item.target.provider,handle:item.target.handle,kind:item.target.kind})}:{})}))),
    findings:catalog.findings || [],navigation:Object.freeze({readExact:projectPortableCliOperation(runtime,'read-content',['--source','<source-id>','--path','<artifact-path>'])}),boundary:'Qualified Entry candidates from the selected runtime only. Choose purpose by actual goal and context; Target by observed host, not recipient label. Read exact applicable methods and grounding material. No selection, applicability, occurrence or authority inferred.'});
}

// A focused continuation of the same lexical catalog query, useful at a
// decision point when the applicable Entry/Target may already be known. An
// explicit scope narrows discovery only; it is not a Role/Entry invocation.
function projectGuidanceSelection(parsed, runtime, contentSources, discovery) {
  const flags=parsed.flags||{};
  const schema='tiinex.portable.reusable-content-catalog.v1';
  const reject=reason=>({schema,projection:'guidance-selection',status:'blocked',reason});
  const allowed=new Set(['view','query','source','path','json','compact','brief','content-sources','content-roots']);
  if (Object.keys(flags).some(k=>!allowed.has(k)) || (parsed.positionals||[]).length || (parsed.repeatedFlags||[]).length || ['json','compact','brief'].some(k=>flags[k]!==undefined&&flags[k]!==true) || typeof flags.query !== 'string' || !flags.query.trim() || flags.query.length>256) return reject('guidance-selection-arguments-invalid');
  for(const key of ['source','path']) if(flags[key]!==undefined && (typeof flags[key]!=='string'||!flags[key].trim())) return reject('guidance-selection-scope-invalid');
  if(flags.path!==undefined && flags.source===undefined) return reject('guidance-selection-scope-invalid');
  if(discovery?.status!=='ready') return reject('selected-runtime-content-unavailable');
  const entries=projectPortableEntryCatalog({contentSources});
  const processes=projectPortableProcessCatalog({contentSources});
  const documentation=projectPortableDocumentationCatalog(contentSources);
  const candidates=[...(entries.entries||[]).filter(item=>item.readQualified),...(processes.processes||[]).filter(item=>item.readQualified),...documentation.entries]
    .filter(item=>(!flags.source||item.sourceId===flags.source)&&(!flags.path||(item.artifactPath||item.sourcePath)===flags.path));
  if(flags.source!==undefined&&!candidates.length) return reject('scope-not-in-reusable-catalog');
  const result=discoverGuidanceSections({contentSources,candidates,query:flags.query});
  return Object.freeze({schema,projection:'guidance-selection',status:'ready',scope:{sourceId:flags.source||null,sourcePath:flags.path||null},catalogQualification:{entries:entries.status,processes:processes.status},guidance:projectGuidanceReads(result,runtime,flags)});
}
function projectGuidanceReads(guidance,runtime,flags={}) {
  return Object.freeze({...guidance,matches:Object.freeze(guidance.matches.map(hit=>{
    const args=['--source',hit.sourceId,'--path',hit.sourcePath,'--expected-sha256',hit.sourceSha256];
    if(hit.readMode==='section') args.push('--section',hit.section);
    // Keep an explicitly selected composition available to the follow-up read.
    for(const key of ['content-sources','content-roots']) if(flags[key]!==undefined) args.push('--'+key,String(flags[key]));
    return Object.freeze({...hit,read:projectPortableCliOperation(runtime,'read-content',args).invocation});
  }))});
}

function catalogSchemaEntries(schemaRuntime) {
  const visibleModules = schemaRuntime?.status === 'ready' || schemaRuntime?.status === 'degraded' ? schemaRegistry.modules : [];
  return visibleModules.map((module) => Object.freeze({
    schemaId: String(module.id || ''), label: String(module.label || module.id || ''), summary: String(module.summary || ''),
    parentSchemaId: String(module.parentSchemaId || ''), sourcePath: String(module.binding?.sourcePath || ''),
    discoverability: 'selected-runtime-schema-not-applicability'
  })).filter((entry) => entry.schemaId).sort((a,b) => a.schemaId.localeCompare(b.schemaId));
}

function projectSchemaSelection(parsed, runtime, schemaRuntime, schemaEntries, schemaMatches) {
  const flags=parsed.flags || {};
  const schema='tiinex.portable.reusable-content-catalog.v1';
  const reject=(reason,detail='')=>({schema,projection:'schema-selection',status:'blocked',reason,detail});
  const allowed=new Set(['view','schema-ids','query','json','compact','brief','content-sources','content-roots']);
  if (flags.view!=='schemas' || Object.keys(flags).some(k=>!allowed.has(k)) || (parsed.positionals||[]).length || (parsed.repeatedFlags||[]).length || ['json','compact','brief'].some(k=>flags[k]!==undefined&&flags[k]!==true)) return reject('schema-selection-arguments-invalid');
  const idValue=flags['schema-ids'];const queryValue=flags.query;
  if ((idValue===undefined)===(queryValue===undefined)) return reject('schema-selection-one-selector-required','Use --schema-ids <id,...> OR --query <term>.');
  let requested=[], entries=[];
  if(idValue!==undefined) {
    if(typeof idValue!=='string') return reject('schema-selection-ids-invalid');
    requested=idValue.split(',').map(s=>s.trim());
    if(!requested.length || requested.length>12 || new Set(requested).size!==requested.length || requested.some(s=>!s||s.length>200||/[\s\x00-\x1f]/.test(s))) return reject('schema-selection-ids-invalid','Use one to twelve distinct exact schema IDs.');
    const byId=new Map(schemaEntries.map(e=>[e.schemaId,e])); entries=requested.map(id=>byId.get(id)).filter(Boolean);
  } else {
    if(typeof queryValue!=='string'||!queryValue.trim()||queryValue.trim().length>256) return reject('schema-selection-query-invalid');
    entries=schemaMatches;
  }
  if(!['ready','degraded'].includes(schemaRuntime?.status)) return reject('schema-selection-runtime-unavailable','Initialize a qualified selected schema runtime.');
  const missing=requested.filter(id=>!entries.some(e=>e.schemaId===id));
  const shown=entries.slice(0,20);
  const guideArgs=['--schema','<selected-schema-id>','--task','create','--brief'];
  // Preserve explicit runtime content selection, not just registry labels.
  for(const key of ['content-sources','content-roots']) if(flags[key]!==undefined) guideArgs.push('--'+key,String(flags[key]));
  return {schema,projection:'schema-selection',status:missing.length?'blocked':schemaRuntime.status==='degraded'?'ready-with-degraded-schema-runtime':'ready',
    ...(missing.length?{reason:'requested-schema-unavailable'}:{}),
    schemas:{state:schemaRuntime.status,total:schemaRuntime.schemas?.total||schemaEntries.length,matching:entries.length,shown:shown.length,omitted:entries.length-shown.length,requested,missing,entries:shown},
    navigation:{schemaGuide:{invocation:projectPortableCliOperation(runtime,'schema-guide',guideArgs).invocation},narrowQuery:entries.length>shown.length?'Narrow the query or select exact IDs. Full existing catalog remains available.':null},
    boundary:'Selected-runtime registry labels, summaries, declared parent IDs and schema source paths only. Explicit IDs are compared without ranking; a query is a bounded substring filter. Missing IDs do not establish global absence; no applicability, semantic choice, historical equivalence, authority or creation qualification is inferred. Read the actual selected creation contract before authoring.'};
}

// Counts describe the complete read-qualified catalog projection, not the
// number displayed by a query/brief view, and never imply applicability.
const METHOD_SELECTION_NAVIGATION = Object.freeze({
  purposeKind: 'purpose',
  targetKind: 'target',
  boundary: 'Consider purpose (actual goal and qualified context) and Target (observed host) as separate, complementary method choices. Read exact applicable material for both before substantive work. Explicit and independently discovered choices use the same qualified guidance; preserve choice origin, unresolved material and authority boundaries. A catalog or count is not a selection or invocation.'
});
function reusableCatalogCounts(catalog = {}) {
  const entries = catalog.entries?.entries || [];
  const processes = catalog.processes?.processes || [];
  const purpose = entries.filter(item => item.entryKind === 'purpose').length;
  const target = entries.filter(item => item.entryKind === 'target').length;
  return {
    entries: { total: entries.length, kinds: Object.freeze({ purpose, target, other: entries.length - purpose - target }) },
    processes: { total: processes.length, roots: processes.filter(item => item.schemaId === 'tiinex.process.v1').length },
    documentation: { total: (catalog.documentation?.entries || []).length },
    scaffolds: { total: (catalog.scaffolds?.scaffolds || []).length }
  };
}

// Keep the full existing catalog contract available for integrations. The brief
// view is a navigation projection, never a second resolver or a currentness oracle.
export function projectBriefCatalog(catalog = {}, runtime = {}, query = '', contentSources = runtime.contentSources || [], flags = {}) {
  const q = String(query || '').trim().toLowerCase();
  const matches = (...values) => !q || values.some(value => String(value || '').toLowerCase().includes(q));
  const coord = item => Object.freeze({ sourceId: item.sourceId, artifactPath: item.artifactPath });
  const counts = reusableCatalogCounts(catalog);
  const allEntries = catalog.entries?.entries || [];
  const allProcesses = catalog.processes?.processes || [];
  const roots = allProcesses.filter(item => item.schemaId === 'tiinex.process.v1');
  const allScaffolds = catalog.scaffolds?.scaffolds || [];
  const allDocs = catalog.documentation?.entries || [];
  const guidance = q && contentSources.length ? discoverGuidanceSections({ contentSources, query: q, candidates: [...allEntries.filter(item => item.readQualified), ...allProcesses.filter(item => item.readQualified), ...allDocs] }) : null;
  const process = item => Object.freeze({ ...coord(item), schemaId: item.schemaId, title: item.title, summary: item.summary, sha256: item.sha256, selection: 'read-qualified-candidate-not-currentness', ...(item.schemaId === 'tiinex.process.v1' ? { relatedQuery: String(item.artifactPath || '').replace(/[^/]+$/, ''), relatedQueryBoundary: 'Directory-based discovery hint only, not a Parent or executable topology claim.' } : {}) });
  return Object.freeze({
    schema: catalog.schema,
    projection: 'brief-navigation',
    status: catalog.status,
    query: q,
    discovery: catalog.discovery,
    sources: catalog.sources,
    entries: Object.freeze({ status: catalog.entries?.status, reasonCode: catalog.entries?.reasonCode || '', ...counts.entries, entries: Object.freeze(allEntries.filter(item => matches(item.label, item.canonicalIdentifier, item.summary, item.artifactPath)).map(item => Object.freeze({ ...coord(item), canonicalIdentifier: item.canonicalIdentifier, entryKind: item.entryKind, schemaId: item.schemaId, label: item.label, summary: item.summary, readQualified: item.readQualified }))) }),
    processes: Object.freeze({ status: catalog.processes?.status, ...counts.processes, processes: Object.freeze(roots.filter(item => matches(item.title, item.summary, item.artifactPath)).map(process)), relatedMatches: Object.freeze(q ? allProcesses.filter(item => item.schemaId !== 'tiinex.process.v1' && matches(item.title, item.summary, item.artifactPath)).map(process) : []), boundary: 'Root and matching position discovery only. Historical positions may coexist; read exact relevant sources and qualify lineage, invocation and applicability. Parent and path are not executable order.' }),
    scaffolds: Object.freeze({ status: catalog.scaffolds?.status, ...counts.scaffolds, scaffolds: Object.freeze(allScaffolds.filter(item => matches(item.handle, item.name, item.purpose, item.artifactPath)).map(item => Object.freeze({ ...coord(item), handle: item.handle, name: item.name, purpose: item.purpose, targetKind: item.targetKind, sha256: item.sha256, readQualified: item.readQualified }))) }),
    documentation: Object.freeze({ ...counts.documentation, entries: Object.freeze(q ? allDocs.filter(item => matches(item.title, item.sourcePath)).map(item => Object.freeze({ sourceId: item.sourceId, sourcePath: item.sourcePath, title: item.title, sha256: item.sha256 })) : []) }),
    schemas: Object.freeze({ state: catalog.schemas?.state, total: catalog.schemas?.total || 0, matching: q ? catalog.schemas?.matching || 0 : null, entries: Object.freeze(q ? catalog.schemas?.entries || [] : []) }),
    ...(guidance ? { guidance: projectGuidanceReads(guidance,runtime,flags) } : {}),
    methodSelection: METHOD_SELECTION_NAVIGATION,
    findings: Object.freeze([...(catalog.entries?.findings || []), ...(catalog.processes?.findings || []), ...(catalog.scaffolds?.findings || [])]),
    navigation: Object.freeze({
      search: projectPortableCliOperation(runtime, 'catalog', ['--brief', '--json', '--query', '<term>']),
      fullCatalog: projectPortableCliOperation(runtime, 'catalog', ['--json']),
      readExact: projectPortableCliOperation(runtime, 'read-content', ['--source', '<source-id>', '--path', '<artifact-or-source-path>']),
      planScaffold: projectPortableCliOperation(runtime, 'plan-scaffold', ['--root', '<explicit-local-workspace-root>', '--handles', '<comma-separated-exact-handles>']),
      schemaGuide: projectPortableCliOperation(runtime, 'schema-guide', ['--schema', '<schema-id>', '--task', 'create', '--brief']),
      boundary: 'Choose only relevant reusable content; read the exact source before applying guidance. Plan is read-only and never authorizes apply.'
    }),
    capabilities: catalog.capabilities,
    boundary: catalog.boundary
  });
}

export function formatCatalogHuman(result = {}) {
  if (result.projection==='guidance-selection') {
    const g=result.guidance||{};
    return ['Tiinex reusable guidance',`State: ${result.status}${result.reason?' ('+result.reason+')':''}`,`Matching: ${g.matching||0}; shown: ${g.shown||0}; omitted: ${g.omitted||0}`,...(g.matches||[]).map(hit=>`- ${hit.sourceId} :: ${hit.sourcePath} — ${hit.section}`),g.boundary||''].filter(Boolean).join('\n');
  }
  if (result.projection==='schema-selection') {
    const selected=result.schemas||{};
    return ['Tiinex schema selection',`State: ${result.status}${result.reason?' ('+result.reason+')':''}`,result.detail||'',`Matching: ${selected.matching||0}; shown: ${selected.shown||0}; omitted: ${selected.omitted||0}`,...(selected.entries||[]).map(s=>`- ${s.schemaId} — ${s.label}: ${s.summary} (Parent: ${s.parentSchemaId||'none'})`),...(selected.missing||[]).map(id=>`- Missing: ${id}`),result.boundary||''].filter(Boolean).join('\n');
  }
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
  if (result.guidance?.matches?.length) {
    lines.push('', 'Matching guidance sections (lexical discovery only):', ...result.guidance.matches.map(hit => `- ${hit.sourceId} :: ${hit.sourcePath} — ${hit.section}`));
    lines.push(`Showing ${result.guidance.shown} of ${result.guidance.matching}; use JSON for exact version-bound read invocations.`);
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

export function readCatalogContent(contentSources, sourceId, sourcePath, options = {}) {
  const read = readPortableSelectedContent({ contentSources, sourceId, sourcePath });
  if (read.status !== 'ready') return read;
  const { section, expectedSha256 } = options;
  if (section !== undefined && (typeof section !== 'string' || !section.trim() || !/^[a-f0-9]{64}$/.test(expectedSha256 || ''))) return { status: 'blocked', reasonCode: 'section-and-exact-source-digest-required' };
  if (expectedSha256 !== undefined && read.sha256 !== expectedSha256) return { status: 'blocked', reasonCode: 'source-digest-mismatch', sourceId, sourcePath, expectedSha256, observedSha256: read.sha256 };
  if (section === undefined) return read;
  const selected = readExactBodySection(read, section, expectedSha256);
  if (selected.reason) return { status: 'blocked', reasonCode: selected.reason, sourceId, sourcePath, sha256: read.sha256, section };
  const { content, ...identity } = read;
  return Object.freeze({ ...identity, projection: 'exact-body-section', section, ...selected,
    boundary: 'A complete selected body section, not the entire artifact; source bytes identified by SHA-256, excerpt normalized as declared. Read full source if context matters. No applicability, authority or semantic readiness inferred.' });
}
