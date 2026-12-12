import { projectWorkspaceSnapshotContinuity } from '../../handoff/workspaceSnapshotContinuity.js';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readFile, readdir, realpath, stat } from 'node:fs/promises';
import { decodeZipBufferEntries } from '../../../../adapters/archive/archive.adapter.js';
import { inspectHandoffPackageV1 } from '../../handoff/handoffPackageV1.inspect.js';
import { resolveHandoffWorkspaceEntry } from '../../handoff/workspaceByteProvider.js';
import { projectPortableCliOperation } from './cli.invocation.js';

async function regularFileInfo(file, retainBytes = false) {
  try {
    const resolved = await realpath(file);
    const info = await stat(resolved);
    if (!info.isFile()) return null;
    const bytes = await readFile(resolved);
    return Object.freeze({ resolved, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), ...(retainBytes ? { data: bytes } : {}) });
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
}

async function boundedTraceCandidates(root) {
  const base = path.join(root, '.topics');
  const pending = [base];
  const matches = [];
  let inspected = 0;
  while (pending.length) {
    if (inspected >= 1500) return Object.freeze({ count: matches.length, truncated: true, paths: Object.freeze(matches.slice(0, 12)) });
    const dir = pending.pop();
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); }
    catch (error) { if (error?.code === 'ENOENT') continue; throw error; }
    for (const entry of entries) {
      inspected++;
      if (entry.isSymbolicLink()) continue;
      const item = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === '.tiinex' || entry.name === 'node_modules') continue;
        pending.push(item);
      } else if (entry.isFile() && entry.name.endsWith('.trace.md')) {
        matches.push(path.relative(root, item).split(path.sep).join('/'));
      }
    }
  }
  matches.sort();
  return Object.freeze({ count: matches.length, truncated: false, paths: Object.freeze(matches.slice(0, 12)) });
}

// Only exact carrier bytes captured for this invocation are inspected. A match
// proves one explicitly bound member, never complete work or actual delivery.
async function verifyCarrierMember(carrier, workspaceId, relative, artifact) {
  const base = { state: carrier ? 'provided-unverified' : 'not-provided-or-missing', sha256: carrier?.sha256 || '', verification: 'not-tested', receiverSourceCoverage: 'not-tested' };
  if (!carrier) return Object.freeze(base);
  if (!workspaceId || !relative || !artifact) return Object.freeze({ ...base, reason: 'explicit-workspace-id-and-local-member-required' });
  try {
    const decoded = await decodeZipBufferEntries(carrier.data, { source: 'portable-deliverable-review' });
    if (decoded.errors.length || decoded.warnings.length) return Object.freeze({ ...base, verification: 'blocked', reason: 'carrier-archive-decode-findings', findingCodes: Object.freeze([...decoded.errors, ...decoded.warnings].map(x => x.code)) });
    const inspected = inspectHandoffPackageV1({ files: decoded.entries.map(e => ({ path: e.path, data: e.bytes })) });
    if (inspected.status !== 'valid') return Object.freeze({ ...base, verification: 'blocked', reason: 'carrier-package-v1-invalid', findingCodes: Object.freeze((inspected.findings || []).map(x => x.code)) });
    const member = resolveHandoffWorkspaceEntry(inspected.workspaceByteProvider, workspaceId, relative);
    const binding = { ...base, state: 'provided-inspected', verification: 'package-v1-valid', workspaceId, workspaceRelativePath: relative, workspaceContinuity: projectWorkspaceSnapshotContinuity(inspected) };
    if (member.state !== 'qualified') return Object.freeze({ ...binding, receiverSourceCoverage: 'member-unresolved', reason: member.reason || member.state });
    const exact = member.bytes === artifact.bytes && member.sha256 === artifact.sha256;
    return Object.freeze({ ...binding, receiverSourceCoverage: exact ? 'exact-member-match' : 'member-byte-mismatch', memberBytes: member.bytes, memberSha256: member.sha256, boundary: 'Exact member bytes in the supplied, locally inspected carrier only; not evidence of full working-set sufficiency, delivery, acceptance or authority.' });
  } catch (error) {
    return Object.freeze({ ...base, verification: 'blocked', reason: 'carrier-inspection-failed', detail: String(error?.message || error) });
  }
}

