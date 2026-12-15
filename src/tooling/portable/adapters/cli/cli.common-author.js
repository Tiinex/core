import { inspectPortableOutputPath, assertPortableOutputPath } from '../../../../workspaces/path.portability.js';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArtifactMarkdown } from '../../../../artifacts/artifact.parse.js';
import { replaceQualifiedArtifactBody } from '../../../../artifacts/artifact.bodyRevision.js';
import { buildArtifactCreationContract } from '../../../../schemas/creation.contracts.js';
import { schemaReferenceAuthorityForRegisteredSchema } from '../../../../schemas/creation.schemaReferences.js';
import { renderArtifactCreationDraftMarkdown } from '../../../../schemas/creation.renderer.js';
import { canonicalC14nV2SelfState } from '../../../../integrity/integrity.c14nV2.js';
import { sha256Hex, utf8Bytes } from '../../../../export/package.bytes.js';
import { resolveSchemaModule } from '../../../../schemas/resolver.js';
import { projectPortableSchemaRegistryMaterial } from '../../schema/registry.material.js';
import { loadNodePortableInput } from '../../input/node.input.js';
import { runPortableOperation } from '../../operation.catalog.js';
import { markPortableBootstrapCanonicalSource } from '../../providers/schema.bootstrap.provenance.js';
import { allocateContinuationPath, allocateDirectoryArtifactPath } from '../../../../transitions/record.transitions.js';
import { classifyParentRecoveryReference, isQualifiedVersionStableParentRecoveryReference } from '../../../../lineage/parentRecoveryReference.js';
import { creationSchemaReferenceValidationContext } from '../../draft/draft.validation-context.js';
import { historicalDeclaredSchemaReferenceAuthority, isQualifiedIdentifierOnlyHistoricalSchemaReferenceAuthority, qualifiedIdentifierOnlyHistoricalSchemaReferenceAuthority } from '../../../../schemas/schema.reference.js';
import { validatePreparedReturnBodyAuthority } from './cli.prepare-return.js';
import { qualifyLocalCreationReferences } from './cli.local-creation-references.js';
import { qualifyReductionSourceContext } from '../../reduction/reduction.sourceContext.js';
import { projectPortableAuthoringParent } from '../../editor/authoring.parent.js';
import { readAuthorSnapshot, assertAuthorSnapshot, commitQualifiedAuthor } from '../node/author.transaction.js';
import { inspectPendingLocalTransaction } from '../node/lineage.maintenance.transaction.js';
import { discoverWorkspaceArtifactCandidates } from '../node/workspaceArtifact.discovery.js';
import { inspectPortableLineageIntegrity } from '../../lineage/lineage.integrity.plan.js';
import { projectPortableCliOperation } from './cli.invocation.js';
import { projectBodyReferenceCandidates } from '../../lineage/asset.reference-rebind.js';
import { projectPortableEditorAssistance } from '../../editor/editor.assistance.js';

const STATE_RELATIVE_PATH = '.tiinex/continuation.json';
async function assertAuthorUnlocked(workspaceRoot) {
  const pending = await inspectPendingLocalTransaction(workspaceRoot);
  if (pending) throw Error(`portable.cli.author.commit.lock-blocked:${pending}: active or unrecovered local transaction; inspect the lock/journal and recover before authoring`);
}

// A root selector is a write boundary, not a best-effort CLI hint. In particular,
// --root is the same explicit selector used by other portable operations; it
// must never be silently discarded in favor of the process working directory.
const AUTHOR_FLAGS = new Set([
  'workspace', 'root', 'schema', 'path', 'directory', 'dir', 'body', 'content',
  'title', 'summary', 'why', 'authors', 'created-at', 'status', 'transition',
  'parent', 'no-parent', 'parent-source', 'parent-file', 'parent-reference', 'parent-permalink',
  'historical-parent-proof', 'overwrite', 'revision-review', 'preflight', 'validate-only', 'keep-invalid',
  'max-files', 'max-text-bytes', 'expected-absolute-path', 'expected-before-sha256', 'expected-after-sha256',
  'json', 'compact', 'full', 'content-sources', 'content-roots', 'decision-context'
]);

export function resolveAuthorWorkspaceRoot(parsed = {}) {
  const flags = parsed.flags || {};
  const unknown = Object.keys(flags).filter(key => !AUTHOR_FLAGS.has(key));
  if (unknown.length) throw Error(`portable.cli.author.argument.unsupported:${unknown.join(',')}: use author --help; no write performed`);
  if (parsed.repeatedFlags?.length) throw Error(`portable.cli.author.argument.repeated:${parsed.repeatedFlags.join(',')}: no write performed`);
  for (const key of ['preflight','validate-only','overwrite','keep-invalid','no-parent']) {
    if (Object.hasOwn(flags,key) && flags[key] !== true && flags[key] !== false)
      throw Error(`portable.cli.author.argument.boolean-required:${key}`);
  }
  const positionals = parsed.positionals || [];
  if (positionals.length > 2) throw Error('portable.cli.author.positionals.invalid: expected <workspace-dir> and optional artifact path');
  const selectors = [
    ...(positionals.length ? [['workspace-dir', positionals[0]]] : []),
    ...['workspace', 'root'].filter(key => Object.hasOwn(flags, key)).map(key => [key, flags[key]])
  ];
  if (!selectors.length) throw Error('portable.cli.author.workspace.required: supply <workspace-dir>, --workspace <dir>, or --root <dir>; use . explicitly for the current directory');
  for (const [key, value] of selectors) {
    if (typeof value !== 'string' || !value.trim()) throw Error(`portable.cli.author.workspace.invalid:${key}`);
  }
  const roots = selectors.map(([,value]) => path.resolve(value));
  if (roots.some(root => root !== roots[0])) throw Error('portable.cli.author.workspace.conflict: explicit Workspace selectors disagree; no write performed');
  return roots[0];
}

