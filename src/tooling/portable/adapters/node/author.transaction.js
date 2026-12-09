import path from 'node:path';
import { chmod, link, lstat, mkdir, readFile, rename } from 'node:fs/promises';
import { sha256Hex, stableFingerprintBytes, utf8Bytes } from '../../../../export/package.bytes.js';
import {
  acquireLineageMaintenanceWorkspaceLocks,
  cleanupLineageMaintenanceTransaction,
  createLineageMaintenanceTransactionId,
  initializeLineageMaintenanceTransaction,
  releaseLineageMaintenanceWorkspaceLocks,
  rollbackLineageMaintenanceTransaction,
  transactionBackupPath,
  transactionStagePath,
  updateLineageMaintenanceTransactionPhase,
  writeFileDurable,
  syncDirectory
} from './lineage.maintenance.transaction.js';

// A transaction participant selector, not a semantic Workspace identity.
const PARTICIPANT = 'common-author';

// Refuse symlink traversal and nonregular inputs. Read raw bytes, not a
// rendered/normalized Markdown representation, for the compare/commit boundary.
export async function readAuthorSnapshot(root, relative) {
  const absolute = path.resolve(root, relative);
  const rel = path.relative(root, absolute);
  if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw Error(`portable.cli.author.path.unsafe:${relative}`);
  const parts = rel.split(path.sep);
  let current = path.resolve(root);
  for (const [index, part] of ['', ...parts].entries()) {
    current = path.join(current, part);
    let stat;
    try { stat = await lstat(current); }
    catch (error) {
      if (error.code === 'ENOENT') return { relative, bytes: null, mode: null };
      throw error;
    }
    if (stat.isSymbolicLink() || (index === parts.length ? !stat.isFile() : !stat.isDirectory())) throw Error(`portable.cli.author.path.not-regular:${relative}`);
    if (index === parts.length) return { relative, bytes: await readFile(current), mode: stat.mode & 0o777 };
  }
  throw Error(`portable.cli.author.path.unsafe:${relative}`);
}

const equalBytes = (a, b) => a === null ? b === null : b !== null && a.equals(b);

export async function assertAuthorSnapshot(root, expected) {
  const actual = await readAuthorSnapshot(root, expected.relative);
  if (!equalBytes(actual.bytes, expected.bytes) || actual.mode !== expected.mode) throw Error(`portable.cli.author.input-drift:${expected.relative}`);
}

/**
 * Commit already-qualified bytes, including the continuation state, through the
 * existing durable local transaction journal/recovery and cooperative lock.
 * No artifact is written by qualification itself. Hard-link publication is
 * exclusive (no clobber), and failure to support it fails closed. A crashed
 * commit is recoverable using recover-lineage-maintenance --workspace-id
 * common-author --workspace-root <root>. This is not a filesystem-wide atomic
 * transaction against noncooperating editors or a power-loss guarantee.
 */
