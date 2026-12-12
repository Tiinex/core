import { inspectPortableLineageIntegrity } from '../lineage/lineage.integrity.plan.js';
import { parseArtifactMarkdown } from '../../../artifacts/artifact.parse.js';
import { classifyParentRecoveryReference } from '../../../lineage/parentRecoveryReference.js';
import { packageFileBytes, sha256Hex } from '../../../export/package.bytes.js';

// A recovery carrier may faithfully preserve an unhealthy workspace. Keep this
// exact-byte diagnostic separate from Package V1 validity and route authority.
// This is the ordinary .topics trace discovery surface, not a scan of test
// fixtures, schema definitions, ordinary-file links or arbitrary source code.
export function projectWorkspaceSnapshotContinuity(inspection = {}, { limit = 12 } = {}) {
  const boundary = 'Read-only carried .topics trace lineage and the bound Workspace descriptor, independently per exact snapshot. Not a complete dependency, schema, publication, Reduction expansion, semantic currentness, Task closure or delivery proof. Recovery carriage remains possible with findings.';
  if (inspection?.status !== 'valid') return Object.freeze({ state: 'not-qualified-for-inspection', workspaces: Object.freeze([]), boundary });
  const workspaces = (inspection.workspaces || []).map(workspace => inspectSnapshot(workspace, limit));
  const state = !workspaces.length ? 'no-workspace-snapshots' : workspaces.some(w => w.state === 'local-attention-required' || w.state === 'not-qualified-for-inspection') ? 'local-attention-required' : workspaces.some(w => w.state === 'external-recovery-unverified') ? 'external-recovery-unverified' : 'local-trace-check-passed';
  return Object.freeze({ state, workspaces: Object.freeze(workspaces), boundary });
}

function inspectSnapshot(workspace, limit) {
  const base = { workspaceId: String(workspace.workspaceId || ''), archiveSha256: String(workspace.archiveSha256 || ''), scope: 'canonical-topics-traces-and-bound-workspace-descriptor' };
  if (workspace.archive?.state !== 'qualified') return Object.freeze({ ...base, state: 'not-qualified-for-inspection' });
  const target = String(workspace.sourceWorkspaceTargetInnerPath || workspace.innerPath || '');
  const entries = workspace.archive.entries || [];
  const files = [], unavailable = [];
  const selected = entries.filter(e => (e.path.startsWith('.topics/') && e.path.endsWith('.trace.md')) || e.path === target);
  for (const e of selected) {
    try {
      const bytes = packageFileBytes(e);
      const content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
      if (sha256Hex(new TextEncoder().encode(content)) !== sha256Hex(bytes)) throw Error('not-lossless-utf8');
      const parsed = parseArtifactMarkdown(content);
      if (!parsed.hasContinuityContext || !parsed.envelope?.current?.schema?.id) throw Error('declared-artifact-envelope-unavailable');
      files.push({ path: e.path, content, parent: parsed.envelope.parent });
    } catch (error) {
      unavailable.push({ path: e.path, state: 'uninspectable-trace', reason: String(error.message || error), category: 'local-attention' });
    }
  }
  const byPath = new Map(files.map(f => [f.path, f]));
  const result = inspectPortableLineageIntegrity({ files });
  const diagnostics = [...unavailable];
  const indexed = new Set(result.artifacts.map(a=>a.path));
  for (const f of files) if (!indexed.has(f.path)) diagnostics.push({path:f.path,state:'trace-not-indexed',reason:'selected-trace-not-projected-by-lineage-inspector',category:'local-attention'});
  for (const a of result.artifacts) {
    if (a.state === 'healthy') continue;
    const parent = byPath.get(a.path)?.parent || {};
    const trace = classifyParentRecoveryReference(parent.trace || parent.origin || '');
    const external = trace.kind === 'external' || (trace.kind === 'workspace-qualified' && trace.workspaceQualified?.workspaceId !== base.workspaceId);
    // Never hide local self corruption behind an unloaded external Parent.
    const externalOnly = a.childSelf?.state === 'verified' && ((a.state === 'parent-unresolved' && external) || ['publication-origin-unresolved', 'publication-origin-missing', 'publication-origin-stale'].includes(a.state));
    diagnostics.push({ path: a.path, state: a.state, reason: (a.reasons || []).join(', '), parent: String(parent.trace || parent.origin || ''), category: externalOnly ? 'external-recovery' : 'local-attention', childSelf: a.childSelf?.state || '' });
  }
  // Existing integrity inspection reports individual edges. Detect a closed
  // cycle separately using resolved exact artifact paths, not numeric names.
  const parents = new Map(result.artifacts.filter(a => a.exactParent?.path).map(a => [a.path, a.exactParent.path]));
  const done = new Set();
  for (const start of parents.keys()) {
    const chain = new Map(); let p = start;
    while (p && !done.has(p) && !chain.has(p)) { chain.set(p, chain.size); p = parents.get(p); }
    if (chain.has(p)) for (const [member, index] of chain) if (index >= chain.get(p)) diagnostics.push({ path: member, state: 'parent-cycle', reason: 'resolved-parent-path-cycle', category: 'local-attention' });
    for (const member of chain.keys()) done.add(member);
  }
  diagnostics.sort((a,b) => a.path.localeCompare(b.path) || a.state.localeCompare(b.state));
  const local = diagnostics.filter(d => d.category === 'local-attention');
  const external = diagnostics.filter(d => d.category === 'external-recovery');
  return Object.freeze({ ...base, state: local.length ? 'local-attention-required' : external.length ? 'external-recovery-unverified' : 'local-trace-check-passed', selectedCount: selected.length, inspectedCount: result.artifacts.length,
    outsideScopeTraceCount: entries.filter(e => e.path.endsWith('.trace.md') && !e.path.startsWith('.topics/') && e.path !== target).length,
    localAttentionCount: local.length, externalRecoveryCount: external.length,
    localAttention: Object.freeze(local.slice(0,limit).map(Object.freeze)), externalRecovery: Object.freeze(external.slice(0,limit).map(Object.freeze)),
    omitted: Math.max(0,local.length-limit)+Math.max(0,external.length-limit) });
}