export async function runCommonAuthorCli(parsed = {}, runtime = {}) {
  const flags = parsed.flags || {};
  const workspaceRoot = resolveAuthorWorkspaceRoot(parsed);
  await assertAuthorUnlocked(workspaceRoot);
  const stateSnapshot = await readAuthorSnapshot(workspaceRoot, STATE_RELATIVE_PATH);
  const state = readContinuationState(stateSnapshot);
  const pathSelectors = [...(parsed.positionals?.length > 1 ? [parsed.positionals[1]] : []), ...(Object.hasOwn(flags,'path') ? [flags.path] : [])];
  const directorySelectors = ['directory','dir'].filter(key=>Object.hasOwn(flags,key)).map(key=>flags[key]);
  if (pathSelectors.length && directorySelectors.length) throw Error('portable.cli.author.path-and-directory.conflict');
  const normalizeTargets = selectors => selectors.map(value => {
    if (typeof value !== 'string' || !normalizeWorkspaceRelativePath(value)) throw Error('portable.cli.author.destination.invalid');
    return normalizeWorkspaceRelativePath(value);
  });
  const requestedPaths = normalizeTargets(pathSelectors), requestedDirectories = normalizeTargets(directorySelectors);
  if (new Set(requestedPaths).size > 1 || new Set(requestedDirectories).size > 1) throw Error('portable.cli.author.destination.conflict');
  const requestedArtifactRelativePath = requestedPaths[0] || '';
  const targetDirectory = requestedDirectories[0] || '';
  const bodyPath = String(flags.body || flags.content || '').trim();
  if (!requestedArtifactRelativePath && !targetDirectory) throw new Error('portable.cli.author.path-or-directory.required');
  // Omitting --schema is an exact body-only revision, never new creation or
  // implicit schema migration. Bind the real predecessor before interpretation.
  const bodyOnlyRevision = !Object.hasOwn(flags, 'schema') && flags.overwrite === true && Boolean(requestedArtifactRelativePath);
  if (!bodyOnlyRevision && !String(flags.schema || '').trim()) throw Error('portable.cli.author.schema.required');
  if (bodyOnlyRevision && ['title','summary','why','authors','created-at','status','transition','parent','no-parent','parent-source','parent-file','parent-reference','parent-permalink','historical-parent-proof','keep-invalid'].some(key => Object.hasOwn(flags,key))) throw Error('portable.cli.author.body-revision.metadata-flags: use explicit --schema for an intentional metadata, Parent or diagnostic change');
  for (const key of ['expected-before-sha256','expected-after-sha256']) {
    if (Object.hasOwn(flags,key) && (!bodyOnlyRevision || typeof flags[key] !== 'string' || !/^[a-f0-9]{64}$/.test(flags[key]))) throw Error(`portable.cli.author.body-revision.invalid-binding:${key}`);
  }
  if (requestedArtifactRelativePath && !flags.overwrite) {
    const portability = inspectPortableOutputPath(requestedArtifactRelativePath, {absolutePath:safeWorkspaceTarget(workspaceRoot,requestedArtifactRelativePath),kind:'lineage'});
    if (portability.state === 'blocked') return blockedAuthorPath(workspaceRoot, requestedArtifactRelativePath, portability);
  }
  let exactPredecessor = null;
  if (requestedArtifactRelativePath) {
    try { exactPredecessor = await readAuthorSnapshot(workspaceRoot, requestedArtifactRelativePath); }
    catch (error) {
      const portability = inspectPortableOutputPath(requestedArtifactRelativePath,{absolutePath:safeWorkspaceTarget(workspaceRoot,requestedArtifactRelativePath),kind:'lineage'});
      if (error?.code === 'ENAMETOOLONG' && portability.state === 'blocked') return blockedAuthorPath(workspaceRoot,requestedArtifactRelativePath,portability);
      throw error;
    }
  }
  if (exactPredecessor?.bytes != null && !flags.overwrite) throw Error(`portable.cli.author.path.exists:${requestedArtifactRelativePath}`);
  const retained = bodyOnlyRevision ? qualifyBodyRevisionPredecessor(exactPredecessor) : null;
  if (flags['expected-before-sha256'] && flags['expected-before-sha256'] !== sha256Hex(exactPredecessor.bytes)) throw Error('portable.cli.author.body-revision.preimage-drift');
  const schemaId = retained?.envelope.current.schema.id || String(flags.schema || '').trim();
  if (!bodyPath) throw new Error('portable.cli.author.body.required');
  const bodyMarkdown = (await readFile(path.resolve(bodyPath), 'utf8')).trim();
  if (!bodyMarkdown) throw new Error('portable.cli.author.body.empty');
  if (bodyOnlyRevision && /^#\s+Continuity (?:Context|Integrity)\s*$/m.test(bodyMarkdown.replace(/\r\n?/g,'\n'))) throw Error('portable.cli.author.body-revision.body-only-required');
  if (schemaId === 'tiinex.reduction.v1') {
    const reductionSourceContext = qualifyReductionSourceContext(bodyMarkdown);
    if (!reductionSourceContext.qualified) throw new Error(`portable.cli.author.reduction-source-context.invalid:${reductionSourceContext.findings.join(',')}`);
  }
  if (schemaId === 'tiinex.handoff.v1' && /(?:<<TIINEX_REQUIRED:[A-Z0-9_]+>>|TIINEX_REQUIRED_[A-Z0-9_]+)/.test(bodyMarkdown)) throw new Error('portable.cli.author.return-scaffold.incomplete: replace every <<TIINEX_REQUIRED:...>> marker with exact supported return semantics before authoring.');
  const preparedReturn = schemaId === 'tiinex.handoff.v1'
    ? await validatePreparedReturnBodyAuthority({ workspaceRoot, state, bodyPath: path.resolve(bodyPath), bodyMarkdown })
    : null;
  const title = String(flags.title || firstHeading(bodyMarkdown) || state?.roleLabel || schemaId).trim();

  // An exact overwrite target is a revision of existing material, not a new
  // continuation from the session's last authored artifact. Bind its preimage
  // before choosing a Parent so an omitted selector cannot detach/reparent it.
  const implicitOverwriteParent = exactPredecessor?.bytes != null && flags.overwrite
    && !Object.prototype.hasOwnProperty.call(flags, 'parent') && !flags['no-parent']
    ? recoverImplicitOverwriteParent(exactPredecessor)
    : null;
  const parentReference = implicitOverwriteParent
    ? implicitOverwriteParent.reference
    : resolveParentReference(flags, state);
  if (preparedReturn?.applies) {
    const expectedDirectory = preparedReturn.authority.authoredDirectory;
    const observedDirectory = requestedArtifactRelativePath ? path.posix.dirname(requestedArtifactRelativePath) : targetDirectory;
    if (observedDirectory !== expectedDirectory) throw new Error('portable.cli.author.return-scaffold.directory-mismatch');
    if (parentReference !== preparedReturn.authority.causalParentPath) throw new Error('portable.cli.author.return-scaffold.causal-parent-mismatch');
  }
  const parentSource = String(flags['parent-source'] || flags['parent-file'] || '').trim();
  const parentPublishedReference = String(flags['parent-reference'] || flags['parent-permalink'] || '').trim();
  if (isWorkspaceQualifiedReference(parentReference) && !parentSource) throw new Error(`portable.cli.author.parent-source.required: --parent ${parentReference} names an explicit cross-Workspace Parent. Supply --parent-source <local-file> containing the exact qualified Parent bytes; Tooling will not discover or fetch that Parent automatically.`);
  if (isWorkspaceQualifiedReference(parentReference) && !parentPublishedReference) throw new Error(`portable.cli.author.parent-reference.required: --parent ${parentReference} is a cross-Workspace selector and cannot become a durable recovery locator. Supply --parent-reference <commit-pinned browse+git permalink> for the exact Parent representation.`);
  if (parentPublishedReference && !parentReference) throw new Error('portable.cli.author.parent.required: --parent-reference supplies durable Parent recovery authority but no semantic Parent selector. Supply --parent <workspace::path|relative-path> explicitly.');
  if (parentPublishedReference && !isQualifiedVersionStableParentRecoveryReference(parentPublishedReference)) throw new Error('portable.cli.author.parent-reference.unqualified: --parent-reference must be a version-stable external recovery locator. Current common authoring accepts commit-pinned GitHub browse+git blob permalinks.');
  if (parentSource && !parentReference) throw new Error('portable.cli.author.parent.required: --parent-source supplies Parent bytes but no semantic Parent reference. Supply --parent <workspace::path|relative-path> explicitly; Tooling will not infer Parent identity from the source file.');
  if (isWorkspaceQualifiedReference(parentReference) && !requestedArtifactRelativePath && !targetDirectory) throw new Error('portable.cli.author.cross-workspace-parent.target-required');
  const parentPath = parentReference ? (parentSource ? path.resolve(parentSource) : safeWorkspaceTarget(workspaceRoot, parentReference)) : '';
  const artifactRelativePath = requestedArtifactRelativePath || await allocateArtifactRelativePath({ workspaceRoot, targetDirectory, parentRelativePath: parentReference, schemaId, title });
  const artifactPath = safeWorkspaceTarget(workspaceRoot, artifactRelativePath);
  const filenamePortability = inspectPortableOutputPath(artifactRelativePath, {absolutePath:artifactPath,kind:'lineage'});
  if ((!exactPredecessor || exactPredecessor.bytes === null) && filenamePortability.state === 'blocked') {
    const directory = path.posix.dirname(artifactRelativePath);
    const existingPaths = await directoryArtifactPaths(workspaceRoot,directory);
    const majorPath = allocateDirectoryArtifactPath({targetDirectory:directory,targetId:schemaId,targetLabel:labelFromSchemaId(schemaId),title},{existingPaths}).path;
    const majorPortability = inspectPortableOutputPath(majorPath,{absolutePath:safeWorkspaceTarget(workspaceRoot,majorPath),kind:'lineage'});
    return blockedAuthorPath(workspaceRoot,artifactRelativePath,filenamePortability,majorPortability.state==='blocked'?null:{path:majorPath,parentPath:parentReference,requiresNewPreflight:true});
  }
  if (Object.hasOwn(flags, 'expected-absolute-path')) {
    const expected = flags['expected-absolute-path'];
    if (typeof expected !== 'string' || !path.isAbsolute(expected) || path.normalize(expected) !== artifactPath)
      throw Error('portable.cli.author.destination-mismatch: --expected-absolute-path must match the resolved absolute artifact path from preflight. No write performed.');
  }
  if (artifactRelativePath.toLowerCase().startsWith('.tiinex/') || (parentPath && (artifactPath === parentPath || (process.platform === 'win32' && artifactPath.toLowerCase() === parentPath.toLowerCase())))) throw Error('portable.cli.author.path.conflict');
  const predecessor = exactPredecessor || await readAuthorSnapshot(workspaceRoot, artifactRelativePath);
  if (Object.hasOwn(flags, 'revision-review') && (!flags.overwrite || predecessor.bytes === null || typeof flags['revision-review'] !== 'string' || !flags['revision-review'].trim())) throw Error('portable.cli.author.revision-review.requires-existing-overwrite');
  if (predecessor.bytes !== null && (!flags.overwrite || !exactPredecessor)) throw Error(`portable.cli.author.path.exists:${artifactRelativePath}`);
  const implicitParentSnapshot = implicitOverwriteParent?.reference && !parentSource
    ? await readAuthorSnapshot(workspaceRoot, implicitOverwriteParent.reference)
    : null;
  if (implicitParentSnapshot && implicitParentSnapshot.bytes === null) throw Error(`portable.cli.author.overwrite.parent.source-unavailable:${implicitOverwriteParent.reference}`);
  const parentBytes = implicitParentSnapshot ? implicitParentSnapshot.bytes : parentPath ? await readFile(parentPath) : null;
  let parentRecord = parentPath ? await parentRecordFromArtifact(parentPath, parentReference, { workspaceRoot, childRelativePath: artifactRelativePath, runtime, publishedReference: parentPublishedReference, markdown: parentBytes.toString('utf8') }) : {};
  // An exact historical Parent schema may be equivalent to the registered
  // contract while retaining a different immutable commit locator. Accept
  // only an already-qualified historical repository-read proof; never promote
  // an old schema ID, locator or unverified caller assertion to authority.
  const historicalProofPath = String(flags['historical-parent-proof'] || '').trim();
  let historicalParentQualification = null;
  if (historicalProofPath) {
    if (!parentPath) throw new Error('portable.cli.author.historical-parent-proof.parent-required');
    const historicalSchemaSource = JSON.parse(await readFile(path.resolve(historicalProofPath), 'utf8'));
    const projection = projectPortableAuthoringParent({
      records: [{ path: parentReference, markdown: parentRecord.markdown }],
      reference: parentReference,
      ...(parentPublishedReference ? { publishedReference: parentPublishedReference } : {}),
      historicalSchemaSource
    });
    if (projection.status !== 'ready' || !projection.parentRecord) {
      const reason = projection.historicalSourceRecovery?.status || projection.findings?.[0]?.code || 'unqualified';
      throw new Error(`portable.cli.author.historical-parent-proof.unqualified:${reason}`);
    }
    parentRecord = projection.parentRecord;
    historicalParentQualification = projection;
  }
  const transitionType = String(flags.transition || defaultTransition(schemaId, Boolean(parentPath))).trim();
  const contract = buildArtifactCreationContract({ schemaId, transitionType });
  assertAuthorCreationContractReady(contract, runtime, schemaId);
  // A declared immutable historical Parent schema target is not made current
  // merely because the child schema qualifies. Compare against the Parent's
  // own exact registered schema authority, not the unrelated child's schema.
  // Identifier-only historical Parents retain their separate bounded rules.
  const parentSchemaId = String(parentRecord.schemaId || parentRecord.currentSchemaId || '');
  const historicalParentTarget = String(parentRecord.schemaReferenceAuthority?.preferredTarget || '');
  if (historicalParentTarget && historicalParentTarget.endsWith(`/${parentSchemaId}.schema.md`) && !historicalParentQualification && !sameExactSchemaReferenceAuthority(
    parentRecord.schemaReferenceAuthority,
    schemaReferenceAuthorityForRegisteredSchema(parentSchemaId),
    parentSchemaId
  )) {
    throw new Error(`portable.cli.author.parent.schema-revision-unqualified:${parentSchemaId}: A declared immutable Parent Current Schema target does not match the qualified current registered Parent schema authority. Verify exact historical schema bytes through the designated read-only historical-schema workflow; do not infer equivalence from the schema ID or child contract.`);
  }
  const summary = retained ? retained.envelope.current.summary : String(flags.summary || title).trim();
  // Omission is different from an invalid explicit attribution. Preserve the
  // existing qualified continuation default, but never invent authors from a
  // Workspace descriptor. The shared renderer permits an omitted Authors field.
  if (Object.hasOwn(flags, 'authors') && (typeof flags.authors !== 'string' || !flags.authors.trim() || /[\r\n]/.test(flags.authors))) throw Error('portable.cli.author.authors.invalid: supply a nonempty one-line author or omit --authors');
  const authors = (retained ? retained.envelope.current.authorsRaw : String(flags.authors || state?.roleLabel || '').trim()) || undefined;
  const why = retained ? retained.envelope.current.why : Object.prototype.hasOwnProperty.call(flags, 'why') ? String(flags.why || '').trim() : '';
  const status = retained ? retained.envelope.current.status : String(flags.status || 'ready/local').trim();
  const preflightOnly = flags.preflight === true || flags['validate-only'] === true;

  const rendered = renderArtifactCreationDraftMarkdown(contract, {
    currentSchemaId: schemaId,
    parentRecord,
    childPath: artifactRelativePath,
    bodyMarkdown,
    title,
    summary,
    authors,
    why,
    status,
    createdAt: flags['created-at'] || (predecessor.bytes !== null ? parseArtifactMarkdown(predecessor.bytes.toString('utf8')).envelope?.current?.createdAt : null) || new Date()
  });
  // The normal renderer must independently agree with the existing Parent
  // witness. Preserve the actual envelope/footer instead of re-rendering
  // omitted Current metadata or silently upgrading a historical schema.
  if (implicitOverwriteParent) assertImplicitOverwriteParent(implicitOverwriteParent, rendered);
  const markdown = retained ? renderBodyRevision(retained, rendered, bodyMarkdown) : rendered;
  if (flags['expected-after-sha256'] && flags['expected-after-sha256'] !== sha256Hex(utf8Bytes(markdown))) throw Error('portable.cli.author.body-revision.candidate-drift');
  const referenceQualification = await qualifyLocalCreationReferences({ contract, markdown, workspaceRoot, artifactRelativePath });
  if (referenceQualification.state !== 'qualified') {
    // Fail before writing the candidate; preflight and normal author use this
    // same source-boundary check. Do not keep an invalid local reference.
    const failure = referenceQualification.findings[0];
    throw new Error(`portable.cli.author.${failure.code}:${failure.field}:${failure.reference}`);
  }
  const selfIntegrity = canonicalC14nV2SelfState(markdown);
  if (selfIntegrity.state !== 'verified') throw new Error(`portable.cli.author.integrity.${selfIntegrity.reason || selfIntegrity.state}`);

  // The audit input retains the same single-file name and rendered bytes as
  // the old disk-loaded candidate, without claiming a live-file locator.
  // Do not turn a text-limit failure into an empty successful audit.
  const maxTextBytes = Number.parseInt(flags['max-text-bytes'], 10);
  const size = Buffer.byteLength(markdown, 'utf8');
  if (size > (maxTextBytes > 0 ? maxTextBytes : 4 * 1024 * 1024)) throw Error('portable.cli.author.candidate.text-limit');
  if (!/\.(?:md|markdown)$/i.test(artifactRelativePath)) throw Error('portable.cli.author.candidate.markdown-path-required');
  const auditMaterial = Object.freeze({ files: Object.freeze([{ path: path.basename(artifactPath), content: markdown, size, sourceMode: 'portable-node-local' }]), findings: Object.freeze([]), sourceMode: 'portable-node-local' });
  const verifyPredecessor = async () => {
    await assertAuthorUnlocked(workspaceRoot);
    await assertAuthorSnapshot(workspaceRoot, predecessor);
    await assertAuthorSnapshot(workspaceRoot, stateSnapshot);
  };
  const verifySourceInputs = async () => {
    if (implicitParentSnapshot) await assertAuthorSnapshot(workspaceRoot, implicitParentSnapshot);
    else if (parentBytes && !(await readFile(parentPath)).equals(parentBytes)) throw Error('portable.cli.author.parent.input-drift');
    const currentReferences = await qualifyLocalCreationReferences({ contract, markdown, workspaceRoot, artifactRelativePath });
    if (currentReferences.state !== 'qualified') throw Error('portable.cli.author.local-reference.input-drift');
  };
  const predecessorReceipt = Object.freeze({ present: predecessor.bytes !== null, disposition: predecessor.bytes === null ? 'absent' : 'preserved' });
  let audit, stage;
  try {
    const candidateAudit = await runPortableOperation('audit', auditMaterial, {});
    // The historical-proof projection has already audited this exact Parent
    // against its independently qualified byte-equivalent schema. A second
    // audit against the current commit locator would wrongly undo that proof.
    const parentAudit = parentPath && !historicalParentQualification
      ? await runHistoricalParentAudit(parentPath, parentRecord, flags)
      : null;
    audit = mergeAuthorAuditResults(candidateAudit, parentAudit);
    const stageMaterial = await loadNodePortableInput(
      normalizeRuntimePaths(runtime.defaultSchemaMaterialPaths),
      { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] }
    );
    stage = await runPortableOperation('stage-draft', {
      ...stageMaterial,
      schemaReferenceAuthorities: creationSchemaReferenceValidationContext(contract, parentRecord),
      draft: { path: artifactRelativePath, markdown, schemaId, sourceMode: 'local-common-author', source: null }
    }, {});
  } catch (error) {
    // Preserve the explicit exceptional diagnostic behavior only for a NEW
    // target, never for a preflight or a pre-existing artifact. No state update.
    if (flags['keep-invalid'] && !preflightOnly && predecessor.bytes === null) {
      await verifyPredecessor();
      await mkdir(path.dirname(artifactPath), { recursive: true });
      await writeFile(artifactPath, markdown, { encoding: 'utf8', flag: 'wx' });
    }
    throw error;
  }
  await verifyPredecessor();
  await verifySourceInputs();
  const blocking = Number(audit?.findingSummary?.counts?.error || 0) + Number(stage?.findingSummary?.counts?.error || 0);
  if (blocking) {
    const actionableFindings = projectAuthorActionableFindings(audit, stage);
    return Object.freeze({
      schema: 'tiinex.portable.common-author.result.v1',
      operation: 'author',
      workspaceRoot,
      status: 'blocked',
      artifact: Object.freeze({ path: artifactRelativePath, absolutePath: artifactPath, schemaId, written: false, predecessor: predecessorReceipt, parentPath: parentReference, parentSource: parentSource || '', parentReference: parentPublishedReference || '', parentSchemaReferenceAuthority: projectHistoricalParentReferenceAuthority(parentRecord) }),
      audit,
      stage,
      findingSummary: mergeFindingSummaries(audit?.findingSummary, stage?.findingSummary),
      actionableFindings,
      schemaGuide: projectPortableCliOperation(runtime, 'schema-guide', ['--schema', schemaId, '--task', 'create', '--brief']),
      nextAction: actionableFindings[0]?.nextAction || 'Resolve the reported schema/continuity finding, then rerun the same author command. No invalid durable artifact was retained.',
      boundary: 'Common-path authoring composes the shared renderer, c14n-v2 sealing, runtime audit, and staging qualification. It may write only the requested local Workspace artifact and runtime-only .tiinex continuation state; it performs no remote mutation.'
    });
  }
  const revision = predecessor.bytes !== null ? await projectAuthorRevisionImpact({ workspaceRoot, artifactRelativePath, predecessor, markdown, runtime, full: flags.full === true }) : null;
  const revisionImpact = revision?.receipt || null;
  const reviewedRevision = flags['revision-review'] ? await qualifyReviewedRevision({ workspaceRoot, revision, reviewPath: flags['revision-review'] }) : null;
  const bodyRevisionReady = bodyOnlyRevision && (revisionImpact?.state === 'no-byte-change' || revision?.bodyScopeComplete === true && (revisionImpact?.state === 'no-loaded-parent-descendant-impact' || Boolean(reviewedRevision)));
  if (bodyOnlyRevision && !preflightOnly && !bodyRevisionReady) throw Error('portable.cli.author.body-revision.review-required: run --preflight and use its qualified continuation; no unreviewed body revision is written');
  if (preflightOnly) {
    const revisionContinuation = projectRevisionContinuation({ runtime, flags, workspaceRoot, artifactRelativePath, artifactPath, bodyPath, revisionImpact, reviewedRevision, bodyOnlyRevision, bodyScopeComplete:revision?.bodyScopeComplete });
    const creationContinuation = predecessor.bytes === null
      ? projectCreationContinuation({ runtime, flags, workspaceRoot, artifactRelativePath, artifactPath, bodyPath, title, parentReference })
      : null;
    return Object.freeze({
      schema: 'tiinex.portable.common-author.result.v1',
      operation: 'author',
      workspaceRoot,
      status: 'qualified-preflight',
      ...(filenamePortability.state === 'near-limit' ? { filenamePortability } : {}),
      artifact: Object.freeze({ path: artifactRelativePath, absolutePath: artifactPath, schemaId, written: false, predecessor: predecessorReceipt, parentPath: parentReference, parentSource: parentSource || '', parentReference: parentPublishedReference || '', parentSchemaReferenceAuthority: projectHistoricalParentReferenceAuthority(parentRecord), selfIntegrity: selfIntegrity.state, preflight: true }),
      qualification: Object.freeze({ audit: audit.status, stage: stage.status, exportReady: Boolean(stage?.stagedArtifact?.qualification?.exportReady) }),
      findingSummary: mergeFindingSummaries(audit?.findingSummary, stage?.findingSummary),
      ...(revisionImpact ? { revisionImpact } : {}),
      ...(bodyOnlyRevision ? { bodyRevision: { mode:'exact-existing-body', metadata:'retained', continuationState:'preserved', localWriteReady:bodyRevisionReady, localScope:revisionImpact?.state === 'no-byte-change' ? 'no-change' : revision?.bodyScopeComplete ? 'recognized-local-topics-candidates' : 'unresolved-local-scope' } } : {}),
      ...(reviewedRevision ? { revisionReview: { state: 'qualified-preflight', ...reviewedRevision.receipt } } : {}),
      ...(revisionContinuation ? { revisionContinuation } : {}),
      ...(creationContinuation ? { creationContinuation } : {}),
      nextAction: revisionContinuation?.nextAction || creationContinuation?.nextAction || (revisionImpact && revisionImpact.state !== 'no-byte-change' ? 'Review the bounded revisionImpact and semantic consequences before committing. No loaded Parent descendant impact was identified; this is not whole-Workspace readiness or complete dependency coverage. If justified, rerun without --preflight and re-inspect actual continuity before delivery.' : 'Compare workspaceRoot, artifact.absolutePath and parentPath with your intended owner, destination and Parent. If correct, run the same author command without --preflight; optionally bind the preflight destination with --expected-absolute-path. No candidate was published; the predecessor and continuation state were preserved.'),
      boundary: 'Pre-author qualification uses the exact normal renderer, c14n-v2 sealing, audit, and staging path, without publishing a candidate, and leaves predecessor and continuation state unchanged. It performs no remote mutation.'
    });
  }
  const updatedState = nextContinuationState(state, {
    lastAuthoredPath: artifactRelativePath,
    lastAuthoredSchemaId: schemaId,
    ...(schemaId === 'tiinex.handoff.v1' ? { returnHandoffPath: artifactRelativePath } : {})
  });
  await commitQualifiedAuthor({ workspaceRoot, artifact: predecessor, state: stateSnapshot, markdown, stateMarkdown: bodyOnlyRevision ? undefined : `${JSON.stringify(updatedState, null, 2)}\n`, dependentChanges: reviewedRevision?.changes || [], validateInputs: async () => {
    await verifySourceInputs();
    if (reviewedRevision && (await revisionScope(workspaceRoot)).scopeSha256 !== reviewedRevision.receipt.scopeSha256) throw Error('portable.cli.author.revision-review.scope-drift');
    if (bodyOnlyRevision && revision?.scopeSha256 && !reviewedRevision && (await revisionScope(workspaceRoot)).scopeSha256 !== revision.scopeSha256) throw Error('portable.cli.author.body-revision.scope-drift');
  } });
  return Object.freeze({
    schema: 'tiinex.portable.common-author.result.v1',
    operation: 'author',
    workspaceRoot,
    status: 'qualified',
    artifact: Object.freeze({ path: artifactRelativePath, absolutePath: artifactPath, schemaId, parentPath: parentReference, parentSource: parentSource || '', parentReference: parentPublishedReference || '', parentSchemaReferenceAuthority: projectHistoricalParentReferenceAuthority(parentRecord), selfIntegrity: selfIntegrity.state, written: predecessor.bytes === null || !predecessor.bytes.equals(Buffer.from(markdown, 'utf8')), predecessor: Object.freeze({ present: predecessor.bytes !== null, disposition: predecessor.bytes === null ? 'created' : predecessor.bytes.equals(Buffer.from(markdown, 'utf8')) ? 'unchanged' : 'replaced' }) }),
    qualification: Object.freeze({ audit: audit.status, stage: stage.status, exportReady: Boolean(stage?.stagedArtifact?.qualification?.exportReady) }),
    findingSummary: mergeFindingSummaries(audit?.findingSummary, stage?.findingSummary),
    ...(revisionImpact ? { revisionImpact } : {}),
    ...(bodyOnlyRevision ? { bodyRevision: { mode:'exact-existing-body', metadata:'retained', continuationState:'preserved', localWriteReady:true } } : {}),
    ...(reviewedRevision ? { revisionReview: { state: 'committed-reviewed-local-closure', ...reviewedRevision.receipt } } : {}),
    nextAction: bodyOnlyRevision && revisionImpact?.state === 'no-byte-change' ? 'The existing artifact and working continuation were retained without an artifact write. No further apply or new carrier is needed solely for this unchanged body. Continue actual remaining work or finish the adequate scope; no semantic acceptance is inferred.' : reviewedRevision ? 'The explicitly reviewed local Parent closure was committed in one recoverable transaction. Re-inspect actual lineage and semantic dependencies before delivery; no external closure or semantic acceptance is inferred.' : bodyOnlyRevision ? 'The exact body revision retained the original metadata and working continuation. Re-read the owner and check related semantic dependencies before delivery; this is not complete semantic closure.' : revisionImpact && revisionImpact.state !== 'no-byte-change'
      ? 'Existing artifact revised. Review the projected local impact and re-inspect actual affected lineage before delivery. No descendant was rewritten or semantically approved.'
      : schemaId === 'tiinex.handoff.v1'
      ? `Run handoff ${workspaceRoot} to manufacture the canonical full-source return; the Handoff path and received parent carrier are already carried forward.`
      : 'Continue at the actual semantic owner. For an existing qualified local trace, use the short --path <existing-path> --body <revised-body> --overwrite --preflight form without --schema to preserve its metadata and working continuation. Follow revisionContinuation for the exact reviewed apply. Use explicit --schema for intentional metadata/structure changes; for new artifacts explicitly select a qualified Parent or --no-parent.',
    continuationState: Object.freeze({ path: path.join(workspaceRoot, STATE_RELATIVE_PATH), returnHandoffPath: updatedState.returnHandoffPath || '' }),
    boundary: 'Common-path authoring composes the shared renderer, c14n-v2 sealing, runtime audit, and staging qualification. It may write only the requested local Workspace artifact and runtime-only .tiinex continuation state; it performs no remote mutation.'
  });
}


