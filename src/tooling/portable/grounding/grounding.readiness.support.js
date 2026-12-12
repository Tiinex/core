import { posix } from 'node:path';
import { packageFileBytes, sha256Hex } from '../../../export/package.bytes.js';
import { inspectStoredWorkspaceArchive } from '../handoff/workspaceByteProvider.js';
import { decodeUtf8, findFile } from '../handoff/coldStartQualification.shared.js';
import { parseWorkspaceEntrypoints } from '../handoff/workspaceSourceIdentity.js';

const CURRENT_TASK_SCHEMA = 'tiinex.task.v1';
const HANDOFF_PACKAGE_V1_START_PATH_RE = /^\d{3}(?:-\d+)*-1-READ-BEFORE-PROCEEDING\.trace\.md$/;
const MAX_ITEMS = 12;
const BLOCKING_LINEAGE_CODES = new Set([
  'lineage.target.ambiguous',
  'lineage.parent.integrityMismatch',
  'lineage.parent.selfReference',
  'lineage.parent.exactTargetNotLoaded',
  'lineage.target.outOfBoundary',
  'lineage.parent.boundaryBlocked'
]);

export function isRoutedHandoffBundle(bundle = {}) {
  return Array.isArray(bundle?.files) && bundle.files.some((file) => HANDOFF_PACKAGE_V1_START_PATH_RE.test(String(file.path || '')));
}

export function materializeQualifiedWorkspaceSnapshot(bundle, contextAudit, options = {}) {
  const files = [];
  const findings = [];
  for (const workspace of contextAudit?.workspaceMaterializations || []) {
    const workspaceId = String(workspace.workspaceId || '').trim();
    const archivePath = String(workspace.archivePackagePath || '').trim();
    const archiveFile = findFile(bundle, archivePath);
    if (!workspaceId || !archivePath || !archiveFile) {
      findings.push(finding('error', 'portable.grounding.workspace-snapshot.unavailable', 'A qualified Workspace snapshot archive could not be resolved from the carrier.', { workspaceId, archivePath }));
      continue;
    }
    const archive = inspectStoredWorkspaceArchive(packageFileBytes(archiveFile), { ownedBytes: true });
    if (archive.state !== 'qualified') {
      findings.push(finding('error', 'portable.grounding.workspace-snapshot.invalid', 'A carried Workspace snapshot archive is not qualified readable material.', { workspaceId, archivePath }));
      continue;
    }
    const workspaceSource = qualifiedWorkspaceSnapshotSource(archive, workspace, workspaceId);
    for (const entry of archive.entries || []) {
      const innerPath = String(entry.path || '').replace(/\\/g, '/');
      if (!isGroundingArtifactPath(innerPath)) continue;
      if (!options.includeLegacyTopics && /(?:^|\/)\.topics\/development(?:\/|$)/.test(innerPath)) continue;
      const content = decodeUtf8(entry.data || new Uint8Array());
      if (!content) continue;
      files.push(Object.freeze({
        path: `${workspaceId}/${innerPath}`,
        content,
        size: Number(entry.size || (entry.data?.byteLength || 0)),
        sourceMode: 'portable-handoff-workspace-snapshot',
        ...(workspaceSource ? { source: Object.freeze({ ...workspaceSource, path: innerPath }) } : {})
      }));
    }
  }
  return Object.freeze({ files: Object.freeze(files), findings: Object.freeze(findings) });
}


function qualifiedWorkspaceSnapshotSource(archive = {}, workspace = {}, workspaceId = '') {
  const workspacePath = String(workspace.sourceWorkspaceTargetInnerPath || '').replace(/^\/+/, '').replace(/\\/g, '/');
  if (!workspacePath) return null;
  const matches = (archive.entries || []).filter((entry) => String(entry.path || '').replace(/\\/g, '/') === workspacePath);
  if (matches.length !== 1) return null;
  const markdown = decodeUtf8(matches[0].data || new Uint8Array());
  if (!markdown) return null;
  const githubSources = parseWorkspaceEntrypoints(markdown).filter((entry) => String(entry.sourceKind || '').trim().toLowerCase() === 'github-tree' && String(entry.repository || '').trim());
  if (githubSources.length !== 1) return null;
  const source = githubSources[0];
  return Object.freeze({
    id: `carried-workspace:${String(workspaceId || '').trim()}`,
    adapterId: 'github',
    repository: String(source.repository || '').trim(),
    ref: String(source.ref || '').trim(),
    authority: 'qualified-carried-workspace-snapshot',
    remoteFetch: false,
    workspaceId: String(workspaceId || '').trim(),
    workspaceArtifactPath: workspacePath,
    carriageQualification: String(workspace.qualification || '')
  });
}