export async function runDeliverableContinuityReviewCli(parsed = {}, runtime = {}) {
  const artifactInput = String(parsed.flags?.artifact || parsed.positionals?.[0] || '').trim();
  const workspaceInput = String(parsed.flags?.workspace || parsed.positionals?.[1] || '').trim();
  if (!artifactInput || !workspaceInput) throw new Error('portable.deliverable-review.artifact-and-workspace-required');
  const artifactPath = path.resolve(artifactInput);
  const workspacePath = path.resolve(workspaceInput);
  const artifact = await regularFileInfo(artifactPath);
  let workspaceRoot = '';
  try { workspaceRoot = await realpath(workspacePath); }
  catch (error) { if (error?.code !== 'ENOENT') throw error; }
  const workspaceFile = workspaceRoot ? await stat(workspaceRoot) : null;
  if (workspaceFile && !workspaceFile.isDirectory()) throw new Error('portable.deliverable-review.workspace-not-directory');
  const relative = artifact && workspaceRoot ? path.relative(workspaceRoot, artifact.resolved) : '';
  const inWorkspace = Boolean(artifact && workspaceRoot && relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
  const records = workspaceRoot ? await boundedTraceCandidates(workspaceRoot) : Object.freeze({count:0,truncated:false,paths:Object.freeze([])});
  const carrierInput = String(parsed.flags?.carrier || '').trim();
  const carrier = carrierInput ? await regularFileInfo(path.resolve(carrierInput), true) : null;
  const workspaceId = typeof parsed.flags?.['workspace-id'] === 'string' ? parsed.flags['workspace-id'].trim() : '';
  const relativePath = inWorkspace ? relative.split(path.sep).join('/') : '';
  const carrierReview = await verifyCarrierMember(carrier, workspaceId, relativePath, artifact);
  const eligibleForDecision = Boolean(artifact && workspaceRoot);
  const needsMaterialInclusion = Boolean(artifact && !inWorkspace);
  const exactMemberVerified = carrierReview.receiverSourceCoverage === 'exact-member-match';
  const localLineagePassed = carrierReview.workspaceContinuity?.state === 'local-trace-check-passed';
  const memberCheckComplete = exactMemberVerified && localLineagePassed;
  // An exact carried-member match completes only this mechanical check. Do
  // not restart authoring or manufacture for a member already verified; keep
  // the actual source-closure and delivery decision explicit and separate.
  const advice = exactMemberVerified && carrierReview.workspaceContinuity?.state === 'local-attention-required'
    ? 'Exact member bytes are present, but carried local trace lineage has findings. Inspect their relevance and resolve the affected local closure or explicitly disclose the remaining obligation; a recovery checkpoint may preserve the unfinished state, not certify final continuity.'
    : exactMemberVerified
    ? 'The exact local member is already verified in the supplied carrier. Do not reauthor, remanufacture or repeat this check solely to establish its presence. Assess the remaining actual source dependencies, receiver scope and semantic readiness within the existing delegated work; if they qualify, use the existing carrier. Otherwise resolve or disclose the affected boundary. This local assessment does not require a new operator decision or a separate recipient session unless the actual goal or authority requires one.'
    : !eligibleForDecision
      ? 'Resolve the missing local artifact or Workspace before deciding continuity. No recoverable result has been established.'
      : needsMaterialInclusion
        ? 'The actual file is outside the specified Workspace. If it is reusable and may be included, choose the actual qualified owner and preserve the file there, or disclose why it must remain separate. Do not create a duplicate Topic just to make a useful ordinary file discoverable.'
        : carrierReview.verification === 'blocked' || ['member-unresolved', 'member-byte-mismatch'].includes(carrierReview.receiverSourceCoverage)
          ? 'The supplied carrier has not established this exact local member. Resolve the specific inspection or member finding, then verify the corrected carrier. Do not declare the result recoverable or create redundant knowledge to compensate for missing bytes.'
          : 'If the actual file is a reusable result and local writes are permitted, preserve it in the appropriate qualified Workspace and manufacture a carrier with its necessary source dependencies. Author or revise a semantic artifact only when its independent meaning warrants it, using qualified schema and Parent; an ordinary useful file does not require a duplicate Topic. Otherwise state a concrete reason to defer.';
  return Object.freeze({
    schema: 'tiinex.portable.operation.result.v1',
    operation: 'review-deliverable-continuity',
    // 'reviewed' is scoped to the completed mechanical member check, not
    // semantic readiness. Preserve the existing attention and missing-input
    // states when that check has not completed.
    status: !eligibleForDecision ? 'blocked' : memberCheckComplete ? 'reviewed' : 'decision-required',
    readOnly: true,
    artifact: Object.freeze({ inputPath: artifactPath, state: artifact ? 'present' : 'missing', bytes: artifact?.bytes || 0, sha256: artifact?.sha256 || '' }),
    workspace: Object.freeze({ inputPath: workspacePath, state: workspaceRoot ? 'present' : 'missing', artifactInWorkspace: inWorkspace, artifactRelativePath: inWorkspace ? relative.split(path.sep).join('/') : '', traceCandidates: records, qualification: 'not-tested' }),
    carrier: carrierReview,
    ...(artifact && inWorkspace && workspaceId && !exactMemberVerified ? { nextCarrierReview: projectPortableCliOperation(runtime, 'review-deliverable', ['--artifact', artifactPath, '--workspace', workspacePath, '--workspace-id', workspaceId, '--carrier', '<manufactured-carrier-path>']) } : {}),
    decision: Object.freeze({
      kind: !eligibleForDecision ? 'resolve-missing-input-before-continuity-decision' : memberCheckComplete ? 'assess-remaining-source-and-use-scope' : 'qualify-or-explain-exception-before-declaring-recoverable',
      materialRisk: needsMaterialInclusion ? 'artifact-not-within-specified-workspace' : (carrierReview.receiverSourceCoverage === 'exact-member-match' ? (carrierReview.workspaceContinuity?.state === 'local-attention-required' ? 'exact-member-present-local-lineage-findings-require-review' : 'exact-member-present-full-working-set-not-established') : artifact ? 'artifact-present-in-workspace-does-not-prove-carrier-inclusion' : 'artifact-not-readable'),
      advice,
      receiverTest: 'Assess whether the intended recipient could recover the required bytes and sources from the delivered ZIP. Use the actual member and dependency evidence for the declared scope; a carrier path, trace candidate or package roundtrip alone does not establish semantic sufficiency. A fresh independent recipient trial is stronger optional evidence, not an additional gate created by this read-only check.'
    }),
    boundary: 'Read-only local file and trace-candidate inventory, with optional exact member verification in an explicitly bound Package V1 carrier. The optional carrier check also inspects carried local trace lineage; it does not certify complete recovery, monitor future output, change host delivery behavior, or compel the assistant to invoke this command.'
  });
}