// A directory allocation is a proposal, not a reservation. In particular,
// an ordinary source-basis asset written at the proposed dimension changes
// the conservative directory allocation. Project the exact selected artifact
// path and Parent so the actor can intentionally create the matching artifact
// after its assets, without a new allocation or an implicit Parent change.
function projectCreationContinuation({ runtime, flags, workspaceRoot, artifactRelativePath, artifactPath, bodyPath, title, parentReference }) {
  const excluded = new Set(['workspace','root','path','directory','dir','body','content','preflight','validate-only','keep-invalid','overwrite','revision-review','expected-absolute-path','parent','no-parent','title']);
  const fileInputs = new Set(['parent-source','parent-file','historical-parent-proof','decision-context']);
  const args = [workspaceRoot, '--path', artifactRelativePath, '--body', path.resolve(bodyPath), '--expected-absolute-path', artifactPath, '--title', title, ...(parentReference ? ['--parent', parentReference] : ['--no-parent'])];
  for (const [key,value] of Object.entries(flags)) {
    if (excluded.has(key) || value === false || value == null) continue;
    args.push('--'+key);
    if (value !== true) args.push(fileInputs.has(key) ? path.resolve(String(value)) : String(value));
  }
  // The chosen coordinate already exists in the exact creation projection.
  // Surface ordinary asset placement here, rather than asking the actor to
  // discover a separate operation or invent a second numbering convention.
  const dimension = /^(\d+(?:-\d+)*)-(.+)$/.exec(path.posix.basename(artifactRelativePath))?.[1];
  const targetDirectory = path.posix.dirname(artifactRelativePath);
  const assetPlacement = dimension && targetDirectory !== '.' ? Object.freeze({
    lineageDimension: dimension, targetDirectory,
    boundary: 'Independently useful ordinary assets from this same work context share the selected coordinate, without declaring another artifact or Parent. Direct new asset writes may use the prefix. For existing binary assets, inspect before relocating; text with outgoing references is not opaque binary.',
    inspectExistingBinaryAssets: Object.freeze({
      requestTemplate: { workspaceRoot, workspaceId: '<qualified-workspace-id>', assetPaths: ['<selected-existing-asset-relative-path>'], targetDirectory, lineageDimension: dimension },
      inspect: projectPortableCliOperation(runtime,'inspect-asset-relocation-workspace',['--request','<temporary-request-outside-workspace.json>']),
      apply: projectPortableCliOperation(runtime,'apply-lineage-maintenance',['--plan','<reviewed-plan-outside-workspace.json>','--workspace-id','<qualified-workspace-id>','--workspace-root',workspaceRoot])
    })
  }) : null;
  return Object.freeze({ state:'exact-local-creation-proposed',
    apply:projectPortableCliOperation(runtime,'author',args),
    ...(assetPlacement ? {assetPlacement} : {}),
    nextAction:'Compare the resolved Workspace, exact path and Parent with your intended owner. If appropriate, materialize independently useful assets first at the selected dimension, update the body references, then use creationContinuation.apply (or append --preflight for another check). Do not rerun directory allocation to create the same artifact: the asset can advance it. The exact path is a proposal, not a reservation; check for competing occupants before apply.',
    boundary:'Invocation projection only: no reservation, permission, semantic ownership, or preapproval of changed body, Parent or assets. The ordinary author operation independently requalifies its actual inputs and rejects an occupied exact path; no overwrite is projected. Existing allocation and schema rules are unchanged.' });
}