export function materializeQualifiedDetachedLineage(bundle, contextAudit, options = {}) {
  const files = [];
  const findings = [];
  if (String(contextAudit?.status || '') !== 'ready' || String(contextAudit?.inspections?.parentBoundaryGrounding || '') !== 'qualified-package-v1') return Object.freeze({ files: Object.freeze(files), findings: Object.freeze(findings) });
  for (const material of contextAudit?.lineageMaterializations || []) {
    const workspaceId = String(material.workspaceId || '').trim();
    const innerPath = String(material.workspaceRelativePath || '').replace(/^\/+/, '').replace(/\\/g, '/');
    const archivePath = String(material.archivePackagePath || '').trim();
    const archiveEntry = String(material.archiveEntry || '').trim();
    if (!workspaceId || !innerPath || !archivePath || !archiveEntry) {
      findings.push(finding('error', 'portable.grounding.detached-lineage.binding-incomplete', 'An independently qualified detached Parent-boundary projection lacks its exact Workspace/path/cache binding.', { workspaceId, innerPath, archivePath, archiveEntry, requirementId: String(material.requirementId || '') }));
      continue;
    }
    if (!isGroundingArtifactPath(innerPath)) {
      findings.push(finding('error', 'portable.grounding.detached-lineage.target-kind-invalid', 'Detached Parent-boundary grounding material must target one Tiinex trace/workspace artifact path.', { workspaceId, innerPath, requirementId: String(material.requirementId || '') }));
      continue;
    }
    if (!options.includeLegacyTopics && /(?:^|\/)\.topics\/development(?:\/|$)/.test(innerPath)) continue;
    const archiveFile = findFile(bundle, archivePath);
    if (!archiveFile) {
      findings.push(finding('error', 'portable.grounding.detached-lineage.cache-unavailable', 'Qualified detached Parent-boundary cache archive could not be resolved from the carrier.', { workspaceId, innerPath, archivePath }));
      continue;
    }
    const archive = inspectStoredWorkspaceArchive(packageFileBytes(archiveFile), { ownedBytes: true });
    if (archive.state !== 'qualified') {
      findings.push(finding('error', 'portable.grounding.detached-lineage.cache-invalid', 'Detached Parent-boundary cache archive is not qualified readable material.', { workspaceId, innerPath, archivePath }));
      continue;
    }
    const matches = (archive.entries || []).filter((entry) => String(entry.path || '') === archiveEntry);
    if (matches.length !== 1) {
      findings.push(finding('error', 'portable.grounding.detached-lineage.entry-unresolved', 'Detached Parent-boundary cache binding must resolve exactly one archive entry.', { workspaceId, innerPath, archivePath, archiveEntry, count: matches.length }));
      continue;
    }
    const entry = matches[0];
    const data = packageFileBytes({ data: entry.data });
    const actualSha256 = sha256Hex(data);
    if (Number(material.bytes || 0) !== data.byteLength || String(material.sha256 || '') !== actualSha256) {
      findings.push(finding('error', 'portable.grounding.detached-lineage.entry-identity-mismatch', 'Detached Parent-boundary cache entry bytes diverge from the independently qualified package-v1 binding.', { workspaceId, innerPath, archiveEntry }));
      continue;
    }
    const content = decodeUtf8(data);
    if (!content) {
      findings.push(finding('error', 'portable.grounding.detached-lineage.entry-unreadable', 'Detached Parent-boundary cache entry could not be decoded as grounding Markdown.', { workspaceId, innerPath, archiveEntry }));
      continue;
    }
    files.push(Object.freeze({
      path: `${workspaceId}/${innerPath}`,
      content,
      size: data.byteLength,
      sourceMode: 'portable-handoff-qualified-parent-boundary-cache',
      locator: Object.freeze({
        workspaceId,
        workspaceRelativePath: innerPath,
        archivePackagePath: archivePath,
        archiveEntry,
        qualification: String(material.qualification || '')
      })
    }));
  }
  return Object.freeze({ files: Object.freeze(files), findings: Object.freeze(findings) });
}