export async function commitQualifiedAuthor({ workspaceRoot, artifact, state, markdown, stateMarkdown, dependentChanges = [], validateInputs = async () => {}, onPhase } = {}) {
  const snapshots = [artifact, ...dependentChanges.map(d=>d.snapshot), state];
  if (new Set(snapshots.map(s=>s.relative)).size !== snapshots.length || dependentChanges.some(d=>d.snapshot.bytes===null || !d.snapshot.relative.startsWith('.topics/') || !d.snapshot.relative.endsWith('.trace.md') || typeof d.markdown !== 'string')) throw Error('portable.cli.author.commit.invalid-dependent-change');
  const changes = [{ snapshot:artifact, bytes:Buffer.from(markdown,'utf8') }, ...dependentChanges.map(d=>({snapshot:d.snapshot, bytes:Buffer.from(d.markdown,'utf8')})), { snapshot:state, bytes:Buffer.from(stateMarkdown,'utf8') }]
    .filter(({snapshot, bytes}) => !equalBytes(snapshot.bytes, bytes));
  const plan = {
    inputs: changes.filter(x => x.snapshot.bytes !== null).map(({snapshot}) => ({ workspaceId: PARTICIPANT, path: snapshot.relative, fingerprint: stableFingerprintBytes(snapshot.bytes), sha256: sha256Hex(snapshot.bytes) })),
    changes: changes.map(({snapshot, bytes}) => ({ workspaceId: PARTICIPANT, fromPath: snapshot.relative, toPath: snapshot.relative, kind: snapshot.bytes === null ? 'artifact-create' : 'artifact-update', bytesChanged: true, pathChanged: false, afterFingerprint: stableFingerprintBytes(bytes), afterSha256: sha256Hex(bytes) }))
  };
  plan.planFingerprint = sha256Hex(utf8Bytes(JSON.stringify(plan)));
  const roots = new Map([[PARTICIPANT, workspaceRoot]]);
  const transactionId = createLineageMaintenanceTransactionId(plan.planFingerprint);
  const workspaceIds = [PARTICIPANT];
  // Recheck the state directory before acquiring the shared filesystem lock.
  await assertAuthorSnapshot(workspaceRoot, state);
  const lock = await acquireLineageMaintenanceWorkspaceLocks({ workspaceIds, roots, transactionId, planFingerprint: plan.planFingerprint });
  if (lock.status !== 'ready') throw Error(`portable.cli.author.commit.lock-blocked:${JSON.stringify(lock.findings)}`);
  let journals = new Map(), mutated = false, releaseLock = true;
  const phase = async name => {
    await updateLineageMaintenanceTransactionPhase(journals, name);
    if (onPhase) await onPhase(name);
  };
  const verifyInputs = async () => {
    for (const snapshot of snapshots) await assertAuthorSnapshot(workspaceRoot, snapshot);
    await validateInputs();
  };
  try {
    await verifyInputs();
    if (!changes.length) return;
    journals = await initializeLineageMaintenanceTransaction({ transactionId, plan, roots, workspaceIds, affected: plan.changes });
    const journal = journals.get(PARTICIPANT);
    for (const {snapshot, bytes} of changes) {
      const staged = transactionStagePath(journal, snapshot.relative);
      await writeFileDurable(staged, bytes);
      if (snapshot.mode !== null) await chmod(staged, snapshot.mode);
    }
    await phase('prepared');
    await verifyInputs();
    // Move existing inputs to the durable backup, then verify the actual
    // moved bytes. A racing uncooperative edit is retained, never deleted.
    for (const {snapshot} of changes) {
      await assertAuthorSnapshot(workspaceRoot, snapshot);
      if (snapshot.bytes === null) continue;
      const live = path.join(workspaceRoot, snapshot.relative);
      const backup = transactionBackupPath(journal, snapshot.relative);
      await mkdir(path.dirname(backup), { recursive: true });
      await rename(live, backup);
      mutated = true;
      await syncDirectory(path.dirname(live));
      await syncDirectory(path.dirname(backup));
      if (!(await readFile(backup)).equals(snapshot.bytes)) throw Error(`portable.cli.author.commit.backup-drift:${snapshot.relative}`);
    }
    await phase('sources-staged');
    for (const {snapshot} of changes) {
      const live = path.join(workspaceRoot, snapshot.relative);
      await assertAuthorSnapshot(workspaceRoot, { relative: snapshot.relative, bytes: null, mode: null });
      await mkdir(path.dirname(live), { recursive: true });
      await link(transactionStagePath(journal, snapshot.relative), live);
      mutated = true;
      await syncDirectory(path.dirname(live));
      if (onPhase) await onPhase(snapshot === artifact ? 'artifact-published' : snapshot === state ? 'state-published' : 'dependent-published');
    }
    await phase('outputs-written');
    for (const {snapshot, bytes} of changes) {
      const actual = await readAuthorSnapshot(workspaceRoot, snapshot.relative);
      if (!equalBytes(actual.bytes, bytes)) throw Error(`portable.cli.author.commit.output-drift:${snapshot.relative}`);
    }
    // Unchanged files are still inputs to the coherent result.
    for (const snapshot of snapshots.filter(s => !changes.some(c => c.snapshot === s))) await assertAuthorSnapshot(workspaceRoot, snapshot);
    await updateLineageMaintenanceTransactionPhase(journals, 'committed');
    await cleanupLineageMaintenanceTransaction(journals);
  } catch (error) {
    if (journals.size) {
      if (!mutated) await cleanupLineageMaintenanceTransaction(journals);
      else {
        // If automatic recovery cannot establish ownership, leave the durable
        // journal, backup and lock intact instead of deleting a later edit.
        releaseLock = false;
        let rollback;
        try { rollback = await rollbackLineageMaintenanceTransaction(journals, roots, { transactionId, planFingerprint: plan.planFingerprint }); }
        catch (recoveryError) { throw Error(`portable.cli.author.commit.recovery-required:${transactionId}:${recoveryError.message}`, { cause: error }); }
        if (rollback.status !== 'ready') throw Error(`portable.cli.author.commit.recovery-required:${transactionId}:${JSON.stringify(rollback.findings)}`, { cause: error });
        releaseLock = true;
      }
    }
    throw error;
  } finally {
    if (releaseLock) await releaseLineageMaintenanceWorkspaceLocks(lock.acquired, transactionId);
  }
}