// Prefer the existing explicitly reviewed transaction when preflight has found
// a loaded local Parent closure. A successful artifact preflight alone does not
// qualify a subsequent ordinary overwrite of that closure. Keep the low-level
// author operation available, but never project it as the ready reviewed path.
function projectRevisionContinuation({ runtime, flags, workspaceRoot, artifactRelativePath, artifactPath, bodyPath, revisionImpact, reviewedRevision, bodyOnlyRevision, bodyScopeComplete }) {
  if (!revisionImpact || (!bodyOnlyRevision && ['no-byte-change', 'no-loaded-parent-descendant-impact'].includes(revisionImpact.state))) return null;
  const plan = revisionImpact.closureReview;
  const boundary = 'Invocation projection only. No semantic decision, external dependency coverage, authority or mutation is inferred. The author transaction independently requalifies the exact candidate, scope and explicit review before committing.';
  // Retain every effective author input, using the exact resolved target/body.
  // Use invocation.args (not shell interpolation) for paths containing spaces.
  const excluded = new Set(['workspace','root','path','directory','dir','body','content','preflight','validate-only','keep-invalid','revision-review','expected-absolute-path','expected-before-sha256','expected-after-sha256','full']);
  const fileInputs = new Set(['parent-source','parent-file','historical-parent-proof','decision-context']);
  const args = [workspaceRoot, '--path', artifactRelativePath, '--body', path.resolve(bodyPath), '--expected-absolute-path', artifactPath];
  for (const [key,value] of Object.entries(flags)) {
    if (excluded.has(key) || value === false || value == null) continue;
    args.push('--'+key);
    if (value !== true) args.push(fileInputs.has(key) ? path.resolve(String(value)) : String(value));
  }
  if (bodyOnlyRevision) {
    args.push('--expected-before-sha256',revisionImpact.beforeSha256,'--expected-after-sha256',revisionImpact.afterSha256);
    // The exact existing body is already the candidate. Keep the optional
    // bound invocation for callers that explicitly want a recheck, but do
    // not direct the actor to perform a redundant mutation/checkpoint.
    if (revisionImpact.state === 'no-byte-change') return Object.freeze({state:'exact-body-revision-proposed',apply:projectPortableCliOperation(runtime,'author',args),nextAction:'No byte change: retain the existing artifact and working continuation. No apply or new carrier is needed solely for this unchanged body. If the knowledge is adequate for the intended scope, finish that work; otherwise continue only the actual remaining work. This does not establish semantic adequacy.',boundary});
    if (bodyScopeComplete && revisionImpact.state === 'no-loaded-parent-descendant-impact') return Object.freeze({state:'exact-body-revision-proposed',apply:projectPortableCliOperation(runtime,'author',args),nextAction:'Review the actual body delta and semantic dependencies. If justified, use revisionContinuation.apply; the exact predecessor and candidate hashes are bound and the local scope is rechecked. The existing metadata and working continuation are retained.',boundary});
  }
  if (plan?.state !== 'review-required' || bodyOnlyRevision && !bodyScopeComplete) return Object.freeze({ state: 'inspect-before-revision', nextAction: 'No reviewed local closure is qualified. Inspect revisionImpact.nextOperations and the reported reason; resolve actual ownership, dependencies and continuity before choosing an appropriate mutation. Artifact preflight is not delivery readiness.', boundary });
  if (plan.detailTruncated && !reviewedRevision) return Object.freeze({ state:'full-review-plan-required', planSha256:plan.planSha256,
    inspectFullPlan:projectPortableCliOperation(runtime,'author',[...args,'--preflight','--full']),
    nextAction:'The bounded plan is truncated. Run revisionContinuation.inspectFullPlan to obtain every exact row before making semantic review decisions. Do not commit the unreviewed revision.',boundary });
  const reviewPath = reviewedRevision ? path.resolve(flags['revision-review']) : '<explicit-reviewed-plan.json>';
  const applyArgs = [...args,'--revision-review',reviewPath,...(flags.full === true ? ['--full'] : [])];
  return Object.freeze({ state:reviewedRevision?'review-qualified-preflight':'explicit-semantic-review-required', planSha256:plan.planSha256,
    ...(!reviewedRevision?{reviewInput:'Replace <explicit-reviewed-plan.json> with your actual reviewed input file. Copy reviewTemplate and fill every null field after reading the actual descendants; group only genuinely shared reviewed meaning. Null fields are deliberately invalid approval. Every named descendant needs an explicit semantic disposition; Tooling does not supply or approve one.',
      reviewTemplate:{planSha256:plan.planSha256,groups:plan.descendants.map(row=>({paths:[row.path],semanticDisposition:null,semanticAuthority:null,reason:null}))}}:{}),
    applyReviewed:projectPortableCliOperation(runtime,'author',applyArgs),
    nextAction:reviewedRevision?'The explicit review qualifies against this exact preflight. If still justified, use revisionContinuation.applyReviewed; it rechecks the input and scope and commits the reviewed local closure together. Re-inspect actual continuity before delivery.':'Review the actual proposed meaning and every exact descendant in revisionImpact.closureReview. If justified, prepare the explicit review input and use revisionContinuation.applyReviewed with its real path. Do not commit an ordinary unreviewed overwrite as the reviewed continuation.', boundary });
}

