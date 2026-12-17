import { packageAssetBytes, packageFileByteView, sha256Hex, utf8Bytes } from './package.bytes.js';
import { matchesMaterialBytes, readMaterialBytes } from '../material/material.bytes.js';
import { buildRecordLogicalPathMap, recordLogicalPathFromMap } from '../workspaces/workspace.recordPaths.js';
import { resolveTransportPlan } from '../sources/transport.levels.js';
import { isWorkspaceRecord } from '../actions/record.actions.js';
export const TREE_EXPORT_BUNDLE_SCHEMA_ID = 'tiinex.export.tree.bundle.v1';

export function buildWorkspaceTreeExportBundle(workspace = {}, input = {}) {
  const records = Array.isArray(input.records) ? input.records : (Array.isArray(workspace.records) ? workspace.records : []);
  const assets = Array.isArray(input.assets) ? input.assets : (Array.isArray(workspace.assets) ? workspace.assets : []);
  const includeAssets = input.includeAssets !== false;
  const includeWorkspaceEntries = input.includeWorkspaceEntries !== false;
  const builtAt = typeof input.clock === 'function' ? input.clock() : (input.builtAt || new Date().toISOString());
  const transport = resolveTransportPlan(input.sourceConfig || workspace.sourceConfig || {}, 'local-download', { defaultLevel: 'TL0', allowFallback: false });
  const findings = [];
  const files = [];
  const recordPathMap = buildRecordLogicalPathMap(records);

  if (includeWorkspaceEntries) {
    for (const entry of collectWorkspaceTreeEntries(workspace, input, records, findings)) {
      const file = treeFileForWorkspaceEntry(entry, findings, input.materialReader);
      if (file) files.push(file);
    }
  }

  for (const record of records) {
    if (isWorkspaceRecord(record)) continue;
    const file = treeFileForRecord(record, findings, recordPathMap, input.materialReader);
    if (file) files.push(file);
  }
  if (includeAssets) {
    for (const asset of assets) {
      const file = treeFileForAsset(asset, findings, input.materialReader);
      if (file) files.push(file);
    }
  }

  const unique = uniqueFiles(files, findings);
  const counts = Object.freeze({
    files: unique.length,
    records: unique.filter((file) => file.kind === 'artifact-markdown').length,
    workspaceEntries: unique.filter((file) => file.kind === 'workspace-markdown').length,
    assets: unique.filter((file) => file.kind === 'asset-content').length,
    skippedRecords: findings.filter((finding) => finding.code === 'export.tree.record.content-missing').length,
    skippedAssets: findings.filter((finding) => finding.code === 'export.tree.asset.content-unavailable').length,
    warnings: findings.filter((finding) => finding.severity === 'warning').length,
    errors: findings.filter((finding) => finding.severity === 'error').length,
    findings: findings.length
  });
  const status = counts.errors ? 'blocked' : counts.warnings ? 'degraded' : 'ready';

  return deepFreeze({
    schema: TREE_EXPORT_BUNDLE_SCHEMA_ID,
    exportType: 'tree',
    transportLevel: transport.selectedLevel,
    builtAt,
    status,
    boundary: 'Ordinary local download tree export. File paths mirror the logical Tiinex tree; no package envelope, receipts, source mutation, remote fetch, or provenance inference is included.',
    packageEnvelope: false,
    sourceMutation: false,
    remoteFetch: false,
    transport,
    counts,
    files: unique,
    findings
  });
}

export function inspectTreeExportBundle(bundle = {}) {
  const files = Array.isArray(bundle.files) ? bundle.files : [];
  const findings = [];
  if (bundle.schema !== TREE_EXPORT_BUNDLE_SCHEMA_ID) findings.push(treeFinding('error', 'export.tree.schema.invalid', 'Tree export bundle schema is invalid.'));
  if (bundle.packageEnvelope === true || files.some((file) => String(file.path || '').startsWith('tiinex.package/'))) {
    findings.push(treeFinding('error', 'export.tree.package-envelope.detected', 'Ordinary tree export must not contain package envelope control files.'));
  }
  const seen = new Set();
  for (const file of files) {
    const path = normalizeTreePath(file.path || '', { preserveFilename: true });
    if (!path || path !== file.path) findings.push(treeFinding('error', 'export.tree.file.path-invalid', 'Tree export file has an invalid path.', { path: file.path || '' }));
    if (path && seen.has(path)) findings.push(treeFinding('error', 'export.tree.file.path-duplicate', 'Tree export file path is duplicated.', { path }));
    seen.add(path);
    if (file.sha256 && (file.bytes !== packageFileByteView(file).byteLength || file.sha256 !== sha256Hex(packageFileByteView(file)))) findings.push(treeFinding('error', 'export.tree.file.bytes-mismatch', 'Tree file bytes no longer match their export representation.', { path }));
    if (isPackageEnvelopePath(path)) findings.push(treeFinding('error', 'export.tree.package-prefix.visible', 'Tree export path still contains a package envelope prefix.', { path }));
  }
  return Object.freeze({
    schema: 'tiinex.export.tree.bundle.inspection.v1',
    status: findings.some((finding) => finding.severity === 'error') ? 'invalid' : findings.some((finding) => finding.severity === 'warning') ? 'degraded' : 'valid',
    counts: Object.freeze({ files: files.length, findings: findings.length, errors: findings.filter((finding) => finding.severity === 'error').length, warnings: findings.filter((finding) => finding.severity === 'warning').length }),
    findings: Object.freeze(findings)
  });
}