export function projectRequiredContext(requiredContext = [], selectors = []) {
  const requested = normalizeSelectors(selectors);
  const selected = (entry) => requested.includes('all') || requested.some((selector) => requiredContextMatches(entry, selector));
  const availableBodies = requiredContext.filter((entry) => typeof entry?.content === 'string' && entry.content.length > 0).length;
  const items = requiredContext.slice(0, MAX_ITEMS).map((entry) => {
    const contentProjected = selected(entry) && typeof entry?.content === 'string';
    return Object.freeze({
      requirementId: entry.requirementId || '',
      name: entry.name || '',
      material: entry.material || '',
      purpose: entry.purpose || '',
      sourceSchemaId: entry.sourceSchemaId || '',
      declaredAvailability: entry.declaredAvailability || '',
      state: entry.state || '',
      workspaceId: entry.workspaceId || '',
      innerPath: entry.innerPath || entry.workspaceRelativePath || '',
      referenceTarget: entry.referenceTarget || '',
      bytes: Number(entry.bytes || entry.actualBytes || 0),
      sha256: entry.sha256 || entry.actualSha256 || '',
      provenance: entry.provenance ? Object.freeze({ ...entry.provenance }) : null,
      contentProjected,
      ...(contentProjected ? { content: entry.content } : {})
    });
  });
  const unmatched = requested.filter((selector) => selector !== 'all' && !requiredContext.some((entry) => requiredContextMatches(entry, selector)));
  return Object.freeze({
    items: Object.freeze(items),
    itemsOmitted: Math.max(0, requiredContext.length - items.length),
    bodiesProjected: items.filter((item) => item.contentProjected).length,
    bodiesAvailable: availableBodies,
    requestedSelectors: Object.freeze(requested),
    unmatchedSelectors: Object.freeze(unmatched)
  });
}

export function normalizeSelectors(value) {
  if (!value) return Object.freeze([]);
  if (Array.isArray(value)) return Object.freeze(value.map((item) => String(item || '').trim().toLowerCase()).filter(Boolean));
  if (value === true) return Object.freeze(['all']);
  return Object.freeze(String(value).split(',').map((item) => item.trim().toLowerCase()).filter(Boolean));
}

export function resolveRequiredContextRecords(requiredContext = [], records = []) {
  const byPath = new Map(records.map((record) => [String(record.path || ''), record]));
  const ids = new Set();
  const missing = [];
  let matched = 0;
  for (const entry of requiredContext || []) {
    if (entry.state !== 'qualified') continue;
    const workspaceId = String(entry.workspaceId || '').trim();
    const innerPath = String(entry.innerPath || entry.workspaceRelativePath || '').replace(/^\/+/, '').replace(/\\/g, '/');
    if (!workspaceId || !innerPath) continue;
    const expectedPath = `${workspaceId}/${innerPath}`;
    const record = byPath.get(expectedPath);
    if (record) { ids.add(record.id); matched += 1; continue; }
    if (isExactHydratedWorkspaceContext(entry)) { matched += 1; continue; }
    missing.push(`${entry.requirementId || entry.name || expectedPath}: exact qualified context was not found at ${expectedPath} inside the qualified carried Workspace material.`);
  }
  return Object.freeze({ ids, matched, missing: Object.freeze(missing) });
}

function isExactHydratedWorkspaceContext(entry = {}) {
  if (!['archive', 'cache'].includes(String(entry.providerMode || ''))) return false;
  if (!['hydrated-text', 'qualified-locator-only'].includes(String(entry.contentState || ''))) return false;
  const expectedBytes = Number(entry.bytes || 0);
  const actualBytes = Number(entry.actualBytes || 0);
  const expectedSha = String(entry.sha256 || '').trim().toLowerCase();
  const actualSha = String(entry.actualSha256 || '').trim().toLowerCase();
  return expectedBytes > 0 && expectedBytes === actualBytes && /^[0-9a-f]{64}$/.test(expectedSha) && expectedSha === actualSha;
}