// Reuse the canonical .topics candidate discovery and shared integrity inspector.
// Compare the preimage with an in-memory overlay, never mutate dependents or
// claim closure beyond the discovered local candidates. Archive members,
// ordinary links and external Workspaces are not traversed by this projection.
async function projectAuthorRevisionImpact({ workspaceRoot, artifactRelativePath, predecessor, markdown, runtime, full }) {
  const beforeSha256 = sha256Hex(predecessor.bytes);
  const afterSha256 = sha256Hex(utf8Bytes(markdown));
  const boundary = 'Read-only projection of discovered local .topics/*.trace.md candidates and the exact selected artifact. Not full semantic dependency coverage, approval, authority, or proof of deliverable readiness. The projection precedes commit; re-inspect actual bytes after a write. No automatic descendant refresh.';
  if (beforeSha256 === afterSha256) return { receipt: Object.freeze({ state: 'no-byte-change', beforeSha256, afterSha256, boundary }) };
  const actions = Object.freeze({
    relations: projectPortableCliOperation(runtime, 'project-lineage-relation-neighborhood', [workspaceRoot, '--focus', artifactRelativePath, '--coverage', 'bounded', '--depth', '2']),
    integrity: projectPortableCliOperation(runtime, 'lineage-integrity-project', [workspaceRoot]),
    editorAssistance: projectPortableCliOperation(runtime, 'project-editor-assistance', [workspaceRoot, '--focus', artifactRelativePath, '--include-descendant-repair'])
  });
  try {
    const { discovered, scopeSha256 } = await revisionScope(workspaceRoot);
    const source = discovered.files.find(file => file.path === artifactRelativePath);
    if (source && sha256Hex(utf8Bytes(source.content)) !== beforeSha256) throw Error('selected-source-drift');
    const files = discovered.files.filter(file => file.path !== artifactRelativePath);
    const old = { path: artifactRelativePath, content: predecessor.bytes.toString('utf8'), sourceMode: 'portable-node-local' };
    if (sha256Hex(utf8Bytes(old.content)) !== beforeSha256) throw Error('selected-source-not-lossless-utf8');
    const before = inspectPortableLineageIntegrity({ files: [...files, old] });
    const after = inspectPortableLineageIntegrity({ files: [...files, { ...old, content: markdown }] });
    const selected = before.artifacts.find(a => a.path === artifactRelativePath);
    if (!selected || !after.artifacts.some(a => a.path === artifactRelativePath)) throw Error('selected-artifact-not-indexed');
    const oldByPath = new Map(before.artifacts.map(a => [a.path, a]));
    const changed = after.artifacts.filter(a => a.path !== artifactRelativePath && (a.state !== oldByPath.get(a.path)?.state || a.parentTarget?.state !== oldByPath.get(a.path)?.parentTarget?.state)).map(a => ({ path: a.path, before: oldByPath.get(a.path)?.state || 'unknown', after: a.state, parentTarget: a.parentTarget?.state, reason: a.reasons?.[0] || '' }));
    const descendants = selected.downstreamDescendants.map(d => ({path: d.path, depth: d.depth}));
    const closure = projectReviewedClosure({ source, discovered, before, after, selected, old, markdown, artifactRelativePath, scopeSha256, beforeSha256, afterSha256 });
    const max = full ? Infinity : 40;
    const bodyReferences = projectBodyReferenceCandidates({members:files.map(f=>[f.path,f.content]),targets:[artifactRelativePath],max,coverage:'discovered-local-trace-bodies'});
    const closureReceipt = closure.plan ? { ...closure.plan, descendants: closure.plan.descendants.slice(0,max), detailTruncated: closure.plan.descendants.length > max } : { state: 'unavailable', reason: closure.reason };
    return { plan: closure.plan, replacements: closure.replacements, scopeSha256, bodyScopeComplete:Boolean(source && discovered.scannedTraceFiles === discovered.files.length && selected.state === 'healthy' && after.artifacts.find(a=>a.path===artifactRelativePath)?.state === 'healthy'), receipt: Object.freeze({ state: changed.length || descendants.length ? 'review-required' : 'no-loaded-parent-descendant-impact', beforeSha256, afterSha256,
      coverage: 'bounded-local-topics-candidates', scannedTraceFiles: discovered.scannedTraceFiles, inspectedArtifacts: before.artifacts.length,
      affectedCount: changed.length, descendantCount: descendants.length,
      affected: changed.slice(0, max), descendants: descendants.slice(0, max), detailTruncated: changed.length > max || descendants.length > max,
      closureReview: closureReceipt, bodyReferences, nextOperations: actions, boundary }) };
  } catch (error) {
    return { receipt: Object.freeze({ state: 'unavailable', reason: String(error?.message || error), beforeSha256, afterSha256, nextOperations: actions, boundary }) };
  }
}

async function revisionScope(workspaceRoot) {
  const discovered = await discoverWorkspaceArtifactCandidates({ workspaceRoot });
  const members = discovered.files.map(f => { const sha256 = sha256Hex(utf8Bytes(f.content)); if (!f.representationKey.endsWith(':'+sha256)) throw Error('local-topics-source-not-lossless-utf8:'+f.path); return { path: f.path, sha256 }; }).sort((a,b) => a.path.localeCompare(b.path));
  return { discovered, scopeSha256: sha256Hex(utf8Bytes(JSON.stringify({scannedTraceFiles: discovered.scannedTraceFiles, members}))) };
}

// The existing deterministic editor assistance already qualifies a loaded
// descendant-only repair. Compose it with the author overlay, but require a
// separate explicit semantic decision for every exact replacement. It may
// never repair an already unhealthy branch as an incidental effect.
function projectReviewedClosure({ source, discovered, before, after, selected, old, markdown, artifactRelativePath, scopeSha256, beforeSha256, afterSha256 }) {
  const unavailable = reason => ({ reason });
  if (!selected.downstreamDescendants.length) return unavailable('no-loaded-descendants');
  if (!source || discovered.scannedTraceFiles !== discovered.files.length) return unavailable('scope-not-fully-recognized-local-topics-traces');
  const next = after.artifacts.find(a => a.path === artifactRelativePath);
  const oldParsed = parseArtifactMarkdown(old.content), newParsed = parseArtifactMarkdown(markdown);
  if (selected.state !== 'healthy' || next?.state !== 'healthy') return unavailable('focus-lineage-not-healthy');
  if (oldParsed.envelope?.current?.schema?.id !== newParsed.envelope?.current?.schema?.id || oldParsed.envelope?.current?.createdAt !== newParsed.envelope?.current?.createdAt || JSON.stringify(oldParsed.envelope?.parent) !== JSON.stringify(newParsed.envelope?.parent)) return unavailable('focus-identity-or-parent-changed');
  const known = new Map(before.artifacts.map(a => [a.path,a]));
  if (selected.downstreamDescendants.some(d => known.get(d.path)?.state !== 'healthy')) return unavailable('pre-existing-descendant-integrity-findings');
  const overlay = discovered.files.map(f => f.path === artifactRelativePath ? { ...f, content: markdown } : f);
  const editor = projectPortableEditorAssistance({ files: overlay, focusPath: artifactRelativePath, includeDescendantRepair: true });
  const repair = editor.documents?.[0]?.actions?.find(a => a.id === 'refresh-descendant-integrity');
  if (!repair?.replacements?.length || repair.sourceSha256 !== afterSha256) return unavailable('shared-descendant-repair-not-qualified');
  const originals = new Map(discovered.files.map(f => [f.path,f.content]));
  const descendants = new Set(selected.downstreamDescendants.map(d => d.path));
  const rows=[];
  const prefix = text => text.slice(0,text.lastIndexOf('\n# Continuity Integrity'));
  for (const r of repair.replacements) {
    const original = originals.get(r.path);
    if (!descendants.has(r.path) || !original || !original.includes('\n# Continuity Integrity') || !r.replacementMarkdown.includes('\n# Continuity Integrity') || sha256Hex(utf8Bytes(original)) !== r.sourceSha256 || prefix(original) !== prefix(r.replacementMarkdown)) return unavailable('descendant-replacement-not-exact-footer-only');
    rows.push({ path:r.path, beforeSha256:r.sourceSha256, afterSha256:sha256Hex(utf8Bytes(r.replacementMarkdown)) });
  }
  if (new Set(rows.map(r=>r.path)).size !== rows.length) return unavailable('duplicate-replacement');
  const identity = { focus:artifactRelativePath, beforeSha256, afterSha256, scopeSha256, descendants: rows };
  const plan = Object.freeze({ state:'review-required', ...identity, planSha256:sha256Hex(utf8Bytes(JSON.stringify(identity))), descendantCount: rows.length,
    approvalInput: 'Use --revision-review <review.json> only after reviewing the actual changed meaning and each listed existing descendant. Choose exact row review (focus, beforeSha256, afterSha256, scopeSha256, descendants with exact path/beforeSha256/afterSha256) or compact group review (planSha256, groups with explicit paths arrays). Each row or group needs semanticDisposition (qualified-semantic-decision or representation-only), semanticAuthority and reason; group only genuinely shared reviewed meaning. Every exact path must be named once, no wildcard or automatic all approval. Supply --full if rows are truncated. Without review, ordinary authoring does not refresh descendants.' });
  return { plan, replacements: repair.replacements };
}