function collectWorkspaceTreeEntries(workspace = {}, input = {}, records = [], findings = []) {
  const entries = [];
  const seen = new Set();
  const push = (entry = {}, role = 'workspace') => {
    const markdown = textContent(entry, ['markdown', 'workspaceMarkdown', 'content']);
    const sourcePath = entry.path || entry.logicalPath || entry.name;
    if (markdown === null && !entry.rawMaterial && !sourcePath) return;
    const path = entry.rawMaterial && sourcePath ? normalizeTreePath(sourcePath, { preserveFilename: true }) : normalizeWorkspaceEntryPath(sourcePath || `${slugPart(entry.title || workspace.title || workspace.name || 'workspace')}.workspace.md`);
    if (!path) { findings.push(treeFinding('error', 'export.tree.workspace.path-missing', 'Workspace entry has an unsafe path.', { path: sourcePath || '' })); return; }
    // The same Workspace descriptor may occur through several UI projections.
    // Distinct exact names or different raw identities must not disappear.
    const key = JSON.stringify([path, entry.rawMaterial?.sha256 || '', markdown]);
    if (seen.has(key)) return;
    seen.add(key);
    reportPathTransformation(sourcePath, path, findings);
    entries.push(Object.assign({}, entry, { path, markdown, workspaceEntryRole: role }));
  };

  if (input.workspaceEntry) push(input.workspaceEntry, input.workspaceEntry.workspaceEntryRole || 'current-workspace');
  const importPath = workspace.workspaceImport?.path || '';
  const importMarkdown = textContent(workspace, ['workspaceMarkdown']) ?? textContent(workspace.workspaceImport || {}, ['markdown']);
  if (importPath || importMarkdown) push({ path: importPath, markdown: importMarkdown, rawMaterial: workspace.workspaceImport?.rawMaterial, cacheState: workspace.workspaceImport?.cacheState, materialAvailability: workspace.workspaceImport?.materialAvailability, title: workspace.title || workspace.name || '' }, 'current-workspace');
  for (const record of Array.isArray(records) ? records : []) {
    if (!isWorkspaceRecord(record)) continue;
    push({ ...record, path: record.path || record.sourcePath || '', markdown: textContent(record, ['markdown', 'content']), title: record.title || '', id: record.id || '', source: record.source || {}, boundary: record.boundary || '' }, 'workspace-artifact-record');
  }
  for (const entry of Array.isArray(workspace.workspaceMergedEntries) ? workspace.workspaceMergedEntries : []) push(entry, 'merged-workspace');
  // Compatibility-only: old checkpoints/packages may still contain candidate objects.
  for (const entry of Array.isArray(workspace.workspaceMergeCandidates) ? workspace.workspaceMergeCandidates : []) push(entry, 'legacy-workspace-candidate');
  return entries;
}

function treeFileForWorkspaceEntry(entry = {}, findings = [], reader) {
  const path = entry.rawMaterial ? normalizeTreePath(entry.path || entry.name || 'workspace.workspace.md', { preserveFilename: true }) : normalizeWorkspaceEntryPath(entry.path || entry.name || 'workspace.workspace.md');
  const content = textContent(entry, ['markdown', 'workspaceMarkdown', 'content']);
  if (!path) {
    findings.push(treeFinding('error', 'export.tree.workspace.path-missing', 'Workspace entry cannot be exported without a safe logical path.', { workspaceEntryId: entry.id || '' }));
    return null;
  }
  if (isPackageEnvelopePath(path)) {
    findings.push(treeFinding('error', 'export.tree.workspace.package-path-refused', 'Workspace entry resolved to a package envelope path; ordinary tree export requires logical workspace paths.', { workspaceEntryId: entry.id || '', path }));
    return null;
  }
  return makeMaterialTextFile(path, 'workspace-markdown', entry, content, reader, findings, 'export.tree.workspace.content-missing', {
    workspaceEntryId: entry.id || '',
    title: entry.title || '',
    sourceBoundary: entry.source?.boundary || entry.boundary || '',
    presentationPath: path,
    workspaceEntryRole: entry.workspaceEntryRole || 'workspace'
  });
}