export function resolveSelectedRouteRecords(authority = {}, records = []) {
  const route = authority?.selectedRoute || {};
  const workspaceId = String(route.workspaceId || '').trim();
  const innerPath = String(route.workspaceRelativeHandoffPath || '').replace(/^\/+/, '').replace(/\\/g, '/');
  if (!workspaceId || !innerPath) return new Set();
  const expectedPath = `${workspaceId}/${innerPath}`;
  return new Set(records.filter((record) => record.path === expectedPath).map((record) => record.id));
}

export function directedLineageCone(lineage = {}, startIds = new Set()) {
  const all = new Set((lineage.nodes || []).map((node) => node.id));
  if (!startIds.size) return new Set();
  const parents = new Map();
  const children = new Map();
  for (const edge of lineage.edges || []) {
    if (edge.kind !== 'parent' || !edge.from || !edge.to || edge.status === 'missing' || edge.status === 'mismatch') continue;
    add(parents, edge.to, edge.from);
    add(children, edge.from, edge.to);
  }
  const starts = [...startIds].filter((id) => all.has(id));
  const out = new Set(starts);
  const walk = (adjacent) => {
    const queue = [...starts];
    const seen = new Set(starts);
    while (queue.length) {
      const id = queue.shift();
      for (const next of adjacent.get(id) || []) {
        if (seen.has(next)) continue;
        seen.add(next);
        out.add(next);
        queue.push(next);
      }
    }
  };
  walk(parents);
  walk(children);
  return out;
}

export function projectRelevantTopology(lineage = {}, relevantIds = new Set(), frontierCandidates = [], routeRecordIds = new Set()) {
  const nodeById = new Map((lineage.nodes || []).map((node) => [node.id, node]));
  const parentIncoming = new Map();
  const parentOutgoing = new Map();
  for (const edge of lineage.edges || []) {
    if (edge.kind !== 'parent' || !edge.to) continue;
    if (edge.from) add(parentOutgoing, edge.from, edge);
    add(parentIncoming, edge.to, edge);
  }
  const roots = [];
  const leaves = [];
  for (const id of relevantIds) {
    const node = nodeById.get(id);
    if (!node) continue;
    const incomingResolved = (parentIncoming.get(id) || []).some((edge) => edge.from && edge.status !== 'missing' && edge.status !== 'mismatch');
    const outgoingResolved = (parentOutgoing.get(id) || []).some((edge) => edge.to && edge.status !== 'missing' && edge.status !== 'mismatch');
    const summary = nodeSummary(node);
    if (!incomingResolved) roots.push(summary);
    if (!outgoingResolved) leaves.push(summary);
  }
  const currentTasks = (frontierCandidates || [])
    .filter((item) => relevantIds.has(item.id) && item.schemaId === CURRENT_TASK_SCHEMA)
    .map((item) => Object.freeze({ id: item.id, path: item.path, title: item.title, declaredStatus: item.declaredStatus, objective: compactText(item.objective, 240) }));
  const currentTaskIds = new Set(currentTasks.map((item) => item.id));
  const routeLeaves = leaves.filter((item) => routeRecordIds.has(item.id));
  const distance = ancestorDistanceFromRoute(lineage, routeRecordIds, relevantIds);
  const rankedCurrent = currentTasks.filter((item) => distance.has(item.id)).sort((a, b) => distance.get(a.id) - distance.get(b.id));
  const nearestDistance = rankedCurrent.length ? distance.get(rankedCurrent[0].id) : Number.POSITIVE_INFINITY;
  const currentFrontier = rankedCurrent.filter((item) => distance.get(item.id) === nearestDistance);
  const relevantPaths = Object.freeze([...relevantIds].map((id) => String(nodeById.get(id)?.path || '')).filter(Boolean));
  return Object.freeze({ roots, leaves, routeLeaves, currentTasks, currentTaskIds, currentFrontier, relevantPaths });
}