async function qualifyReviewedRevision({ workspaceRoot, revision, reviewPath }) {
  const plan = revision?.plan;
  if (!plan || !revision.replacements?.length) throw Error('portable.cli.author.revision-review.no-qualified-local-closure');
  const review = JSON.parse(await readFile(path.resolve(reviewPath),'utf8'));
  const reject = () => { throw Error('portable.cli.author.revision-review.stale-or-incomplete-explicit-approval'); };
  if (!review || typeof review!=='object' || (Array.isArray(review.descendants) && Array.isArray(review.groups))) reject();
  const grouped = Array.isArray(review.groups);
  const byPath = new Map();
  if (grouped) {
    if (review.planSha256 !== plan.planSha256 || Object.hasOwn(review,'descendants')) reject();
    const exact = new Map(plan.descendants.map(r=>[r.path,r]));
    for (const group of review.groups) {
      if (!Array.isArray(group?.paths) || !group.paths.length) reject();
      for (const p of group.paths) {
        if (typeof p!=='string' || !exact.has(p) || byPath.has(p)) reject();
        byPath.set(p,{ ...exact.get(p), semanticDisposition:group.semanticDisposition, semanticAuthority:group.semanticAuthority, reason:group.reason });
      }
    }
  } else {
    if (['focus','beforeSha256','afterSha256','scopeSha256'].some(k=>review[k]!==plan[k]) || !Array.isArray(review.descendants) || review.descendants.length!==plan.descendants.length) reject();
    for (const a of review.descendants) { if (!a || byPath.has(a.path)) reject(); byPath.set(a.path,a); }
  }
  if (byPath.size !== plan.descendants.length) reject();
  const decisions=[];
  const changes=[];
  for (const row of plan.descendants) {
    const decision=byPath.get(row.path);
    if (!decision || row.beforeSha256!==decision.beforeSha256 || row.afterSha256!==decision.afterSha256 || !['qualified-semantic-decision','representation-only'].includes(decision.semanticDisposition) || typeof decision.semanticAuthority!=='string' || !decision.semanticAuthority.trim() || typeof decision.reason!=='string' || !decision.reason.trim()) reject();
    const snapshot=await readAuthorSnapshot(workspaceRoot,row.path);
    const replacement=revision.replacements.find(r=>r.path===row.path);
    if (snapshot.bytes===null || sha256Hex(snapshot.bytes)!==row.beforeSha256 || !replacement || sha256Hex(utf8Bytes(replacement.replacementMarkdown))!==row.afterSha256) reject();
    changes.push({ snapshot, markdown:replacement.replacementMarkdown });
    decisions.push({ ...row, semanticDisposition:decision.semanticDisposition, semanticAuthority:decision.semanticAuthority, reason:decision.reason });
  }
  return { changes, receipt: { focus:plan.focus, beforeSha256:plan.beforeSha256, afterSha256:plan.afterSha256, scopeSha256:plan.scopeSha256, planSha256:plan.planSha256, ...(grouped ? { descendants:plan.descendants, reviewGroups:review.groups.map(g=>({paths:g.paths,semanticDisposition:g.semanticDisposition,semanticAuthority:g.semanticAuthority,reason:g.reason})) } : { descendants:decisions }), boundary:'Explicit local review statements are supplied by the caller; Tooling verifies exact scope and byte bindings, not the truth or authorization of semantic decisions.' } };
}


async function runHistoricalParentAudit(parentPath, parentRecord = {}, flags = {}) {
  const material = await loadNodePortableInput(
    [parentPath],
    { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] }
  );
  const exactCurrentMatch = sameExactSchemaReferenceAuthority(
    parentRecord.schemaReferenceAuthority || null,
    schemaReferenceAuthorityForRegisteredSchema(parentRecord.schemaId || parentRecord.currentSchemaId || ''),
    parentRecord.schemaId || parentRecord.currentSchemaId || ''
  );
  return runPortableOperation('audit', material, {
    schemaReferenceContext: 'historical',
    schemaReferenceAuthorities: Object.freeze({ current: parentRecord.schemaReferenceAuthority || null }),
    ...(exactCurrentMatch ? {} : {
      schemaValidationAuthority: historicalParentSchemaValidationAuthority(parentRecord)
    })
  });
}

export function sameExactSchemaReferenceAuthority(parentAuthority = null, currentAuthority = null, schemaId = '') {
  if (!parentAuthority || !currentAuthority) return false;
  const expectedSchemaId = String(schemaId || '').trim();
  const parentSchemaId = String(parentAuthority.schemaId || '').trim();
  const currentSchemaId = String(currentAuthority.schemaId || '').trim();
  if (!expectedSchemaId || parentSchemaId !== expectedSchemaId || currentSchemaId !== expectedSchemaId) return false;
  if (String(parentAuthority.resolutionState || parentAuthority.state || '') !== 'qualified') return false;
  if (String(currentAuthority.resolutionState || currentAuthority.state || '') !== 'qualified') return false;
  const parentTargets = exactSchemaReferenceTargets(parentAuthority);
  const currentTargets = new Set(exactSchemaReferenceTargets(currentAuthority));
  return parentTargets.length > 0 && parentTargets.some((target) => currentTargets.has(target));
}

function exactSchemaReferenceTargets(authority = {}) {
  return [...new Set([
    ...(Array.isArray(authority.exactTargets) ? authority.exactTargets : []),
    authority.preferredTarget || authority.target || ''
  ].map((item) => String(item || '').trim()).filter(Boolean))];
}

function historicalParentSchemaValidationAuthority(parentRecord = {}) {
  const schemaId = String(parentRecord.schemaId || parentRecord.currentSchemaId || '').trim();
  const target = String(parentRecord.schemaReferenceAuthority?.preferredTarget || parentRecord.schemaReferenceAuthority?.target || '').trim();
  const identifierOnly = isQualifiedIdentifierOnlyHistoricalSchemaReferenceAuthority(parentRecord.schemaReferenceAuthority || {});
  return Object.freeze({
    schema: 'tiinex.portable.historical-parent-schema-validation-authority.v1',
    state: 'unavailable',
    reason: identifierOnly ? 'historical-parent-schema-revision-unresolved-identifier-only' : 'historical-parent-schema-revision-not-qualified-as-current-candidate-authority',
    schemaId,
    currentReference: Object.freeze({
      state: identifierOnly ? 'historical-identifier-only-preserved' : target ? 'historical-exact-reference-preserved' : 'unavailable',
      basis: identifierOnly ? 'historical-parent-declared-schema-identifier-only' : 'historical-parent-declared-schema-reference',
      raw: '',
      target,
      exactRevisionState: identifierOnly ? 'unresolved' : target ? 'declared-exact-reference' : 'unavailable'
    }),
    lineage: Object.freeze([]),
    findings: Object.freeze([
      identifierOnly
        ? `Historical Parent ${parentRecord.path || parentRecord.id || '(parent)'} preserves only the declared ${schemaId || 'Current Schema'} identifier; exact historical schema revision remains unresolved and current candidate schema validation is withheld for the Parent.`
        : `Historical Parent ${parentRecord.path || parentRecord.id || '(parent)'} is preserved under its exact declared ${schemaId || 'Current Schema'} reference${target ? ` ${target}` : ''}; current candidate schema validation is withheld because exact same-revision current authority is not qualified.`
    ]),
    compiledContract: null,
    boundary: 'Historical Parent validation still runs Root readability, exact declared schema-identifier/reference-shape checks, recovery and integrity. Identifier-only authority never becomes exact historical schema-revision authority; current schema-specific machine/companion validation is applied only when the Parent and current creation contract share exact qualified schema-revision authority.'
  });
}


function assertAuthorCreationContractReady(contract = {}, runtime = {}, schemaId = '') {
  if (contract?.status === 'ready') return;
  const runtimeStatus = String(runtime?.runtimeInitialization?.status || '').trim();
  if (runtimeStatus === 'no-schema-content-source') {
    throw new Error(`portable.cli.author.schema-content-source.required:${schemaId || 'unknown-schema'}: schema-aware authoring requires a qualified .schemas content source. Select one explicitly (for example TIINEX_CONTENT_ROOTS) or use a bootstrap runtime that carries the required schema content.`);
  }
  const codes = (contract?.findings || []).map((item) => String(item?.code || '').trim()).filter(Boolean);
  throw new Error(`portable.cli.author.creation-contract.blocked:${schemaId || 'unknown-schema'}:${codes.join(',') || 'creation-contract-not-ready'}`);
}

function mergeAuthorAuditResults(candidateAudit = {}, parentAudit = null) {
  if (!parentAudit) return candidateAudit;
  const audits = Object.freeze([...(candidateAudit.audits || []), ...(parentAudit.audits || [])]);
  const findings = Object.freeze([...(candidateAudit.findings || []), ...(parentAudit.findings || [])]);
  return Object.freeze({
    ...candidateAudit,
    audits,
    findings,
    findingSummary: mergeFindingSummaries(candidateAudit.findingSummary, parentAudit.findingSummary),
    boundary: Object.freeze({
      ...(candidateAudit.boundary || {}),
      historicalParentAudit: 'separate exact-byte historical audit; current schema-specific validation only when exact same-revision authority is qualified'
    })
  });
}