function normalizeWorkspaceEntryPath(path = '') {
  const clean = normalizeTreePath(path || 'workspace.workspace.md');
  if (!clean) return '';
  if (/\.workspace\.md$/i.test(clean)) return clean;
  return clean.replace(/(?:\.md|\.markdown)?$/i, '.workspace.md');
}

function treeFileForRecord(record = {}, findings = [], recordPathMap = null, reader) {
  const mapped = recordLogicalPathFromMap(record, recordPathMap);
  // Imported/collected material paths are already local names, not URL
  // locators. Do not feed literal # or whitespace through URL projection.
  const logicalPath = record.rawMaterial && record.path && !record.logicalPath && !record.treePath && !record.displayPath ? record.path : mapped;
  const sourcePath = logicalPath || record.name || record.title || 'artifact.md';
  const path = normalizeTreePath(sourcePath, { preserveFilename: Boolean(record.rawMaterial) });
  reportPathTransformation(sourcePath, path, findings);
  const content = textContent(record, ['markdown', 'content', 'text']);
  if (!path) {
    findings.push(treeFinding('error', 'export.tree.record.path-missing', 'Record cannot be exported without a safe logical path.', { recordId: record.id || '' }));
    return null;
  }
  if (isPackageEnvelopePath(path)) {
    findings.push(treeFinding('error', 'export.tree.record.package-path-refused', 'Record resolved to a package envelope path; ordinary tree export requires logical material paths.', { recordId: record.id || '', path, logicalPath }));
    return null;
  }
  return makeMaterialTextFile(path, 'artifact-markdown', record, content, reader, findings, 'export.tree.record.content-missing', {
    recordId: record.id || '',
    title: record.title || '',
    sourceBoundary: record.source?.boundary || record.boundary || '',
    provenancePath: record.sourcePath || record.sourceTarget?.sourceArtifactPath || record.snapshot?.sourceArtifactPath || '',
    presentationPath: path,
    logicalPath
  });
}

function treeFileForAsset(asset = {}, findings = [], reader) {
  const sourcePath = asset.path || asset.name || 'asset';
  const path = normalizeTreePath(sourcePath, { preserveFilename: true });
  reportPathTransformation(sourcePath, path, findings);
  if (!path) {
    findings.push(treeFinding('error', 'export.tree.asset.path-missing', 'Asset cannot be exported without a safe logical path.', { assetId: asset.id || '' }));
    return null;
  }
  const extra = {
    assetId: asset.id || '',
    title: asset.title || asset.name || '',
    mediaType: asset.type || asset.mediaType || asset.mimeType || 'application/octet-stream',
    presentationPath: path
  };
  let reason = 'unavailable';
  const projection = packageAssetBytes(asset);
  if (asset.rawMaterial) {
    // A preview may happen to be an exact representation. Only its actual
    // bytes matching the original reference establishes that fact.
    if (projection.representation !== 'unavailable' && matchesMaterialBytes(asset.rawMaterial, projection.bytes)) {
      return makeByteFile(path, 'asset-content', projection.bytes, extra);
    }
    const acquired = readMaterialBytes(asset.rawMaterial, reader);
    if (acquired.state === 'available') return makeByteFile(path, 'asset-content', acquired.bytes, extra);
    reason = acquired.state;
  } else if (projection.representation === 'raw-bytes') {
    return makeByteFile(path, 'asset-content', projection.bytes, extra);
  } else if (['utf8-content', 'utf8-text'].includes(projection.representation) && !asset.dataUrl && !asset.previewState && !isIncompleteProjection(asset) && (asset.size == null || asset.size === projection.bytes.byteLength)) {
    // Existing explicitly authored ordinary text is still valid. Legacy
    // preview-only material has no proof of original-byte equivalence.
    return makeTextFile(path, 'asset-content', asset.content ?? asset.text, extra);
  }
  findings.push(treeFinding('warning', 'export.tree.asset.content-unavailable', 'Exact asset bytes are unavailable; preview text is not an original file.', { assetId: asset.id || '', path, reason }));
  return null;
}

function textContent(item, fields) {
  for (const field of fields) if (typeof item[field] === 'string') return item[field];
  return null;
}

function isIncompleteProjection(item) {
  return /truncated|metadata-only/i.test(String(item.cacheState || '')) || item.materialAvailability === 'material-unavailable';
}

