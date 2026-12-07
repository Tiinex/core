import path from 'node:path';
import { lstat, realpath } from 'node:fs/promises';
import { projectPortableScaffoldCatalog } from '../../../../scaffolds/scaffold.catalog.js';
import { projectCompositeScaffoldPlan } from '../../../../scaffolds/scaffold.compose.js';
import { SCAFFOLD_COMPOSITE_PLAN_SCHEMA_ID } from '../../../../scaffolds/scaffold.compose.js';

// A read-only filesystem adapter for the existing planner. No recursive
// inventory, apply engine or inferred Workspace identity is introduced here.
export async function runScaffoldPlanCli(parsed = {}, runtime = {}) {
  const flags = parsed.flags || {};
  const allowed = new Set(['root', 'handles', 'json', 'compact', 'content-roots', 'content-sources']);
  if ((parsed.positionals || []).length || Object.keys(flags).some(key => !allowed.has(key)) || typeof flags.root !== 'string' || typeof flags.handles !== 'string') return blocked('scaffold.cli.explicit-selection-required', 'Supply one existing local --root and exact comma-separated --handles.');
  const handles = flags.handles.split(',').map(value => value.trim());
  if (handles.some(value => !value) || new Set(handles).size !== handles.length) return blocked('scaffold.cli.handles-invalid', 'Scaffold handles must be nonempty and unique.');
  const catalog = projectPortableScaffoldCatalog({ contentSources: (runtime.contentSources || []).filter(source => source?.status === 'ready') });
  if (catalog.status !== 'ready') return blocked('scaffold.cli.catalog-unqualified', 'The selected Scaffold catalog is blocked.');
  const members = handles.map(handle => catalog.scaffolds.find(item => item.handle === handle && item.readQualified));
  if (members.some(item => !item)) return blocked('scaffold.cli.handle-unresolved', 'Every selected handle must identify one qualified Scaffold in this runtime.');
  if (members.some(item => item.targetKind !== 'workspace-root' || item.parsed.target.rootBindingPolicy !== 'explicit-invocation')) return blocked('scaffold.cli.target-kind-unsupported', 'This adapter only plans explicitly bound Workspace roots.');
  const root = path.resolve(flags.root);
  try {
    const rootStat = await lstat(root);
    if (!rootStat.isDirectory() || rootStat.isSymbolicLink() || path.relative(root, await realpath(root)) !== '') return blocked('scaffold.cli.root-unqualified', 'Root must be an existing direct local directory, not an alias or symbolic link.');
  } catch (error) { return blocked('scaffold.cli.root-unqualified', String(error.code || 'Unable to inspect root.')); }
  const existingEntries = [];
  const observations = new Map();
  const declaredPaths = [...new Set(members.flatMap(item => item.parsed.entries.map(entry => entry.path)))];
  for (const relative of declaredPaths) {
    const segments = relative.split('/');
    // Reject path aliases and Windows device/ADS/trailing characters even on
    // another host; never inspect a path outside the selected root.
    if (segments.some(segment => !segment || segment === '.' || segment === '..' || /[\\:\x00-\x1f<>"|?*]|[. ]$/.test(segment) || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment))) return blocked('scaffold.cli.path-unsafe', `Unsupported declared path: ${relative}`);
    let missing = false;
    for (let index = 0; index < segments.length; index++) {
      const coordinate = segments.slice(0, index + 1).join('/');
      let observed = observations.get(coordinate);
      if (!observed) {
        try {
          const stat = await lstat(path.join(root, ...segments.slice(0, index + 1)));
          observed = stat.isSymbolicLink() ? 'symbolic-link' : stat.isDirectory() ? 'directory' : stat.isFile() ? 'file' : 'unsupported';
        } catch (error) {
          if (error.code === 'ENOENT') observed = 'missing';
          else return blocked('scaffold.cli.target-unreadable', `Cannot inspect ${coordinate}: ${error.code || 'unavailable'}`);
        }
        observations.set(coordinate, observed);
      }
      if (observed === 'missing') { missing = true; break; }
      if (observed === 'symbolic-link' || observed === 'unsupported') return blocked('scaffold.cli.target-unsafe', `Unsupported existing material at ${coordinate}.`);
      if (index < segments.length - 1 && observed !== 'directory') return blocked('scaffold.cli.ancestor-conflict', `Required ancestor ${coordinate} is not a directory.`);
      if (index === segments.length - 1) existingEntries.push({ path: relative, kind: observed });
    }
    if (missing) continue;
  }
  const plan = projectCompositeScaffoldPlan({ parsedScaffolds: members.map(item => item.parsed), targetBound: true, existingEntries });
  return Object.freeze({ ...plan, targetRoot: root, sources: Object.freeze(members.map(item => Object.freeze({ handle: item.handle, sourceId: item.sourceId, artifactPath: item.artifactPath, sha256: item.sha256 }))), observationBoundary: 'Point-in-time read-only path observations, not an apply receipt. Requalify target and source before separately authorized mutation. The supplied directory is not proof of Workspace identity.' });
}

function blocked(code, message) {
  return Object.freeze({ schema: SCAFFOLD_COMPOSITE_PLAN_SCHEMA_ID, status: 'blocked', executable: false, mutationPerformed: false, actions: Object.freeze([]), findings: Object.freeze([Object.freeze({ severity: 'error', code, message })]), findingSummary: Object.freeze({ error: 1, warning: 0, total: 1 }), boundary: 'Read-only Scaffold planning. No apply or source mutation occurred.' });
}