async function parentRecordFromArtifact(parentPath, parentRelativePath, context = {}) {
  const markdown = context.markdown ?? await readFile(parentPath, 'utf8');
  const parsed = parseArtifactMarkdown(markdown);
  const current = parsed.envelope?.current || {};
  const schemaId = String(current.schema?.id || '').trim();
  const schemaTarget = String(current.schema?.target || '').trim();
  const self = canonicalC14nV2SelfState(markdown);
  if (!schemaId) throw new Error('portable.cli.author.parent.schema-authority.required: the supplied Parent does not declare a Current Schema. Supply exact qualified Parent bytes with an explicit Current Schema reference; Tooling will not infer Parent schema authority from path or filename.');
  if (self.state !== 'verified') throw new Error(`portable.cli.author.parent.integrity.${self.reason || self.state}`);
  const schemaReferenceAuthority = historicalDeclaredSchemaReferenceAuthority(schemaId, schemaTarget, {
    basis: schemaTarget ? 'exact-historical-parent-current-schema-reference' : 'exact-historical-parent-current-schema-identifier',
    parentPath: String(parentRelativePath || ''),
    parentSha256: sha256Hex(utf8Bytes(markdown))
  });
  return Object.freeze({
    id: parentRelativePath,
    path: parentRelativePath,
    schemaId,
    currentSchemaId: schemaId,
    currentCreatedAt: String(current.createdAt || ''),
    createdAt: String(current.createdAt || ''),
    markdown,
    recoveryMode: context.publishedReference ? 'external-versioned' : parentRecoveryMode(parentRelativePath),
    ...(context.publishedReference ? { publishedReference: Object.freeze({ target: String(context.publishedReference), state: 'qualified', resolutionState: 'qualified' }) } : {}),
    schemaReferenceAuthority
  });
}

function projectHistoricalParentReferenceAuthority(parentRecord = {}) {
  const authority = parentRecord?.schemaReferenceAuthority || null;
  if (!authority || !String(parentRecord?.schemaId || parentRecord?.currentSchemaId || '').trim()) return null;
  const schemaId = String(parentRecord.schemaId || parentRecord.currentSchemaId || '').trim();
  const target = String(authority.preferredTarget || authority.target || '').trim();
  const identifierOnly = isQualifiedIdentifierOnlyHistoricalSchemaReferenceAuthority(authority);
  return Object.freeze({
    state: String(authority.resolutionState || authority.state || 'unavailable'),
    kind: identifierOnly ? 'identifier-only' : target ? 'exact-target' : 'unresolved',
    schemaId,
    target,
    exactRevisionState: identifierOnly ? 'unresolved' : target ? 'declared-exact-reference' : 'unresolved',
    provenance: Object.freeze({ ...(authority.resolutionEvidence || authority.evidence || {}) }),
    boundary: identifierOnly
      ? 'Exact historical Parent artifact identity/integrity and declared schema identifier are qualified; no exact historical schema representation target is claimed or inferred.'
      : 'Historical Parent schema-reference authority is projected only at the exact strength carried by the supplied Parent bytes.'
  });
}