function makeMaterialTextFile(path, kind, item, content, reader, findings, missingCode, extra) {
  const reference = item.rawMaterial;
  const incomplete = isIncompleteProjection(item);
  let reason = 'unavailable';
  if (reference) {
    const currentBytes = content === null ? null : utf8Bytes(content);
    // Ordinary UTF-8 needs no storage read when the current representation
    // independently matches the exact imported bytes.
    if (currentBytes && matchesMaterialBytes(reference, currentBytes)) return makeTextFile(path, kind, content, extra);
    const unchanged = currentBytes && sha256Hex(currentBytes) === reference.textSha256;
    if (unchanged || !reference.textSha256 || incomplete || content === null) {
      const acquired = readMaterialBytes(reference, reader);
      if (acquired.state === 'available') return makeByteFile(path, kind, acquired.bytes, extra);
      reason = acquired.state;
    } else {
      // A current edited Markdown representation is not the imported source.
      // Do not resurrect the previous bytes or assert original equivalence.
      return makeTextFile(path, kind, content, extra);
    }
  } else if (content !== null && !incomplete) {
    return makeTextFile(path, kind, content, extra);
  }
  findings.push(treeFinding('warning', missingCode, 'Exact or current text material is unavailable and was omitted from the ordinary tree export.', { ...extra, path, reason }));
  return null;
}

function makeByteFile(path, kind, bytes, extra = {}) {
  // Copy for independent output; typed arrays are not recursively frozen.
  const data = bytes.slice();
  return Object.freeze({ ...extra, path, kind, mediaType: extra.mediaType || 'text/markdown', bytes: data.byteLength, sha256: sha256Hex(data), data });
}

function makeTextFile(path, kind, content, extra = {}) {
  const text = String(content ?? '');
  const data = utf8Bytes(text);
  return Object.freeze(Object.assign({
    path,
    kind,
    mediaType: extra.mediaType || (kind === 'artifact-markdown' || kind === 'workspace-markdown' ? 'text/markdown' : 'application/octet-stream'),
    bytes: data.byteLength,
    content: text
  }, omit(extra, ['mediaType'])));
}

function uniqueFiles(files = [], findings = []) {
  const reserved = new Set(files.map(file => file.path));
  const seen = new Set();
  return files.map((file) => {
    const path = file.path;
    if (!seen.has(path)) {
      seen.add(path);
      return file;
    }
    let next = 1;
    let renamedPath;
    do { renamedPath = addPathSuffix(path, `duplicate-${next++}`); } while (reserved.has(renamedPath) || seen.has(renamedPath));
    seen.add(renamedPath);
    findings.push(treeFinding('warning', 'export.tree.path-deduped', 'Duplicate tree export path was made unique.', { path, renamedPath }));
    return Object.freeze(Object.assign({}, file, { path: renamedPath, presentationPath: renamedPath }));
  });
}

function addPathSuffix(path, suffix) {
  const slash = path.lastIndexOf('/');
  const dot = path.lastIndexOf('.');
  if (dot <= slash) return `${path}.${suffix}`;
  return `${path.slice(0, dot)}.${suffix}${path.slice(dot)}`;
}

export function normalizeTreePath(path = '', options = {}) {
  const input = String(path || '').replace(/\\/g, '/');
  if (!input || input.includes('\0') || input.startsWith('/') || /^[A-Za-z]:/.test(input)) return '';
  const parts = [];
  for (const part of input.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') return '';
    parts.push(part.replace(/[\u0000-\u001f<>:"|?*]/g, '_'));
  }
  const output = parts.join('/');
  if (!output) return '';
  if (options.preserveFilename) return output;
  if (/\.(?:md|markdown|trace\.md|schema\.md|validator\.md|workspace\.md)$/i.test(output)) return output;
  const leaf = output.split('/').filter(Boolean).pop() || '';
  return leaf.includes('.') ? output : `${output}.md`;
}

function reportPathTransformation(sourcePath, path, findings) {
  if (sourcePath && path && String(sourcePath) !== path) findings.push(treeFinding('warning', 'export.tree.path-normalized', 'Tree export path differs from the requested material path.', { originalPath: String(sourcePath), path }));
}

function slugPart(value = '') {
  return String(value || 'workspace').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'workspace';
}

function isPackageEnvelopePath(path = '') {
  const clean = String(path || '').replace(/\\/g, '/').replace(/^\/+/, '');
  return clean === 'artifacts' || clean.startsWith('artifacts/')
    || clean === 'tiinex.package' || clean.startsWith('tiinex.package/')
    || clean === 'workspace-candidates' || clean.startsWith('workspace-candidates/');
}

function omit(value = {}, keys = []) {
  const remove = new Set(keys);
  const out = {};
  for (const [key, item] of Object.entries(value || {})) if (!remove.has(key)) out[key] = item;
  return out;
}

function treeFinding(severity, code, message, extra = {}) {
  return Object.freeze(Object.assign({ severity, code, message }, extra));
}

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const item of Object.values(value)) deepFreeze(item);
  return value;
}
