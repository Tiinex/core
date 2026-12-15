import { isZipTransportPath } from '../../handoff/carrierTransportFilename.js';
import { inspectPortableOutputPath } from '../../../../workspaces/path.portability.js';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import { lstat, realpath, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadNodePortableInput } from '../../input/node.input.js';
import { inspectHandoffPackageV1 } from '../../handoff/handoffPackageV1.inspect.js';
import { handoffWorkspaceProviderForId } from '../../handoff/workspaceByteProvider.js';

const schema = 'tiinex.portable.carried-workspace-materialization.v1';
const sha = data => createHash('sha256').update(data).digest('hex');
async function fileDigest(file) {
  const h = createHash('sha256');
  for await (const chunk of createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}
const reject = (reason, detail = '') => ({ schema, status: 'blocked', reason, detail });

// A fresh local copy of one explicitly selected, complete, pointerless carried
// Workspace. The existing qualified archive provider supplies all member bytes.
// This is neither a routed continuation nor a landing/merge/authority decision.
// Reserve a new root exclusively, verify all bytes, write the selected Workspace
// declaration last. On handled failures clean the owned partial root; do not
// claim crash-atomicity or protection against hostile concurrent path changes.
export async function materializeCarriedWorkspace(input = {}) {
  const carrier = input.carrier, workspaceId = input.workspace, output = input.output;
  if ([carrier, workspaceId, output].some(x => typeof x !== 'string' || !x.trim() || /[\x00-\x1f]/.test(x))) return reject('explicit-carrier-workspace-output-required');
  if (input.expectedArchiveSha256 !== undefined && !/^[a-f0-9]{64}$/.test(input.expectedArchiveSha256)) return reject('expected-archive-sha256-invalid');
  const sourcePath = path.resolve(carrier), outputDir = path.resolve(output), parent = path.dirname(outputDir);
  try {
    if (await realpath(parent) !== parent || !(await lstat(parent)).isDirectory()) return reject('destination-parent-not-canonical-directory');
    try { await lstat(outputDir); return reject('destination-exists'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  } catch (e) { return reject('destination-parent-unavailable', String(e.code || e.message)); }
  let inspection, carrierSha256;
  try {
    if (!isZipTransportPath(carrier) || !(await lstat(sourcePath)).isFile()) return reject('carrier-must-be-regular-zip');
    carrierSha256 = await fileDigest(sourcePath);
    const material = await loadNodePortableInput([sourcePath], { maxFiles: 10000, maxTextBytes: 16 * 1024 * 1024 });
    inspection = inspectHandoffPackageV1(material);
    if (inspection.status !== 'valid' || (material.findings || []).some(f => f.severity === 'error')) return reject('carrier-unqualified');
    if (inspection.carrierProjection?.mode !== 'workspace' || inspection.routes.length !== 0) {
      const route = input.qualifiedRoute;
      if (!route || inspection.carrierProjection?.mode !== 'handoff') return reject('pointerless-workspace-carrier-required', 'Formal Handoffs use their qualified route; no routed grounding is bypassed.');
      if (!/^[a-f0-9]{64}$/.test(route.carrierSha256 || '') || carrierSha256 !== route.carrierSha256 || !inspection.routes.some(r => r.state === 'qualified' && r.pointerPath === route.pointerPath && r.sha256 === route.sha256 && r.workspaceId === route.workspaceId)) return reject('qualified-route-source-mismatch');
    }
    if (await fileDigest(sourcePath) !== carrierSha256) return reject('carrier-bytes-changed');
  } catch (e) { return reject('carrier-read-failed', String(e.code || e.message)); }
  const binding = inspection.workspaces.filter(w => w.workspaceId === workspaceId);
  const provider = handoffWorkspaceProviderForId(inspection.workspaceByteProvider, workspaceId);
  if (binding.length !== 1 || binding[0].bindingState !== 'verified' || provider.state !== 'qualified') return reject('exact-workspace-unqualified');
  const workspace = binding[0];
  if (workspace.coverage !== 'complete' || provider.materialization?.coverage !== 'complete') return reject('complete-carried-workspace-required');
  if (!/^[a-f0-9]{64}$/.test(workspace.archiveSha256 || '')) return reject('archive-identity-unqualified');
  if (input.expectedArchiveSha256 !== undefined && input.expectedArchiveSha256 !== workspace.archiveSha256) return reject('expected-archive-sha256-mismatch');
  if (workspace.archive?.entries?.some(e => e.rawPath !== e.path)) return reject('workspace-archive-path-alias-unrepresentable');
  const entries = [...provider.entries];
  const target = workspace.sourceWorkspaceTargetInnerPath;
  if (!entries.length || entries.filter(e => e.path === target).length !== 1) return reject('workspace-target-unqualified');
  // Fail closed on path aliases, file/directory conflicts and material that the
  // ordinary Workspace enumerator excludes. Preserve every retained member;
  // never silently filter an input to make a local copy appear complete.
  const paths = new Map();
  for (const e of entries) {
    const length=inspectPortableOutputPath(e.path,{absolutePath:path.join(outputDir,...e.path.split('/'))});
    if(length.state==='blocked') return {...reject(length.reasonCode,length.nextAction),filenamePortability:length};
    if (!safeMemberPath(e.path, paths)) return reject('workspace-member-path-unrepresentable', e.path);
    if (!(e.data instanceof Uint8Array) || e.data.byteLength !== e.bytes || sha(e.data) !== e.sha256) return reject('workspace-member-integrity-mismatch', e.path);
  }
  entries.sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const entriesSha256 = sha(JSON.stringify(entries.map(e => [e.path, e.bytes, e.sha256])));
  const ordered = [...entries.filter(e => e.path !== target), entries.find(e => e.path === target)];
  let created = false, identity = null;
  try {
    if (await realpath(parent) !== parent) return reject('destination-parent-changed');
    await mkdir(outputDir, { mode: 0o700 }); // no recursive or overwrite
    created = true; identity = await lstat(outputDir);
    for (const e of ordered) {
      const outputPath = path.join(outputDir, ...e.path.split('/'));
      await mkdir(path.dirname(outputPath), { recursive: true });
      await writeFile(outputPath, e.data, { flag: 'wx', mode: 0o600 });
      const actual = await readFile(outputPath);
      if (actual.length !== e.bytes || sha(actual) !== e.sha256) throw Error(`workspace-member-write-integrity-mismatch:${e.path}`);
    }
    if (await fileDigest(sourcePath) !== carrierSha256) throw Error('carrier-bytes-changed');
  } catch (e) {
    let cleanup = null;
    if (created) {
      try {
        const actual = await lstat(outputDir);
        if (!identity || !actual.isDirectory() || actual.dev !== identity.dev || actual.ino !== identity.ino) throw Error('output-root-identity-changed');
        await rm(outputDir, { recursive: true, force: true });
      } catch (err) { cleanup = String(err.code || err.message); }
    }
    return { ...reject(!created && e.code === 'EEXIST' ? 'destination-exists' : 'workspace-local-copy-failed', String(e.code || e.message)), ...(cleanup ? { cleanup: 'failed', outputDir, cleanupDetail: cleanup } : {}) };
  }
  return { schema, status: 'ready', source: { carrier: sourcePath, carrierSha256, workspaceId, archiveSha256: workspace.archiveSha256, archivePath: workspace.archivePath, workspaceTarget: target, coverage: 'complete-carried-snapshot' }, output: { path: outputDir, workspaceId, workspaceTarget: target, fileCount: entries.length, totalBytes: entries.reduce((n,e) => n + e.bytes,0), entriesSha256, state: 'written-exact-local-copy' }, sourceMutation: false, remoteWrite: false, boundary: 'Exact complete local copy of the explicitly selected carried Workspace, after route qualification for routed sources; not a merge, Role/Task assignment, semantic acceptance, routed continuation, canonical change, or carrier-parent selection. Work locally only within actual user intent and qualified ownership. No input is executed. Do not treat an interrupted or failed copy as ready. The host must provide a trusted local filesystem; this is not a hostile-race or crash-atomic directory publication mechanism.' };
}

export function safeMemberPath(relative, paths) {
  if (typeof relative !== 'string' || !relative || relative.includes('\\')) return false;
  const parts = relative.split('/');
  for (let i=0;i<parts.length;i++) {
    const p = parts[i];
    if (!p || p === '.' || p === '..' || /[\x00-\x1f\x7f:*?"<>|]/.test(p) || /[. ]$/.test(p) || /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(p) || ['.git','.tiinex','node_modules','.site-publish'].includes(p.toLowerCase())) return false;
    const exact = parts.slice(0,i+1).join('/');
    const key = exact.normalize('NFC').toLowerCase();
    const kind = i === parts.length-1 ? 'file' : 'directory';
    const previous = paths.get(key);
    if (previous && (previous.exact !== exact || previous.kind !== kind || kind === 'file')) return false;
    paths.set(key,{exact,kind});
  }
  return true;
}