function projectAuthorActionableFindings(audit = {}, stage = {}) {
  const findings = [
    ...(audit.findings || audit.actionableFindings || []),
    ...(stage.findings || stage.actionableFindings || [])
  ].filter((item) => item && (item.severity === 'error' || item.severity === 'warning'));
  const seen = new Set();
  const out = [];
  for (const item of findings) {
    const code = String(item.code || '');
    const key = `${code}\u0000${String(item.message || '')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(Object.freeze({
      code,
      message: String(item.message || ''),
      ...(item.contractGuidance ? { contractGuidance: Object.freeze({ ...item.contractGuidance }) } : {}),
      nextAction: String(item.contractGuidance?.nextAction || 'Resolve this exact finding using its cited authority/evidence, then rerun the same author command. No invalid durable artifact was retained.')
    }));
  }
  return Object.freeze(out.slice(0, 20));
}


export function parentRecoveryMode(reference = '') {
  const classification = classifyParentRecoveryReference(reference);
  if (classification.kind === 'workspace-qualified') return 'workspace-qualified';
  if (classification.kind === 'external') return 'external-versioned';
  if (classification.kind === 'malformed-workspace-qualified') throw new Error('portable.cli.author.parent.workspace-qualified.malformed');
  return 'local-relative';
}


export async function recoverQualifiedRuntimeSchemaReferenceAuthority(schemaId, runtime = {}) {
  const resolution = resolveSchemaModule({ schemaId });
  const module = resolution?.fallbackUsed ? null : resolution?.module || null;
  const source = module?.schemaSource || null;
  const qualification = typeof source?.qualify === 'function' ? source.qualify() : null;
  const materialIdentity = qualification?.materialIdentity || {};
  const expectedSha256 = String(materialIdentity.sha256 || qualification?.checksum || '').trim().toLowerCase();
  if (!module || String(module.id || '') !== schemaId) return null;
  if (qualification?.state !== 'qualified' || materialIdentity?.state !== 'qualified' || String(materialIdentity.schemaId || '') !== schemaId) return null;
  if (!expectedSha256) return null;

  const runtimeMaterial = await loadQualifiedRuntimeSchemaMaterial(schemaId, runtime);
  if (!runtimeMaterial) return null;
  const markdown = String(runtimeMaterial.markdown || '');
  const observedSha256 = markdown ? sha256Hex(utf8Bytes(markdown)).toLowerCase() : '';
  const observedBytes = markdown ? utf8Bytes(markdown).byteLength : 0;
  if (!observedSha256 || observedSha256 !== expectedSha256) return null;
  if (Number(materialIdentity.bytes || 0) > 0 && observedBytes !== Number(materialIdentity.bytes)) return null;
  if (!exactRuntimeSchemaSourceIdentity(runtimeMaterial.source || {}, materialIdentity)) return null;

  const preferredTarget = durableRuntimeSchemaTarget(runtimeMaterial.source || {}, materialIdentity, runtime.defaultSchemaSource || {}, module.binding || {});
  if (!preferredTarget) return null;
  return Object.freeze({
    schemaId,
    exactTargets: Object.freeze([preferredTarget]),
    preferredTarget,
    resolutionState: 'qualified',
    targetAuthority: 'qualified-runtime-canonical-schema-material',
    resolutionEvidence: Object.freeze({
      state: 'qualified',
      kind: 'runtime-canonical-schema-byte-match',
      target: preferredTarget,
      materialIdentity: Object.freeze({
        state: 'qualified',
        schemaId,
        sha256: observedSha256,
        bytes: observedBytes,
        sourceRepository: String(materialIdentity.sourceRepository || ''),
        sourceCommit: String(materialIdentity.sourceCommit || ''),
        sourcePath: String(materialIdentity.sourcePath || ''),
        sourceBlobSha: String(materialIdentity.sourceBlobSha || '')
      })
    })
  });
}

async function loadQualifiedRuntimeSchemaMaterial(schemaId, runtime = {}) {
  const targets = normalizeRuntimePaths(runtime.defaultSchemaMaterialPaths);
  let material;
  if (targets.length) {
    const loaded = await loadNodePortableInput(targets);
    if ((loaded.findings || []).some((finding) => finding?.severity === 'error')) return null;
    material = decorateRuntimeSchemaMaterial(loaded, runtime.defaultSchemaSource || {});
  } else {
    material = projectPortableSchemaRegistryMaterial();
  }
  const resolved = await runPortableOperation('resolve-schema-material', { ...material, schemaId }, {});
  if (resolved?.status !== 'resolved' || !resolved?.material) return null;
  const selected = resolved.material;
  if (String(selected.schemaId || '') !== schemaId) return null;
  if (selected.qualification?.sourceQualified !== true || selected.qualification?.representationIntegrity !== 'verified') return null;
  return selected;
}

function decorateRuntimeSchemaMaterial(material = {}, source = {}) {
  const repository = String(source.repository || '');
  const commit = String(source.commit || source.ref || '');
  const sourcePathPrefix = String(source.sourcePathPrefix || '.topics/.schemas').replace(/\/$/, '');
  if (!repository || !commit || !sourcePathPrefix) return material;
  return Object.freeze({
    ...material,
    files: Object.freeze((material.files || []).map((file) => Object.freeze({
      ...file,
      sourceMode: 'portable-bootstrap-canonical-schema',
      source: markPortableBootstrapCanonicalSource({
        providerId: 'bootstrap-canonical-schema-pack',
        repository,
        ref: commit,
        commit,
        path: `${sourcePathPrefix}/${file.path}`,
        authority: 'canonical-core',
        qualification: 'bundled-byte-bound-canonical-snapshot',
        remoteFetch: false,
        cached: false
      })
    })))
  });
}

function exactRuntimeSchemaSourceIdentity(source = {}, materialIdentity = {}) {
  const expected = {
    repository: String(materialIdentity.sourceRepository || ''),
    commit: String(materialIdentity.sourceCommit || ''),
    path: String(materialIdentity.sourcePath || '')
  };
  const observed = {
    repository: String(source.repository || ''),
    commit: String(source.commit || source.ref || ''),
    path: String(source.path || '')
  };
  if (!expected.repository || !expected.commit || !expected.path) return false;
  return expected.repository === observed.repository && expected.commit === observed.commit && normalizeWorkspaceRelativePath(expected.path) === normalizeWorkspaceRelativePath(observed.path);
}

function durableRuntimeSchemaTarget(source = {}, materialIdentity = {}, runtimeSource = {}, binding = {}) {
  const explicitTarget = String(runtimeSource.referenceTarget || '').trim();
  if (explicitTarget) return explicitTarget;
  const permalink = String(binding.permalink || '').trim();
  if (permalink) return permalink;
  const repository = String(materialIdentity.sourceRepository || source.repository || '').trim();
  const commit = String(materialIdentity.sourceCommit || source.commit || source.ref || '').trim();
  const sourcePath = normalizeWorkspaceRelativePath(materialIdentity.sourcePath || source.path || '');
  if (repository && commit && sourcePath && /^[0-9a-f]{40}$/i.test(commit)) return `https://github.com/${repository}/blob/${commit}/${sourcePath}`;
  const workspaceId = String(runtimeSource.workspaceId || '').trim();
  if (workspaceId && /^[A-Za-z0-9._-]+$/.test(workspaceId) && sourcePath) return `${workspaceId}::${sourcePath}`;
  return '';
}

function blockedAuthorPath(workspaceRoot, candidate, filenamePortability, majorCandidate = null) {
  const nextAction = majorCandidate ? `The proposed filename cannot be created. Re-run author with --path ${majorCandidate.path} instead of --directory, retaining the actual Parent and other source inputs; use --preflight and qualify every related asset at the new dimension. This candidate is not a reservation or a semantic root.` : filenamePortability.nextAction;
  return Object.freeze({schema:'tiinex.portable.common-author.result.v1',operation:'author',workspaceRoot,status:'blocked',artifact:{path:candidate,written:false},filenamePortability,...(majorCandidate?{majorCandidate}:{}),nextAction,findings:[{severity:'error',code:`portable.output-path.${filenamePortability.reasonCode}`,message:nextAction}],findingSummary:{counts:{error:1,warning:0,total:1}}});
}

async function allocateArtifactRelativePath({ workspaceRoot, targetDirectory, parentRelativePath, schemaId, title } = {}) {
  const directory = normalizeWorkspaceRelativePath(targetDirectory || (parentRelativePath ? path.posix.dirname(parentRelativePath) : '.topics')) || '.topics';
  assertPortableOutputPath(directory,{absolutePath:safeWorkspaceDirectory(workspaceRoot,directory),kind:'lineage'});
  const existingPaths = await directoryArtifactPaths(workspaceRoot, directory);
  const allocation = parentRelativePath
    ? allocateContinuationPath({ parentRecord: { path: parentRelativePath }, targetId: schemaId, targetLabel: labelFromSchemaId(schemaId), title }, { targetDirectory: directory, existingPaths })
    : allocateDirectoryArtifactPath({ targetDirectory: directory, targetId: schemaId, targetLabel: labelFromSchemaId(schemaId), title }, { existingPaths });
  const allocated = normalizeWorkspaceRelativePath(allocation?.path || '');
  if (!allocated) throw new Error('portable.cli.author.allocation.unavailable');
  return allocated;
}

async function directoryArtifactPaths(workspaceRoot, directory) {
  const dirPath = safeWorkspaceDirectory(workspaceRoot, directory);
  let entries = [];
  try { entries = await readdir(dirPath, { withFileTypes: true }); }
  catch (error) {
    if (error?.code === 'ENOENT') return [];
    throw error;
  }
  return entries.filter((entry) => entry.isFile()).map((entry) => `${directory}/${entry.name}`);
}

function safeWorkspaceDirectory(root, relative) {
  const normalized = normalizeWorkspaceRelativePath(relative || '.topics') || '.topics';
  const target = path.resolve(root, normalized);
  const rel = path.relative(root, target);
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw new Error(`portable.cli.author.directory.unsafe:${relative}`);
  return target;
}

function labelFromSchemaId(id = '') {
  const tail = String(id || '').split('.').filter(Boolean).slice(-2, -1)[0] || String(id || 'artifact');
  return tail.charAt(0).toUpperCase() + tail.slice(1);
}

// The short body-revision path is deliberately restricted to qualified exact
// local trace bytes. No inferred migration, schema alias or lifecycle change.
function qualifyBodyRevisionPredecessor(snapshot) {
  if (!snapshot?.bytes || !snapshot.relative.startsWith('.topics/') || !snapshot.relative.endsWith('.trace.md')) throw Error('portable.cli.author.body-revision.existing-trace-required');
  const text = snapshot.bytes.toString('utf8');
  if (!Buffer.from(text,'utf8').equals(snapshot.bytes) || canonicalC14nV2SelfState(text).state !== 'verified') throw Error('portable.cli.author.body-revision.predecessor-unqualified');
  const parsed = parseArtifactMarkdown(text);
  if (!parsed.hasContinuityContext || !parsed.envelope.current.schema.id || !parsed.envelope.current.createdAt || !parsed.body.title) throw Error('portable.cli.author.body-revision.predecessor-unqualified');
  return parsed;
}
function renderBodyRevision(retained, rendered, body) {
  const candidate = parseArtifactMarkdown(rendered);
  for (const [before,after] of [[retained.envelope.envelopeSchema,candidate.envelope.envelopeSchema],[retained.envelope.current.schema,candidate.envelope.current.schema]]) {
    if (before.id !== after.id || before.target !== after.target || before.form !== after.form) throw Error('portable.cli.author.body-revision.schema-reference-change: use explicit --schema and qualify the actual intended schema change');
  }
  return replaceQualifiedArtifactBody(retained, body);
}

// Only the renderer's exact, locally recoverable predecessor declaration is
// eligible for implicit Parent retention. Do not guess external sources,
// repair historical references, or silently refresh a stale Parent digest.
function recoverImplicitOverwriteParent(predecessor) {
  const markdown = predecessor.bytes.toString('utf8');
  const parsed = parseArtifactMarkdown(markdown);
  const parent = parsed.envelope.parent;
  const entries = parsed.integrity.entries.filter((entry) => entry.towards !== 'self');
  const fail = (reason) => { throw Error(`portable.cli.author.overwrite.parent.${reason}: ${predecessor.relative}: review the predecessor and supply its exact --parent (and source/proof where required), or --no-parent only for an intentional parentless revision.`); };
  if (!parsed.hasContinuityContext || !parsed.envelope.current.schema.id || canonicalC14nV2SelfState(markdown).state !== 'verified') fail('predecessor-unqualified');
  const hasParentBlock = /^- Parent\s*$/m.test(markdown.split(/^---\s*$/m, 1)[0]);
  if (!parent.trace) {
    if (hasParentBlock || parent.schema.id || parent.origin || entries.length) fail('declaration-unresolved');
    return { reference: '', parent, entries };
  }
  const trace = parent.trace.replace(/\\/g, '/');
  if (classifyParentRecoveryReference(trace).kind !== 'local-relative' || trace.startsWith('/') || /^[A-Za-z]:/.test(trace) || /[?#%\u0000-\u001f]/.test(trace)) fail('explicit-source-required');
  const reference = normalizeWorkspaceRelativePath(path.posix.join(path.posix.dirname(predecessor.relative), trace));
  if (!reference || reference === predecessor.relative) fail('declaration-unresolved');
  return { reference, parent, entries };
}

function assertImplicitOverwriteParent(expected, markdown) {
  const candidate = parseArtifactMarkdown(markdown);
  const entries = candidate.integrity.entries.filter((entry) => entry.towards !== 'self');
  // Compare exact parsed Parent fields, recovery locators and digest entries.
  // A candidate must not silently change even a historical Parent witness.
  if (JSON.stringify(candidate.envelope.parent) !== JSON.stringify(expected.parent)
      || JSON.stringify(entries.map(parentIntegrityWitness)) !== JSON.stringify(expected.entries.map(parentIntegrityWitness))) {
    throw Error('portable.cli.author.overwrite.parent.preservation-blocked: the rendered candidate changes the predecessor Parent declaration or integrity witness; qualify the exact Parent explicitly or use the applicable lineage-maintenance operation.');
  }
}

function parentIntegrityWitness(entry) {
  return { method: entry.method, methodRaw: entry.methodRaw, declaredMethod: entry.declaredMethod, towards: entry.towards, towardsLabel: entry.towardsLabel, value: entry.value };
}

function resolveParentReference(flags = {}, state = {}) {
  const explicitParent = Object.prototype.hasOwnProperty.call(flags, 'parent');
  if (flags['no-parent']) {
    if (explicitParent) throw new Error('portable.cli.author.parent.conflicting-flags: --parent and --no-parent are mutually exclusive.');
    return '';
  }
  if (explicitParent) {
    const parent = normalizeParentReference(flags.parent);
    if (!parent) throw new Error('portable.cli.author.parent.invalid: An explicit --parent must be a safe Workspace-relative path or qualified Workspace selector; use --no-parent for an intentionally parentless artifact.');
    return parent;
  }
  return normalizeWorkspaceRelativePath(state?.lastAuthoredPath || state?.selectedHandoffPath || '');
}

export function normalizeParentReference(value = '') {
  const raw = String(value || '').trim().replace(/\\/g, '/').replace(/^\.\//, '');
  if (!raw || raw.startsWith('/') || /^[A-Za-z]:\//.test(raw)) return '';
  const marker = raw.indexOf('::');
  if (marker < 0) return normalizeWorkspaceRelativePath(raw);
  const workspaceId = raw.slice(0, marker).trim();
  const innerPath = normalizeWorkspaceRelativePath(raw.slice(marker + 2));
  if (!workspaceId || !/^[A-Za-z0-9._-]+$/.test(workspaceId) || !innerPath) return '';
  return `${workspaceId}::${innerPath}`;
}

function isWorkspaceQualifiedReference(value = '') {
  return /^[A-Za-z0-9._-]+::/.test(String(value || ''));
}

function defaultTransition(schemaId, hasParent) {
  if (!hasParent) return 'create-artifact';
  if (schemaId === 'tiinex.evidence.v1') return 'reference-record';
  return 'continue-from-record';
}

function firstHeading(markdown = '') {
  const match = String(markdown || '').match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : '';
}

function normalizeWorkspaceRelativePath(value = '') {
  const raw = String(value || '').trim().replace(/\\/g, '/').replace(/^\.\//, '');
  if (!raw || raw.startsWith('/') || /^[A-Za-z]:\//.test(raw)) return '';
  const parts = raw.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) return '';
  return parts.join('/');
}

function safeWorkspaceTarget(root, relative) {
  const target = path.resolve(root, relative);
  const rel = path.relative(root, target);
  if (!relative || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw new Error(`portable.cli.author.path.unsafe:${relative}`);
  return target;
}

function readContinuationState(snapshot) {
  if (snapshot.bytes === null) return {};
  try { return JSON.parse(snapshot.bytes.toString('utf8')); }
  catch { return {}; }
}

function nextContinuationState(previous = {}, patch = {}) {
  return Object.freeze({ ...previous, ...patch, schema: 'tiinex.portable.ground-continuation-state.v1', version: 1 });
}

function normalizeRuntimePaths(value) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.map((item) => String(item || '').trim()).filter(Boolean);
}

function mergeFindingSummaries(...summaries) {
  const counts = summaries.reduce((out, summary) => {
    const value = summary?.counts || {};
    out.error += Number(value.error || 0);
    out.warning += Number(value.warning || 0);
    out.info += Number(value.info || 0);
    return out;
  }, { error: 0, warning: 0, info: 0 });
  counts.total = counts.error + counts.warning + counts.info;
  return Object.freeze({ status: counts.error ? 'invalid' : counts.warning ? 'degraded' : 'clean', counts: Object.freeze(counts) });
}