export function projectSelectedHandoffCurrentWork(authority = null, records = [], topology = {}) {
  const handoff = authority?.handoff || null;
  const selectedRoute = authority?.selectedRoute || null;
  const fallbackFrontier = Object.freeze([...(topology?.currentFrontier || [])]);
  const candidates = Object.freeze([...(topology?.currentTasks || [])]);
  const handoffPath = qualifiedSelectedHandoffPath(selectedRoute);
  const transfers = Array.isArray(handoff?.transfers) ? handoff.transfers : [];
  const declarations = transfers
    .map((transfer) => Object.freeze({
      id: String(transfer?.id || ''),
      transferKind: String(transfer?.transferKind || ''),
      controllingArtifactTarget: String(transfer?.controllingArtifactTarget || '').trim()
    }))
    .filter((item) => item.controllingArtifactTarget);

  if (!handoffPath || !declarations.length) {
    // A qualified independent Handoff can itself define its bounded transfer.
    // Do not infer this for descendants, missing declarations, or unresolved
    // explicit control targets. All route, Role, Required Context and root
    // continuity qualifications still apply in composeGroundingReadiness.
    const selected = (records || []).filter(record => record.path === handoffPath);
    const root = selected.length === 1 ? selected[0] : null;
    // Overall consumer grounding may be degraded solely because no host
    // interaction mode was declared. Do not make that optional fact a new
    // prerequisite for the exact root's work definition. The composed
    // readiness independently checks Role binding, context and continuity.
    if (['ready', 'degraded'].includes(authority?.status) && selectedRoute?.state === 'qualified' && root?.schemaId === 'tiinex.handoff.v1' && root.hasContinuityContext && root.hasIntegrity && !root.parentSchemaId && !root.trace && !fallbackFrontier.length && transfers.length && transfers.every(transfer => String(transfer.id || '').trim() && ['work','responsibility','work-and-responsibility'].includes(transfer.transferKind) && String(transfer.description || '').trim())) {
      return Object.freeze({
        state: 'selected-handoff-bounded-work', mode: 'selected-handoff-self-defined-work', actReady: true,
        frontier: Object.freeze([]), candidates, contextCandidates: fallbackFrontier, selectedHandoff: handoffPath,
        controls: Object.freeze([]), unresolved: Object.freeze([]),
        boundary: 'The exact selected independent root Handoff defines its bounded work through its explicit transfer declarations. Required Entry material is method/context, not transfer or holder authority. No Task or additional control artifact is inferred.'
      });
    }
    return Object.freeze({
      state: fallbackFrontier.length ? 'nearest-task-frontier-resolved' : candidates.length ? 'current-candidates-without-frontier' : 'unresolved',
      mode: 'nearest-task-ancestor-fallback',
      actReady: Boolean(fallbackFrontier.length),
      frontier: fallbackFrontier,
      candidates,
      contextCandidates: Object.freeze([]),
      selectedHandoff: handoffPath,
      controls: Object.freeze([]),
      unresolved: Object.freeze([]),
      boundary: 'No explicit selected-Handoff Controlling Artifact declaration was available for current-work selection, so the qualified nearest nonterminal Task ancestor projection is retained as a compatibility fallback. This fallback is never used when the selected Handoff explicitly controls other work artifacts.'
    });
  }

  const recordByPath = new Map();
  for (const record of records || []) {
    const path = String(record?.path || '');
    if (!path) continue;
    const items = recordByPath.get(path) || [];
    items.push(record);
    recordByPath.set(path, items);
  }

  const controls = [];
  const unresolved = [];
  const controlledTasks = [];
  const taskCandidateById = new Map(candidates.map((item) => [String(item?.id || ''), item]));
  const taskCandidateByPath = new Map(candidates.map((item) => [String(item?.path || ''), item]));

  for (const declaration of declarations) {
    const resolvedPath = resolveGroundingArtifactReference(declaration.controllingArtifactTarget, handoffPath);
    const matches = resolvedPath ? (recordByPath.get(resolvedPath) || []) : [];
    const qualified = matches.filter((record) => record?.hasContinuityContext && record?.hasIntegrity);
    let state = 'unresolved';
    let record = null;
    if (!resolvedPath) state = 'reference-unresolvable';
    else if (qualified.length === 1) { state = 'qualified'; record = qualified[0]; }
    else if (qualified.length > 1) state = 'ambiguous';
    else if (matches.length) state = 'record-not-qualified';
    else state = 'record-not-loaded';
    const control = Object.freeze({
      ...declaration,
      resolvedPath,
      state,
      schemaId: String(record?.schemaId || '')
    });
    controls.push(control);
    if (state !== 'qualified') {
      unresolved.push(Object.freeze({ code: `selected-handoff-control-${state}`, transferId: declaration.id, target: declaration.controllingArtifactTarget, resolvedPath }));
      continue;
    }
    if (String(record.schemaId || '') !== CURRENT_TASK_SCHEMA) continue;
    const candidate = taskCandidateById.get(String(record.id || '')) || taskCandidateByPath.get(String(record.path || '')) || null;
    if (!candidate) {
      unresolved.push(Object.freeze({ code: 'selected-handoff-controls-task-without-qualified-nonterminal-status', transferId: declaration.id, target: declaration.controllingArtifactTarget, resolvedPath }));
      continue;
    }
    controlledTasks.push(candidate);
  }

  const taskFrontier = dedupeBy(controlledTasks, (item) => String(item.id || item.path || ''));
  if (unresolved.length) {
    return Object.freeze({
      state: 'selected-handoff-current-work-unresolved',
      mode: 'selected-handoff-explicit-control',
      actReady: false,
      frontier: Object.freeze([]),
      candidates,
      contextCandidates: fallbackFrontier,
      selectedHandoff: handoffPath,
      controls: Object.freeze(controls),
      unresolved: Object.freeze(unresolved),
      boundary: 'The selected Handoff explicitly declares current-work control artifacts, so nearest-Task ancestry cannot substitute when any declared control target is unresolved, ambiguous, unqualified, or a controlled Task is not an exact-qualified nonterminal Task candidate.'
    });
  }

  if (taskFrontier.length) {
    return Object.freeze({
      state: 'selected-handoff-task-frontier-resolved',
      mode: 'selected-handoff-explicit-control',
      actReady: true,
      frontier: Object.freeze(taskFrontier),
      candidates,
      contextCandidates: Object.freeze(fallbackFrontier.filter((item) => !taskFrontier.some((task) => String(task.id || '') === String(item.id || '')))),
      selectedHandoff: handoffPath,
      controls: Object.freeze(controls),
      unresolved: Object.freeze([]),
      boundary: 'Exact-qualified nonterminal Task current work is selected only because the exact selected Handoff explicitly names it as a Controlling Artifact. Nearest Task ancestry is context-only when it differs.'
    });
  }

  return Object.freeze({
    state: 'selected-handoff-bounded-work',
    mode: 'selected-handoff-explicit-control',
    actReady: true,
    frontier: Object.freeze([]),
    candidates,
    contextCandidates: fallbackFrontier,
    selectedHandoff: handoffPath,
    controls: Object.freeze(controls),
    unresolved: Object.freeze([]),
    boundary: 'The exact selected Handoff explicitly controls the bounded work through qualified non-Task artifacts. No Task is therefore promoted to current merely because it is the nearest nonterminal Task ancestor. Such Tasks remain context-only candidates.'
  });
}

