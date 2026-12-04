import { inspectHandoffPackageV1 } from './handoffPackageV1.inspect.js';
import { projectQualifiedWorkspacePackageSources } from './workspacePackageSources.js';
import { normalizeWorkspaceRoleRecords, projectSessionRoleMaterialForWorkspace, topicsMaterialRoot } from './workspaceSessionRoleProjection.js';
import { projectHandoffEndpointsForQualifiedSource } from './handoffEndpointProjection.js';

export const WORKSPACE_PARTY_CATALOG_SCHEMA_ID = 'tiinex.portable.workspace-party-catalog.v1';

/** A shared, source-aware read projection. Host coordinates describe available
 * bytes only. Carried Workspace bindings take precedence for the same selected
 * identity; unrelated local Workspaces may add candidates. No name-based merge,
 * cross-revision substitution, or endpoint/holder authorization is inferred. */
export function projectWorkspacePartyCatalog(input = {}) {
  const findings = [...(input.findings || [])];
  const available = new Map();
  const add = (source, records, kind, coordinate, explicit = false) => {
    const id = String(source.workspaceId || '');
    const group = available.get(id) || [];
    group.push({ ...source, sourceKind: kind, sourceCoordinate: coordinate, records, explicit });
    available.set(id, group);
  };
  for (const material of input.carrierMaterials || []) {
    findings.push(...(material.bundle?.findings || []));
    const inspection = inspectHandoffPackageV1(material.bundle || {});
    if (inspection.status !== 'valid') {
      findings.push(finding('error', 'carrier-invalid', 'Selected carrier could not be qualified for Party discovery.', { packagePath: material.packagePath }));
      findings.push(...(inspection.findings || []));
      continue;
    }
    const requested = Array.isArray(material.workspaceIds) ? material.workspaceIds.map(String) : null;
    const workspaces = inspection.workspaces || [];
    for (const id of requested || []) if (!workspaces.some(w => w.workspaceId === id)) findings.push(finding('error', 'carried-workspace-unresolved', 'Explicitly selected Workspace is absent from the qualified carrier.', { workspaceId: id, packagePath: material.packagePath }));
    for (const workspace of workspaces) {
      if (requested && !requested.includes(workspace.workspaceId)) continue;
      if (workspace.bindingState !== 'verified' || workspace.archive?.state !== 'qualified') {
        findings.push(finding('error', 'carried-workspace-unqualified', 'Workspace archive binding is not qualified.', { workspaceId: workspace.workspaceId }));
        continue;
      }
      const files = [];
      for (const entry of workspace.archive.entries || []) {
        if (!/\.md$/i.test(entry.path)) continue;
        try { files.push({ path: entry.path, content: new TextDecoder('utf-8', { fatal: true }).decode(entry.data) }); }
        catch { findings.push(finding('warning', 'record-decode-failed', 'A carried artifact could not be decoded.', { workspaceId: workspace.workspaceId, path: entry.path })); }
      }
      const records = normalizeWorkspaceRoleRecords({ files });
      add({ workspaceId: workspace.workspaceId, workspaceTargetPath: workspace.innerPath, title: workspace.title || workspace.workspaceId }, records, 'carried', String(material.packagePath || ''), true);
    }
  }
  for (const material of input.localMaterials || []) {
    const root = String(material.root || '');
    findings.push(...(material.material?.findings || []));
    const records = normalizeWorkspaceRoleRecords(material.material || {});
    const surface = records.filter(record => /^\.topics\/\.workspaces\/[^/]+\.workspace\.md$/i.test(record.path));
    const projection = projectQualifiedWorkspacePackageSources({ records: surface });
    const requested = String(material.workspaceId || '');
    const sources = (projection.candidates || []).filter(source => !requested || requested === source.workspaceId);
    findings.push(...(projection.findings || []).map(item => ({ ...item, context: { ...item.context, root } })));
    if ((surface.length && !sources.length) || (requested && sources.length !== 1)) {
      findings.push(finding(requested ? 'error' : 'warning', 'local-workspace-unqualified', 'Workspace material was present but could not be qualified; check runtime schema/content composition and source selection.', { root, workspaceId: requested }));
      continue;
    }
    for (const source of sources) add(source, records, 'local', root, Boolean(requested));
  }
  // Explicit selections are authoritative only within this source request. An
  // unresolved ambient identity must not erase unrelated qualified candidates.
  // Repeated coordinates with the same exact record material are one source;
  // different coordinates/revisions are never merged by Workspace ID alone.
  const selected = [];
  for (const [workspaceId, group] of available) {
    const explicit = group.filter(item => item.explicit);
    const eligible = explicit.length ? explicit : group;
    const distinct = [];
    for (const item of eligible) {
      if (!distinct.some(other => sameSourceMaterial(other, item))) distinct.push(item);
    }
    if (distinct.length === 1) { selected.push(distinct[0]); continue; }
    findings.push(finding(explicit.length ? 'error' : 'warning', explicit.length ? 'workspace-ambiguous' : 'ambient-workspace-ambiguous',
      explicit.length ? 'More than one selected source supplies the same Workspace identity.' : 'Multiple ambient sources supply the same Workspace identity. None of those sources was selected; other qualified Workspaces remain available.',
      { workspaceId, sources: distinct.map(item => ({ kind: item.sourceKind, coordinate: item.sourceCoordinate, workspaceTargetPath: item.workspaceTargetPath })) }));
  }
  const workspaces = [], roleCandidates = [], endpointCandidates = [];
  for (const source of selected) {
    const { records, explicit, ...workspace } = source;
    const roles = projectSessionRoleMaterialForWorkspace(records, workspace);
    const provenance = { sourceKind: source.sourceKind, sourceCoordinate: source.sourceCoordinate };
    findings.push(...(roles.findings || []));
    if (roles.status !== 'ready') {
      findings.push(finding('error', 'role-projection-blocked', 'Selected Workspace Role material projection is blocked.', { workspaceId: source.workspaceId, reasonCode: roles.reasonCode }));
      continue;
    }
    workspaces.push(workspace);
    roleCandidates.push(...roles.candidates.map(item => ({ ...item, ...provenance })));
    if (input.includeEndpoints === true) {
      const endpoints = projectHandoffEndpointsForQualifiedSource(records, {
        state: 'qualified', workspaceId: workspace.workspaceId, workspaceTargetPath: workspace.workspaceTargetPath,
        materialRoot: topicsMaterialRoot(workspace.workspaceTargetPath), candidateCount: 1,
        basis: source.sourceKind === 'carried' ? 'verified-carried-workspace-binding' : 'exact-qualified-workspace-package-source-material-surface'
      }, workspace.workspaceId);
      findings.push(...(endpoints.findings || []));
      if (endpoints.status !== 'ready') findings.push(finding('error', 'endpoint-projection-blocked', 'Selected Workspace endpoint material projection is blocked.', { workspaceId: source.workspaceId }));
      endpointCandidates.push(...(endpoints.authoringReferenceCandidates || []).map(item => ({ ...item, ...provenance })));
    }
  }
  const status = findings.some(item => item.severity === 'error') ? 'blocked' : 'ready';
  const byCoordinate = (a,b) => a.workspaceId.localeCompare(b.workspaceId) || a.label.localeCompare(b.label) || a.artifactPath.localeCompare(b.artifactPath);
  return Object.freeze({ schema: WORKSPACE_PARTY_CATALOG_SCHEMA_ID, status, state: status === 'ready' ? (findings.some(item => ['portable.workspace-party-catalog.local-workspace-unqualified', 'portable.workspace-party-catalog.ambient-workspace-ambiguous'].includes(item.code)) ? 'partial-material' : 'qualified-material') : 'blocked',
    workspaces: workspaces.map(item => Object.freeze(item)),
    roleCandidates: status === 'ready' ? roleCandidates.sort(byCoordinate) : [],
    endpointCandidates: status === 'ready' ? endpointCandidates.sort(byCoordinate) : [], findings,
    operationBoundary: { sourceMutation: false, remoteWrite: false, holderInference: false, endpointAuthorityFromRoleDiscovery: false },
    boundary: 'Core-owned Role leaf and Party authoring discovery over exact selected sources. Role material candidates are not endpoint, participant, holder, or transfer authority. Final Entry and Handoff qualifications remain independent.' });
}
function sameSourceMaterial(a, b) {
  if (a.sourceKind !== b.sourceKind || a.sourceCoordinate !== b.sourceCoordinate || a.workspaceTargetPath !== b.workspaceTargetPath || a.records.length !== b.records.length) return false;
  const material = records => records.map(record => [record.path, record.markdown]).sort((x, y) => x[0].localeCompare(y[0]) || x[1].localeCompare(y[1]));
  return JSON.stringify(material(a.records)) === JSON.stringify(material(b.records));
}
function finding(severity, code, message, context = {}) { return { severity, code: `portable.workspace-party-catalog.${code}`, message, context }; }