function qualifiedSelectedHandoffPath(selectedRoute = null) {
  const workspaceId = String(selectedRoute?.workspaceId || '').trim();
  const inner = String(selectedRoute?.workspaceRelativeHandoffPath || '').trim().replace(/^\/+/, '');
  return workspaceId && inner ? `${workspaceId}/${inner}` : '';
}

function resolveGroundingArtifactReference(reference = '', ownerPath = '') {
  const raw = String(reference || '').trim();
  if (!raw) return '';
  const cross = raw.match(/^([^:/\\]+)::(.+)$/u);
  if (cross) return `${cross[1]}/${String(cross[2] || '').replace(/^\/+/, '')}`;
  if (/^[a-z][a-z0-9+.-]*:\/\//iu.test(raw)) return '';
  if (raw.startsWith('/')) return '';
  const ownerWorkspace = String(ownerPath || '').split('/')[0] || '';
  const ownerRelative = ownerWorkspace ? String(ownerPath || '').slice(ownerWorkspace.length + 1) : String(ownerPath || '');
  if (!ownerWorkspace || !ownerRelative) return '';
  const resolved = posix.normalize(posix.join(posix.dirname(ownerRelative), raw.replace(/\\/g, '/')));
  if (!resolved || resolved === '.' || resolved.startsWith('../') || resolved.includes('/../')) return '';
  return `${ownerWorkspace}/${resolved.replace(/^\.\//, '')}`;
}

export function relevantLineageIssues(lineage = {}, relevantIds = new Set()) {
  const issues = [];
  for (const findingEntry of lineage.findings || []) {
    if (!BLOCKING_LINEAGE_CODES.has(String(findingEntry.code || ''))) continue;
    if (findingEntry.nodeId && !relevantIds.has(findingEntry.nodeId)) continue;
    issues.push(Object.freeze({ code: findingEntry.code, severity: findingEntry.severity, nodeId: findingEntry.nodeId || '', target: findingEntry.target || '', message: findingEntry.message || '' }));
  }
  for (const edge of lineage.edges || []) {
    if (edge.kind !== 'parent' || !relevantIds.has(edge.to)) continue;
    if (!['probable', 'missing', 'mismatch'].includes(String(edge.status || ''))) continue;
    issues.push(Object.freeze({ code: `lineage.parent.${edge.status}`, severity: edge.status === 'mismatch' ? 'error' : 'warning', nodeId: edge.to, target: edge.target || '', message: `Relevant Parent edge remains ${edge.status}.` }));
  }
  return dedupeBy(issues, (item) => `${item.code}:${item.nodeId}:${item.target}`);
}

export function projectBlockers(blockers = [], currentTaskIds = new Set()) {
  return blockers.filter((item) => currentTaskIds.has(item.id)).map((item) => Object.freeze({ kind: item.kind, id: item.id, path: item.path, title: item.title, text: compactText(item.text, 240), basis: item.basis }));
}

function ancestorDistanceFromRoute(lineage = {}, routeRecordIds = new Set(), relevantIds = new Set()) {
  const parents = new Map();
  for (const edge of lineage.edges || []) {
    if (edge.kind !== 'parent' || !edge.from || !edge.to || edge.status === 'missing' || edge.status === 'mismatch') continue;
    if (!relevantIds.has(edge.from) || !relevantIds.has(edge.to)) continue;
    add(parents, edge.to, edge.from);
  }
  const distance = new Map();
  const queue = [];
  for (const id of routeRecordIds) { distance.set(id, 0); queue.push(id); }
  while (queue.length) {
    const id = queue.shift();
    const nextDistance = distance.get(id) + 1;
    for (const parentId of parents.get(id) || []) {
      if (distance.has(parentId) && distance.get(parentId) <= nextDistance) continue;
      distance.set(parentId, nextDistance);
      queue.push(parentId);
    }
  }
  return distance;
}

function isGroundingArtifactPath(value = '') {
  const path = String(value || '').toLowerCase();
  return path.endsWith('.trace.md') || path.endsWith('.workspace.md');
}
function requiredContextMatches(entry = {}, selector = '') {
  const wanted = String(selector || '').trim().toLowerCase();
  return [entry.requirementId, entry.name, entry.referenceTarget, entry.innerPath].some((value) => String(value || '').toLowerCase() === wanted);
}
function nodeSummary(node = {}) { return Object.freeze({ id: node.id || '', path: node.path || '', title: node.title || '', schemaId: node.schemaId || '', trace: node.trace || '' }); }
function finding(severity, code, message, params = {}) { return Object.freeze({ severity, code, message, source: 'tiinex.portable.grounding-readiness.v1', params }); }
function add(map, key, value) { if (!map.has(key)) map.set(key, []); map.get(key).push(value); }
function compactText(value = '', limit = 240) { const text = String(value || '').replace(/\s+/g, ' ').trim(); return text.length > limit ? `${text.slice(0, Math.max(0, limit - 1))}…` : text; }
function dedupeBy(items = [], keyFn) { const map = new Map(); for (const item of items) { const key = keyFn(item); if (!map.has(key)) map.set(key, item); } return Object.freeze([...map.values()]); }
