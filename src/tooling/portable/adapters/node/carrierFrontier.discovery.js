import { isZipTransportPath } from '../../handoff/carrierTransportFilename.js';
import { inspectPortableOutputPath } from '../../../../workspaces/path.portability.js';
import { resolve, dirname, join, posix } from 'node:path';
import { realpath, lstat, mkdtemp, writeFile, readFile, link, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { canonicalC14nV2SelfState } from '../../../../integrity/integrity.c14nV2.js';
import { parseArtifactMarkdown } from '../../../../artifacts/artifact.parse.js';
import { schemaRegistry } from '../../../../schemas/registry.js';
import { loadNodePortableInput } from '../../input/node.input.js';
import { inspectHandoffPackageV1 } from '../../handoff/handoffPackageV1.inspect.js';
import { listHandoffWorkspaceEntries, resolveHandoffWorkspaceEntry } from '../../handoff/workspaceByteProvider.js';
import { normalizePortableInput } from '../../input/portable.input.js';
import { projectPortableLineageOperativeState } from '../../lineage/lineage.operativeState.js';
import { searchPortableLineage } from '../../lineage/lineage.search.js';
import { projectPortableLineageRelationNeighborhood } from '../../lineage/lineage.relationNeighborhood.js';
import { projectPortableTransitionCatalog } from '../../transitions/transition.catalog.js';

export const CARRIER_FRONTIER_DISCOVERY_SCHEMA_ID = 'tiinex.portable.carrier-frontier-discovery.v1';
const CANDIDATE_KINDS = new Set(['evidence', 'task', 'project', 'reduction', 'return', 'decision', 'entry', 'handoff', 'process', 'transition-definition', 'role', 'policy', 'scaffold', 'other']);
const DISCOVERY_VIEWS = new Set(['frontier', 'inventory', 'members', 'search', 'focus']);
const MAX_READ_BYTES = 64 * 1024;

// Explicit local output, not a discovery operation or semantic transition.
// Share the exact qualified Workspace member resolver with source reads. No
// decoded content, implicit extraction, mutable source binding or authority.
export async function materializeCarriedMember(input = {}) {
  const schema = 'tiinex.portable.carried-member-materialization.v1';
  const reject = (reason, detail = '') => ({ schema, status: 'blocked', reason, detail });
  const carrier = String(input.carrier || '');
  const focus = String(input.focus || '');
  const output = String(input.output || '');
  if (!carrier.trim() || !focus.trim() || !output.trim() || [carrier,focus,output].some(x => /[\x00-\x1f]/.test(x))) return reject('explicit-carrier-focus-output-required');
  const outputPath = resolve(output);
  const length=inspectPortableOutputPath(output,{absolutePath:outputPath});
  if(length.state==='blocked') return {...reject(length.reasonCode,length.nextAction),filenamePortability:length};
  const parent = dirname(outputPath);
  // The host chooses an already-existing ordinary local directory. Do not
  // follow symlinked destination components or create a missing directory.
  // This is a trusted local filesystem operation, not a hostile-race sandbox.
  try {
    if (await realpath(parent) !== parent || !(await lstat(parent)).isDirectory()) return reject('destination-parent-not-canonical-directory');
    try { await lstat(outputPath); return reject('destination-exists'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  } catch (error) { return reject('destination-parent-unavailable', String(error.code || error.message)); }
  let inspection, material;
  try {
    if (!isZipTransportPath(carrier) || !(await lstat(resolve(carrier))).isFile()) return reject('carrier-must-be-regular-zip');
    material = await loadNodePortableInput([resolve(carrier)], { maxFiles: 10000, maxTextBytes: 16 * 1024 * 1024 });
    inspection = inspectHandoffPackageV1(material);
  } catch (error) { return reject('carrier-read-failed', String(error?.message || error)); }
  if (inspection.status !== 'valid' || (material.findings || []).some(f => f.severity === 'error')) return reject('carrier-unqualified');
  const member = exactCarriedMember(inspection.workspaceByteProvider, focus, '');
  const workspace = member && inspection.workspaces.find(w => w.workspaceId === member.workspaceId && w.bindingState === 'verified');
  if (!member || !workspace) return reject('exact-carried-member-unqualified');
  const bytes = Buffer.from(member.data);
  const digest = data => createHash('sha256').update(data).digest('hex');
  if (bytes.length !== member.bytes || digest(bytes) !== member.sha256) return reject('member-integrity-mismatch');
  if (input.expectedSha256 !== undefined && String(input.expectedSha256) !== member.sha256) return reject('expected-member-sha256-mismatch');
  if (input.expectedArchiveSha256 !== undefined && String(input.expectedArchiveSha256) !== workspace.archiveSha256) return reject('expected-archive-sha256-mismatch');
  // Stage and verify the bytes before publishing via an exclusive hard link.
  // link() never replaces an existing destination, including a symlink.
  // If the filesystem cannot support this safe publication, fail closed.
  let staging = '', published = false, failure = null, cleanup = null;
  try {
    staging = await mkdtemp(join(parent, '.tiinex-member-'));
    const staged = join(staging, 'payload');
    await writeFile(staged, bytes, { flag: 'wx', mode: 0o600 });
    const written = await readFile(staged);
    if (written.length !== bytes.length || digest(written) !== member.sha256) throw Error('staged-member-integrity-mismatch');
    if (await realpath(parent) !== parent) throw Error('destination-parent-changed');
    await link(staged, outputPath);
    published = true;
  } catch (error) { failure = String(error.code || error.message); }
  finally {
    if (staging) try { await rm(staging, { recursive: true, force: true }); } catch (error) { cleanup = String(error.code || error.message); }
  }
  if (!published) return { ...reject(failure === 'EEXIST' ? 'destination-exists' : 'local-output-failed', failure), ...(cleanup ? { stagingCleanup: 'failed', stagingPath: staging, cleanup } : {}) };
  return { schema, status: 'ready', source: { carrier: resolve(carrier), focusArg: focus, workspaceId: member.workspaceId, workspaceRelativePath: member.workspaceRelativePath, archiveSha256: workspace.archiveSha256, sha256: member.sha256, bytes: bytes.length }, output: { path: outputPath, bytes: bytes.length, sha256: member.sha256, status: 'written-exact-local-copy' }, ...(cleanup ? { stagingCleanup: 'failed', stagingPath: staging, cleanup } : {}), boundary: 'Exact carried member copy only. No semantic qualification, applicability, currentness, execution, canonical source change, Role/Task assignment, or remote mutation. Local destination is explicitly selected; the copy is not a new qualified artifact or Workspace.' };
}

// A bounded, read-only composition of existing qualified carrier and lineage providers.
// An eligible topology leaf is NOT automatically an active/current work frontier.
export async function discoverCarrierFrontier(input = {}) {
  const carrier = String(input.carrier || input.package || '').trim();
  if (!carrier) return blocked('carrier-path-required');
  const view = String(input.view || 'frontier');
  if (!DISCOVERY_VIEWS.has(view)) return blocked('view-invalid', 'Expected --view frontier|inventory|members|search|focus.');
  const scope = input.scope === undefined || input.scope === '' ? (view === 'members' ? 'all' : 'topics') : String(input.scope);
  if (scope !== 'topics' && scope !== 'all') return blocked('scope-invalid', 'Expected --scope topics|all.');
  const query = String(input.query || '').trim().toLowerCase();
  // Optional exact-member guards bind a subsequent focus to a previously
  // observed search source. Do not silently ignore them on another view.
  const rangedRead = input.readOffset !== undefined || input.readBytes !== undefined;
  if (rangedRead && (view !== 'focus' || input.readContent !== true || input.readOffset === undefined)) return blocked('read-range-requires-focus-read', 'Use --view focus --focus <workspace/path> --read-content --read-offset <byte-offset> [--read-bytes <4..65536>].');
  const readOffset = rangedRead ? Number(input.readOffset) : 0;
  const readBytes = input.readBytes === undefined ? MAX_READ_BYTES : Number(input.readBytes);
  if (rangedRead && (!/^\d+$/.test(String(input.readOffset)) || !Number.isSafeInteger(readOffset) || readOffset < 0 || !/^\d+$/.test(String(readBytes)) || (input.readBytes !== undefined && !/^\d+$/.test(String(input.readBytes))) || !Number.isSafeInteger(readBytes) || readBytes < 4 || readBytes > MAX_READ_BYTES)) return blocked('read-range-invalid', 'Offsets are zero-based nonnegative byte integers; requested range is 4..65536 bytes.');
  const expectedMember = input.expectedSha256;
  const expectedArchive = input.expectedArchiveSha256;
  if (expectedMember !== undefined || expectedArchive !== undefined) {
    if (view !== 'focus') return blocked('expected-digest-requires-focus-view');
    if ([expectedMember, expectedArchive].some(value => value !== undefined && !/^[0-9a-f]{64}$/.test(String(value)))) return blocked('expected-digest-invalid');
  }
  const kindFilter = String(input.kind || '').trim();
  if (kindFilter && !CANDIDATE_KINDS.has(kindFilter)) return blocked('kind-invalid', 'Expected a known schema-derived candidate kind.');
  if (query && view !== 'members' && view !== 'search') return blocked('query-requires-members-view', 'Use --view members for ordinary path substrings, or --view search for text navigation over carried typed artifacts.');
  if (view === 'focus') {
    if (!String(input.focus || '').trim()) return blocked('focus-view-requires-exact-focus', 'Select --focus <workspace/path>.');
    if (input.query || input.kind || input.cursor || input.full || input.limit !== undefined || input.processTopology || input.contextSource || input.compareCarrier) return blocked('focus-view-incompatible', 'Use a separate inventory, search, Process topology or comparison view. Focus has an exact coordinate and optional depth/read.');
  }
  if (view === 'search') {
    if (!query || !/[a-z0-9]/i.test(query.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')) || query.length > 256) return blocked('search-query-invalid', 'Supply a nonempty supported textual query of at most 256 characters. The shared lexical search normalizes Latin letters and numbers.');
    if (input.focus || input.readContent || input.processTopology || input.contextSource || input.depth !== undefined || input.full) return blocked('search-view-incompatible', 'Use bounded search pages and a separate exact focus read or comparison.');
  }
  if (view === 'members' && (input.focus || input.kind || input.readContent || input.processTopology || input.contextSource || input.depth !== undefined || input.compareCarrier)) return blocked('members-view-incompatible', 'Use a separate exact focus read or lineage query for these options.');
  if (input.contextSource && !input.processTopology) return blocked('context-source-requires-process-topology', 'Use --context-source only together with --focus <qualified-process-path> --process-topology.');
  if (input.processTopology && !String(input.focus || '').trim()) return blocked('process-topology-requires-focus', 'Use --focus <qualified-process-path> with --process-topology.');
  if (input.readContent && !String(input.focus || '').trim()) return blocked('read-content-requires-focus', 'Use --focus <workspace/path> with --read-content.');
  const requestedLimit = input.limit === undefined || input.limit === '' ? 15 : Number(input.limit);
  if (input.full !== true && (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100)) return blocked('limit-invalid', 'Expected --limit integer from 1 to 100.');
  const limit = input.full === true ? Number.MAX_SAFE_INTEGER : requestedLimit;
  if (input.full === true && input.cursor) return blocked('cursor-with-full-invalid', 'Choose either --full or a cursor-paginated view.');
  const focus = String(input.focus || '').trim();
  const workspaceFilter = String(input.workspace || '').trim();
  const requestedDepth = input.depth === undefined || input.depth === '' ? (view === 'focus' ? 1 : 2) : Number(input.depth);
  if (!Number.isSafeInteger(requestedDepth) || requestedDepth < 1 || requestedDepth > 4) return blocked('depth-invalid', 'Expected --depth integer from 1 to 4.');
  if (input.depth !== undefined && !focus) return blocked('depth-requires-focus', 'Use --depth with --focus.');
  const compareCarrier = String(input.compareCarrier || '').trim();
  if (view === 'search' && compareCarrier) {
    if (input.cursor) return blocked('paired-search-cursor-invalid', 'Page either exact source separately using its own returned cursor.');
    if (resolve(carrier) === resolve(compareCarrier)) return blocked('paired-search-requires-distinct-carrier-paths');
    // Two independently inspected corpora; do not union records with identical
    // Workspace IDs, path coordinates or artifact identities. No common base,
    // relative recency, matching subjects or semantic merge is implied.
    const common = { ...input, compareCarrier: undefined, cursor: undefined };
    const left = await discoverCarrierFrontier({ ...common, carrier });
    const right = await discoverCarrierFrontier({ ...common, carrier: compareCarrier });
    if (left.status === 'blocked' || right.status === 'blocked') {
      return { ...blocked('paired-search-source-unqualified', 'Both independent source queries must qualify. A blocked source is not an empty match.'), view: 'search', mode: 'paired-independent-carriers', sources: [{side:'left',carrier:resolve(carrier),status:left.status,reason:left.reason || null},{side:'right',carrier:resolve(compareCarrier),status:right.status,reason:right.reason || null}] };
    }
    return { schema: CARRIER_FRONTIER_DISCOVERY_SCHEMA_ID,
      status: [left,right].some(value => value.status !== 'ready') ? 'ready-with-bounded-lineage-findings' : 'ready', view:'search', mode:'paired-independent-carriers', query,
      sources:[{side:'left',...left},{side:'right',...right}],
      boundary:'Separate qualified lexical navigation. The same Workspace ID or path across sources does not identify a shared artifact, ancestor, equivalent knowledge, or winner. Limit is per source; continue pagination separately. Read source-bound exact focus and decide semantic ownership, equivalence and conflicts independently. No merge, authority, mutation or semantic acceptance.' };
  }
  let material;
  try {
    material = await loadNodePortableInput([resolve(carrier)], { maxFiles: 10000, maxTextBytes: 16 * 1024 * 1024 });
  } catch (error) {
    return blocked('carrier-read-failed', String(error?.message || error));
  }
  const inspection = inspectHandoffPackageV1(material);
  if (inspection.status !== 'valid' || (material.findings || []).some((finding) => finding.severity === 'error')) {
    return blocked('carrier-unqualified', '', inspection.findings || []);
  }
  const files = [];
  const workspaceCounts = [];
  const ordinaryMembers = [];
  for (const workspace of inspection.workspaces || []) {
    const workspaceId = String(workspace.workspaceId || '');
    const entries = listHandoffWorkspaceEntries(inspection.workspaceByteProvider, workspaceId);
    if (!workspaceId || workspace.bindingState !== 'verified') return blocked('workspace-binding-unqualified', workspaceId);
    let count = 0;
    for (const entry of entries) {
      const innerPath = String(entry.path || entry.innerPath || '');
      if (!innerPath.endsWith('.trace.md') && !innerPath.endsWith('.workspace.md')) {
        // Metadata only: do not decode or inspect ordinary member contents
        // for discovery. These names are not artifact titles or authority.
        ordinaryMembers.push({ workspaceId, path: innerPath, focusArg: `${workspaceId}/${innerPath}`, bytes: entry.bytes, sha256: entry.sha256, materialKind: 'ordinary-workspace-member' });
        continue;
      }
      files.push({ path: `${workspaceId}/${innerPath}`, content: Buffer.from(entry.data).toString('utf8') });
      count++;
    }
    workspaceCounts.push({ id: workspaceId, records: count, coverage: 'complete-qualified-carried-snapshot' });
  }
  if (workspaceFilter && !workspaceCounts.some((workspace) => workspace.id === workspaceFilter)) {
    return blocked('workspace-filter-unqualified', 'The selected Workspace is not a verified member of this carrier.');
  }
  if (view === 'members') return projectOrdinaryMembers({ ordinaryMembers, workspaceCounts, scope, workspaceFilter, query, limit, cursor: input.cursor });
  const memberInventory = {
    total: ordinaryMembers.filter((entry) => !workspaceFilter || entry.workspaceId === workspaceFilter).length,
    byWorkspace: workspaceCounts.filter((workspace) => !workspaceFilter || workspace.id === workspaceFilter).map((workspace) => ({ workspaceId: workspace.id, members: ordinaryMembers.filter((entry) => entry.workspaceId === workspace.id).length })),
    coverage: 'ordinary members of verified carried snapshots, including outside .topics; not external sources',
    navigation: '--view members [--workspace <id>] [--query <path-substring>] --brief',
    boundary: 'Frontier and schema-typed inventory omit ordinary files. Counts do not establish relevance, semantic qualification, currentness or absence outside the carried snapshots.'
  };
  const parsed = normalizePortableInput({ files });
  const projection = projectPortableLineageOperativeState({ records: parsed.records, findings: parsed.findings });
  if (view === 'search') return projectCarriedArtifactSearch({ carrier, parsed, projection, inspection, workspaceCounts, scope, workspaceFilter, kindFilter, query, limit, cursor: input.cursor });
  const recordsByPath = new Map(parsed.records.map((record) => [record.path, record]));
  const sourceBytesByPath = new Map(files.map((file) => [file.path, file.content]));
  const leafNodes = projection.nodes.filter((node) => node.topology.leaf);
  const nodesById = new Map(projection.nodes.map((node) => [node.id, node]));
  const mismatchNodePaths = new Set((projection.findings || []).filter((finding) => finding.code === 'lineage.parent.integrityMismatch').map((finding) => String(finding.nodeId || '')));
  const scopeCandidates = leafNodes.filter((node) => scope === 'all' || node.path.includes('/.topics/'))
    .map((node) => {
      const record = recordsByPath.get(node.path) || {};
      const createdAt = String(record.currentCreatedAt || '');
      return {
        workspaceId: node.path.split('/')[0],
        path: node.path.substring(node.path.indexOf('/') + 1),
        title: node.title,
        createdAt,
        schemaId: node.schemaId,
        topology: node.topology.role,
        currentness: node.currentness.state,
        lifecycle: node.lifecycle.state,
        classification: 'topological-leaf-only',
        artifactKind: artifactKind(node.schemaId),
        focusArg: node.path,
        navigation: parentNavigation(node, nodesById, mismatchNodePaths)
      };
    })
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt) || left.workspaceId.localeCompare(right.workspaceId) || left.path.localeCompare(right.path));
  // The default feed continues to mean topology leaves. Inventory is an
  // explicitly selected alternative view of ALL schema-typed nodes, including
  // Tasks with Evidence children. It does not change frontier semantics.
  // A Process canonical identifier is part of the exact declared Process
  // Identity, never a unique key by itself. Expose collisions, not a winner.
  const declaredProcessIdentities = projection.nodes.filter((node) => artifactKind(node.schemaId) === 'process')
    .map((node) => ({ path: node.path, canonicalIdentifier: exactDeclaredProcessIdentifier(sourceBytesByPath.get(node.path) || '') }))
    .filter((entry) => entry.canonicalIdentifier);
  const processIdentifierCollisions = Object.values(Object.groupBy(declaredProcessIdentities, (entry) => entry.canonicalIdentifier))
    .filter((entries) => entries.length > 1)
    .map((entries) => ({ canonicalIdentifier: entries[0].canonicalIdentifier,
      sources: entries.map((entry) => entry.path).sort(),
      disposition: 'ambiguous-exact-source-selection-required; no-process-applicability-or-execution-inferred' }))
    .sort((a, b) => a.canonicalIdentifier.localeCompare(b.canonicalIdentifier));
  const capabilityAvailability = projectCarriedProcessAndTransitionAvailability(projection.nodes, sourceBytesByPath, scope);
  const inventoryCandidates = view === 'inventory' ? projection.nodes
    .filter((node) => scope === 'all' || node.path.includes('/.topics/'))
    .map((node) => {
      const record = recordsByPath.get(node.path) || {};
      return {
        workspaceId: node.path.split('/')[0],
        path: node.path.substring(node.path.indexOf('/') + 1),
        title: node.title,
        createdAt: String(record.currentCreatedAt || ''),
        schemaId: node.schemaId,
        topology: node.topology.role,
        topologicalLeaf: Boolean(node.topology.leaf),
        currentness: node.currentness.state,
        lifecycle: node.lifecycle.state,
        classification: 'schema-typed-inventory-not-current-work',
        artifactKind: artifactKind(node.schemaId),
        ...(artifactKind(node.schemaId) === 'process' ? {
          canonicalIdentifier: exactDeclaredProcessIdentifier(sourceBytesByPath.get(node.path) || '') || null,
          canonicalIdentifierBoundary: 'declared Process Identity; not a source-unique key, selected Process or applicable runtime contract'
        } : {}),
        focusArg: node.path,
        navigation: parentNavigation(node, nodesById, mismatchNodePaths)
      };
    })
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt) || left.workspaceId.localeCompare(right.workspaceId) || left.path.localeCompare(right.path))
    : [];
  const sourceCandidates = view === 'inventory' ? inventoryCandidates : scopeCandidates;
  const candidates = sourceCandidates.filter((candidate) => (!workspaceFilter || candidate.workspaceId === workspaceFilter)
    && (!kindFilter || candidate.artifactKind === kindFilter));
  // A cursor is scoped to this exact ordered candidate projection, not merely a
  // filename or wall-clock time. A changed snapshot invalidates old cursors.
  const fingerprint = createHash('sha256').update(JSON.stringify({scope, view, workspaceFilter, kindFilter, candidates})).digest('hex');
  const requestedCursor = String(input.cursor || '').trim();
  const cursorState = requestedCursor ? decodeFrontierCursor(requestedCursor) : { offset: 0, fingerprint, scope, view, workspaceFilter, kindFilter };
  if (!cursorState || cursorState.scope !== scope || (cursorState.view || 'frontier') !== view || cursorState.workspaceFilter !== workspaceFilter || cursorState.kindFilter !== kindFilter || cursorState.fingerprint !== fingerprint
      || !Number.isSafeInteger(cursorState.offset) || cursorState.offset < 0 || (requestedCursor && cursorState.offset >= candidates.length)) {
    return blocked('cursor-invalid-or-stale', 'Cursor must come from this same qualified carrier and scope; restart at the first page after a change.');
  }
  const offset = cursorState.offset;
  const page = candidates.slice(offset, offset + limit);
  const nextOffset = offset + page.length;
  const nextCursor = nextOffset < candidates.length ? encodeFrontierCursor({ offset: nextOffset, scope, view, workspaceFilter, kindFilter, fingerprint }) : null;
  const latestCandidateByWorkspace = workspaceCounts.map((workspace) => {
    const latest = scopeCandidates.find((candidate) => candidate.workspaceId === workspace.id);
    return {
      workspaceId: workspace.id,
      latestCandidate: latest ? { ...latest } : null,
      meaning: latest ? 'latest-qualified-topological-candidate-in-scope' : 'no-topological-candidate-in-selected-scope'
    };
  });
  // Reuse the qualified Core relation projection instead of attempting to
  // infer a controlling Task or a semantic currentness winner from leaf order.
  // Ordinary carried files are not lineage nodes. For an explicit exact text
  // read only, resolve their bytes from the same verified Workspace provider;
  // never widen the lineage input or let a plain file substitute for a typed
  // Process/relationship focus. Exact paths do not accept provider aliases.
  const selectedMember = view === 'focus' ? exactCarriedMember(inspection.workspaceByteProvider, focus, workspaceFilter) : null;
  if (view === 'focus' && !selectedMember) return blocked('focus-view-member-unqualified', 'Select an exact carried Workspace/member coordinate.');
  if (selectedMember && expectedMember !== undefined && selectedMember.sha256 !== expectedMember) return blocked('expected-member-sha256-mismatch');
  if (selectedMember && expectedArchive !== undefined && inspection.workspaces.find(w => w.workspaceId === selectedMember.workspaceId)?.archiveSha256 !== expectedArchive) return blocked('expected-archive-sha256-mismatch');
  const ordinaryMember = input.readContent && !input.processTopology && input.depth === undefined &&
    !focus.endsWith('.trace.md') && !focus.endsWith('.workspace.md')
    ? exactCarriedMember(inspection.workspaceByteProvider, focus, workspaceFilter) : null;
  const focusNeighborhood = focus && !ordinaryMember ? projectPortableLineageRelationNeighborhood({
    records: parsed.records.map((record) => ({ ...record, workspaceId: String(record.path || '').split('/')[0] })),
    findings: parsed.findings,
    focus,
    depth: requestedDepth,
    representationCoverage: 'complete'
  }) : null;
  if (focusNeighborhood && focusNeighborhood.status !== 'ready') return blocked('focus-unresolved', focus, focusNeighborhood.findings || []);
  let processTopology = null;
  if (input.processTopology) {
    const processRoot = projection.nodes.find((node) => node.path === focus);
    if (!processRoot || processRoot.schemaId !== 'tiinex.process.v1') return blocked('process-topology-focus-not-process', 'The selected exact focus must be a qualified tiinex.process.v1 record.');
    processTopology = projectQualifiedProcessTopology({processRoot, nodesById, sourceBytesByPath, parsed,
      mismatchNodePaths, files, processIdentifierCollisions});
    if (processTopology.status === 'blocked') return blocked(processTopology.reason, processTopology.detail);
    if (input.contextSource) {
      const contextPath = String(input.contextSource).trim();
      const evidence = projectExplicitContextReferences({contextPath,processPath:focus,sourceBytesByPath,recordsByPath});
      if (evidence.status === 'blocked') return blocked(evidence.reason,evidence.detail);
      processTopology.contextReferenceEvidence = evidence;
    }
  }
  // An exact qualified carried-Workspace member can be read without external
  // archive surgery. Bytes are qualified as carried, not promoted to semantic
  // currency, instruction authority or Process applicability.
  // Exact-source Entry navigation is visible at focus time, even when an
  // Entry's full method is long. This is a derived reading aid, NOT activation.
  // Preserve the full source as the only controlling Entry method.
  const focusedSource = focus ? sourceBytesByPath.get(focus) : undefined;
  const focusedRecord = focus ? recordsByPath.get(focus) : undefined;
  const entryMethodLens = focusedSource !== undefined && focusedRecord &&
    String(focusedRecord.schemaId || '').startsWith('tiinex.entry.') &&
    focusNeighborhood?.nodes?.some((node) => node.path === focus)
      ? projectSourceBoundEntryMethodLens(focusedSource, focus) : null;
  const focusedSchemaContinuity = focusedSource !== undefined && focusedRecord &&
    ['tiinex.party.role.v1','tiinex.handoff.v1'].includes(String(focusedRecord.schemaId || '')) &&
    focusNeighborhood?.nodes?.some((node) => node.path === focus)
      ? projectFocusedSchemaContinuity(focusedSource, focus) : null;
  let sourceRead = null;
  if (input.readContent) {
    const record = recordsByPath.get(focus);
    if (!ordinaryMember && (!record || !focusNeighborhood || !focusNeighborhood.nodes.some((node) => node.path === focus))) {
      return blocked('read-content-focus-unqualified', 'Select an exact qualified member using --focus <workspace/path>.');
    }
    const member = ordinaryMember || exactCarriedMember(inspection.workspaceByteProvider, focus, workspaceFilter);
    if (!member) return blocked('read-content-member-unavailable');
    const bytes = Buffer.from(member.data);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (bytes.length !== member.bytes || sha256 !== member.sha256) return blocked('read-content-member-integrity-mismatch');
    const archiveSha256 = inspection.workspaces.find(w => w.workspaceId === member.workspaceId)?.archiveSha256;
    const exactMember = { carrier: resolve(carrier), focusArg: focus, workspaceId: member.workspaceId, archiveSha256, sha256, byteLength: bytes.length };
    const content = bytes.toString('utf8');
    const losslessText = Buffer.from(content, 'utf8').equals(bytes) && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(content);
    if (!rangedRead && bytes.length > MAX_READ_BYTES) {
      const headingNavigation = losslessText && /\.md$/i.test(focus) ? projectBoundedMarkdownHeadings(content) : null;
      return { ...blocked('read-content-too-large', `Exact member is ${bytes.length} bytes; read-content maximum is ${MAX_READ_BYTES} bytes. No truncated text is returned.`), exactMember, losslessText, ...(headingNavigation ? { headingNavigation } : {}) };
    }
    if (!losslessText) {
      return { ...blocked('read-content-not-lossless-text', 'Exact member is not lossless UTF-8 text without binary control characters. No replacement or partial text is returned.'), exactMember };
    }
    let range = null;
    let returnedContent = content;
    if (rangedRead) {
      if (readOffset > bytes.length || (readOffset === bytes.length && bytes.length !== 0)) return blocked('read-offset-out-of-bounds');
      // Never move the requested start. End may move back by at most three
      // bytes to preserve a complete UTF-8 code point. The returned range
      // records the exact interval, not a silently truncated full read.
      if ((bytes[readOffset] & 0xc0) === 0x80) return blocked('read-offset-not-utf8-boundary');
      let end = Math.min(bytes.length, readOffset + readBytes);
      while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end--;
      const page = bytes.subarray(readOffset, end);
      returnedContent = page.toString('utf8');
      range = { startByte: readOffset, endByteExclusive: end, byteLength: page.length,
        sha256: createHash('sha256').update(page).digest('hex'), requestedBytes: readBytes,
        nextOffset: end < bytes.length ? end : null, complete: readOffset === 0 && end === bytes.length };
    }
    sourceRead = {
      focusArg: focus, byteLength: bytes.length, sha256,
      content: returnedContent, contentBasis: rangedRead ? 'exact-carried-workspace-member-byte-range' : 'exact-carried-workspace-member-in-qualified-package',
      ...(range ? { range, archiveSha256 } : {}),
      ...(ordinaryMember ? {
        materialKind: 'ordinary-workspace-member',
        workspaceId: member.workspaceId, workspaceRelativePath: member.workspaceRelativePath,
        authorityBoundary: 'Readable exact carried member bytes only, not a lineage node, qualified artifact, currentness, process selection, executable instruction, acceptance or permission.'
      } : {
        authorityBoundary: 'Readable source bytes only, not currentness, process selection, executable instruction, acceptance or permission.'
      })
    };
  }
  let carrierComparison = null;
  if (compareCarrier) {
    let other;
    try { other = await loadNodePortableInput([resolve(compareCarrier)], { maxFiles: 10000, maxTextBytes: 16 * 1024 * 1024 }); }
    catch (error) { return blocked('comparison-carrier-read-failed', String(error?.message || error)); }
    const otherInspection = inspectHandoffPackageV1(other);
    if (otherInspection.status !== 'valid' || (other.findings || []).some((finding) => finding.severity === 'error')) return blocked('comparison-carrier-unqualified', '', otherInspection.findings || []);
    carrierComparison = compareQualifiedWorkspaceSnapshots(inspection, otherInspection);
  }
  const mismatches = (projection.findings || []).filter((finding) => finding.code === 'lineage.parent.integrityMismatch');
  const materialFindings = (projection.findings || []).filter((finding) => finding.severity === 'error');
  // Relation-neighborhood projection and operative-state integrity findings are
  // independent. Surface matching global Parent mismatches for every focused
  // node instead of allowing an empty neighborhood.findings to imply integrity.
  const focusedNodePaths = new Set((focusNeighborhood?.nodes || []).map((node) => String(node.path || '')));
  const focusIntegrityFindings = focusNeighborhood ? mismatches.filter((finding) => focusedNodePaths.has(finding.nodeId))
    .map((finding) => ({ code: finding.code, nodeId: finding.nodeId, target: finding.target, severity: finding.severity,
      triage: 'requires-exact-parent-material-and-lineage-review; not automatically a current-work blocker' })) : null;
  if (view === 'focus') {
    const focusNode = projection.nodes.find(node => node.path === focus);
    if (!ordinaryMember && (!focusNode || !focusedRecord || !focusNeighborhood?.nodes?.some(node => node.path === focus))) return blocked('focus-view-typed-record-unqualified');
    const workspace = inspection.workspaces.find(w => w.workspaceId === selectedMember.workspaceId);
    const related = new Set([focus,...focusedNodePaths]);
    const relevantMaterialFindings = materialFindings.filter(f => related.has(f.nodeId) || related.has(f.path) || related.has(f.target));
    return {
      schema: CARRIER_FRONTIER_DISCOVERY_SCHEMA_ID, status: mismatches.length || materialFindings.length ? 'ready-with-bounded-lineage-findings' : 'ready', view, scope,
      selected: {
        workspaceId: selectedMember.workspaceId, path: selectedMember.workspaceRelativePath, focusArg: focus, archiveSha256: workspace.archiveSha256, sha256: selectedMember.sha256, bytes: selectedMember.bytes,
        materialKind: ordinaryMember ? 'ordinary-workspace-member' : 'typed-carried-artifact',
        ...(focusNode ? {schemaId: focusNode.schemaId, title: focusNode.title, createdAt: String(focusedRecord.currentCreatedAt || ''), topology: focusNode.topology.role, currentness: focusNode.currentness.state, lifecycle: focusNode.lifecycle.state} : {})
      },
      focus: focusNeighborhood ? {
        status: focusNeighborhood.status, depth: requestedDepth, summary: focusNeighborhood.summary,
        nodes: (focusNeighborhood.nodes || []).map(({id,path,title,schemaId})=>({id,path,title,schemaId})),
        edges: (focusNeighborhood.edges || []).map(({kind,semanticCategory,from,to,declaredBy,reference,declaration,resolution,qualification})=>({kind,semanticCategory,from,to,declaredBy,reference,declaration,resolution,qualification})),
        findings: focusNeighborhood.findings, parentIntegrityFindings: focusIntegrityFindings
      } : null,
      sourceRead, entryMethodLens, focusedSchemaContinuity,
      integrity: { parentIntegrityMismatches: mismatches.length, materialErrors: materialFindings.length, focusedMaterialFindings: relevantMaterialFindings, otherMaterialErrors: materialFindings.length-relevantMaterialFindings.length, otherParentIntegrityMismatches: mismatches.length-(focusIntegrityFindings?.length || 0) },
      navigation: { moreRelatedContext: '--view focus --focus <exact-workspace/path> --depth <1..4> [--read-content]', fullExistingProjection: '--focus <exact-workspace/path> --read-content', schemaGuide: focusNode ? `schema-guide --schema ${focusNode.schemaId} --task read --brief` : null, schemaGuideBoundary: 'Schema identity is the carried artifact declaration. A selected runtime guide may differ from a historical reference; qualify exact schema material before authoring or revising.' },
      boundaries: { carrier: 'Verified exact carried Workspace member; only selected relation neighborhood and global integrity counts, not full inventory or currentness.', semantics: 'Explicit loaded relations, not inferred semantic owners or applicable Tasks/Processes. Ordinary members have no lineage. Exact read is source material, not proof of truth or authority.', omissions: 'Unrelated frontier feed and broad topology are omitted; non-focused errors remain counted. Use existing inventory/full projection for detail. Depth is bounded; missing edges are not global absence.' }
    };
  }
  const result = {
    schema: CARRIER_FRONTIER_DISCOVERY_SCHEMA_ID,
    status: mismatches.length || materialFindings.length ? 'ready-with-bounded-lineage-findings' : 'ready',
    scope, view,
    entryMethodLens,
    focusedSchemaContinuity,
    processIdentifierCollisions: view === 'inventory' && kindFilter === 'process' ? processIdentifierCollisions : [],
    capabilityAvailability,
    memberInventory,
    summary: {
      qualifiedWorkspaces: workspaceCounts.length,
      loadedRecords: parsed.records.length,
      topologicalLeaves: leafNodes.length,
      selectedTopologicalLeaves: scopeCandidates.filter((candidate) => (!workspaceFilter || candidate.workspaceId === workspaceFilter) && (!kindFilter || candidate.artifactKind === kindFilter)).length,
      selectedInventoryRecords: view === 'inventory' ? candidates.length : null,
      inScopeTopologicalLeaves: scopeCandidates.length,
      unresolvedCurrentness: projection.summary.unresolvedCurrentness,
      parentIntegrityMismatches: mismatches.length,
      materialErrors: materialFindings.length,
      shown: page.length
    },
    workspaces: workspaceCounts,
    latestCandidateByWorkspace,
    frontierReconciliation: reconcileObservedFrontiers(scopeCandidates, workspaceCounts, projection.nodes, recordsByPath, scope),
    feed: {
      ordering: 'declared-created-at-descending-then-workspace-and-path',
      total: candidates.length, offset, returned: page.length, hasMore: nextCursor !== null, nextCursor,
      view, filter: { workspace: workspaceFilter || null, kind: kindFilter || null },
      inScopeTotal: scopeCandidates.length,
      candidateKindCounts: candidateKindCounts(candidates),
      inScopeCandidateKindCounts: candidateKindCounts(scopeCandidates),
      visibleWorkspaceDistribution: workspaceDistribution(page),
      interpretation: view === 'inventory' ? 'Schema-typed inventory includes non-leaf artifacts, including Tasks with Evidence children; this is not current work or a priority rank. latestCandidateByWorkspace remains a separate leaf view.' : 'A chronological, optionally filtered, schema-typed leaf feed, not an activity rank or semantic work state. latestCandidateByWorkspace always reflects the unfiltered selected scope; --cursor retrieves subsequent pages of the same exact filter.'
    },
    focusNeighborhood,
    focusIntegrityFindings,
    processTopology,
    sourceRead,
    carrierComparison,
    chronology: {
      createdAt: 'declared-artifact-Current.Created-At',
      modifiedAt: 'unavailable-without-a-qualified-version-or-source-comparison',
      semanticCurrentness: 'unresolved-unless-explicit-qualified-facts-are-supplied',
      boundary: 'A newer bootstrap, ZIP timestamp, or implementation source file does not backfill a trace last-modified timestamp.'
    },
    candidates: page,
    integrityFindings: mismatches.map((finding) => ({ code: finding.code, nodeId: finding.nodeId, target: finding.target, severity: finding.severity,
      triage: 'requires-exact-parent-material-and-lineage-review; not automatically a current-work blocker' })),
    boundaries: {
      carrier: 'qualified Package V1 and complete carried Workspace archive bindings only',
      source: 'read-only; no extraction of Workspace trees or remote access',
      ordering: 'declared Created At used for triage only; never semantic currentness; cursors are bound to scope, filters and snapshot',
      navigation: 'Parent breadcrumbs reflect only resolved topology in loaded material; they may include integrity-mismatched relations and cannot establish control, applicability, supersession or authorization',
      currentness: 'unresolved without separately qualified facts; use --focus <workspace/path> for qualified relation neighborhood before deciding controlling work',
      leaves: 'In frontier view candidates are topological leaves; inventory view includes all matching schema-typed artifacts, including non-leaf Tasks. Neither is a currentness, priority, or authority decision. latestCandidateByWorkspace is always a separate leaf view.',
      reconciliation: 'frontierReconciliation describes distributions and observed shared Parent contexts over the unfiltered in-scope leaves; it neither selects a priority nor asserts active work, causal modification, owner authority, or semantic currentness',
      findings: 'Global Parent mismatches and focusIntegrityFindings use the operative-state integrity projection; neighborhood.findings alone does not establish Parent integrity. This operation does not repair artifacts',
      comparison: 'When --compare-carrier is supplied, qualified snapshot byte deltas indicate differences between two received snapshots only; they are not last-modified timestamps, global missing-workspace proof or semantic supersession.'
    }
  };
  if (!input.brief) return result;
  return {
    schema: result.schema, status: result.status, scope, view,
    entryMethodLens: result.entryMethodLens,
    focusedSchemaContinuity: result.focusedSchemaContinuity,
    processIdentifierCollisions: result.processIdentifierCollisions,
    capabilityAvailability: result.capabilityAvailability,
    memberInventory: result.memberInventory,
    summary: result.summary,
    feed: { view, total: result.feed.total, offset: result.feed.offset, returned: result.feed.returned, hasMore: result.feed.hasMore,
      nextCursor: result.feed.nextCursor, filter: result.feed.filter, candidateKindCounts: result.feed.candidateKindCounts,
      interpretation: result.feed.interpretation },
    candidates: result.candidates.map(({workspaceId,path,title,schemaId,artifactKind,topologicalLeaf,currentness,classification,focusArg,canonicalIdentifier,canonicalIdentifierBoundary}) =>
      ({workspaceId,path,title,schemaId,artifactKind,topologicalLeaf: topologicalLeaf ?? (view === 'frontier'),currentness,classification,focusArg,
        ...(artifactKind === 'process' && view === 'inventory' ? { canonicalIdentifier, canonicalIdentifierBoundary } : {})})),
    focus: result.focusNeighborhood ? {
      status: result.focusNeighborhood.status, summary: result.focusNeighborhood.summary,
      nodes: (result.focusNeighborhood.nodes || []).map(({id,path,title,schemaId})=>({id,path,title,schemaId})),
      // Preserve actual directed connections in the bounded focus projection.
      // A list of connected nodes alone cannot tell a reader which is a
      // Parent, dependency, or relation target. Keep resolution/qualification
      // separate from the independent Parent integrity findings below.
      edges: (result.focusNeighborhood.edges || []).map(({kind,semanticCategory,from,to,declaredBy,reference,declaration,resolution,qualification}) => ({kind,semanticCategory,from,to,declaredBy,reference,declaration,resolution,qualification})),
      edgeBoundary: 'Explicit loaded reference/relationship projection, not semantic currentness, execution order or acceptance. Check Parent integrity findings separately; ordinary body links are not promoted to typed relations.',
      findings: result.focusNeighborhood.findings,
      parentIntegrityFindings: result.focusIntegrityFindings
    } : null,
    sourceRead: result.sourceRead,
    processTopology: result.processTopology ? compactQualifiedProcessTopology(result.processTopology) : null,
    frontierReconciliation: {
      basis: result.frontierReconciliation.basis,
      scopeCandidateCount: result.frontierReconciliation.scopeCandidateCount,
      byWorkspace: result.frontierReconciliation.byWorkspace.map((ws) => ({ workspaceId: ws.workspaceId,
        leafCandidates: ws.leafCandidates, candidateKindCounts: ws.candidateKindCounts,
        latestCandidate: ws.latestCandidate?.focusArg || null })),
      observedTaskInventory: {
        total: result.frontierReconciliation.observedTaskInventory.total,
        withoutObservedLeafCandidates: result.frontierReconciliation.observedTaskInventory.withoutObservedLeafCandidates
      },
      evidenceShape: { evidenceLeafCandidates: result.frontierReconciliation.evidenceShape.evidenceLeafCandidates,
        evidenceOnlyObservedTaskContexts: result.frontierReconciliation.evidenceShape.evidenceOnlyObservedTaskContexts,
        observedTaskContextsWithMultipleEvidenceLeaves: result.frontierReconciliation.evidenceShape.observedTaskContextsWithMultipleEvidenceLeaves },
      recentWindow: { count: result.frontierReconciliation.recentWindow.count,
        representedWorkspaceCount: result.frontierReconciliation.recentWindow.representedWorkspaceCount,
        mostRepresentedWorkspace: result.frontierReconciliation.recentWindow.mostRepresentedWorkspace,
        concentrationSignal: result.frontierReconciliation.recentWindow.concentrationSignal },
      unresolved: result.frontierReconciliation.unresolved,
      interpretation: result.frontierReconciliation.interpretation
    },
    integrity: { parentIntegrityMismatches: mismatches.length, materialErrors: materialFindings.length,
      findings: result.integrityFindings.slice(0, 10), omitted: Math.max(0, result.integrityFindings.length - 10) },
    carrierComparison: result.carrierComparison,
    boundaries: { carrier: result.boundaries.carrier, source: result.boundaries.source,
      currentness: result.boundaries.currentness, leaves: result.boundaries.leaves,
      findings: result.boundaries.findings }
  };
}

// Reuse the loaded-lineage lexical search on the already verified carried
// Workspace snapshot, not outer transport records or unqualified local files.
// This is navigation, not a semantic search/authority decision. Exact reads
// remain separate and pagination is bound to the selected archive identities.
function projectCarriedArtifactSearch({ carrier, parsed, projection, inspection, workspaceCounts, scope, workspaceFilter, kindFilter, query, limit, cursor }) {
  const nodes = new Map(projection.nodes.map(node => [node.path, node]));
  const records = parsed.records.filter(record => {
    const path = String(record.path || '');
    const node = nodes.get(path);
    return node && (!workspaceFilter || path.startsWith(`${workspaceFilter}/`)) &&
      (scope === 'all' || path.includes('/.topics/')) && (!kindFilter || artifactKind(node.schemaId) === kindFilter);
  });
  const fingerprint = createHash('sha256').update(JSON.stringify({ version: 3, view: 'search', scope, workspaceFilter, kindFilter, query,
    snapshots: inspection.workspaces.map(w => [w.workspaceId,w.archiveSha256]).sort((a,b) => a[0].localeCompare(b[0])) })).digest('hex');
  const requestedCursor = String(cursor || '').trim();
  const state = requestedCursor ? decodeFrontierCursor(requestedCursor) : {offset: 0, fingerprint};
  if (!state || state.fingerprint !== fingerprint || !Number.isSafeInteger(state.offset) || state.offset < 0 || state.offset > records.length) return blocked('cursor-invalid-or-stale', 'Use the next cursor from the same carried artifact query.');
  const result = searchPortableLineage({records, query, filters: {searchFields: ['title','summary','path','body'], limit, offset: state.offset}});
  if (requestedCursor && state.offset >= result.page.total) return blocked('cursor-invalid-or-stale', 'Use the next cursor from the same carried artifact query.');
  const candidates = result.matches.map(match => {
    const node = nodes.get(match.path);
    const member = exactCarriedMember(inspection.workspaceByteProvider, match.path, workspaceFilter);
    if (!member || !node) return null;
    return {workspaceId: member.workspaceId, path: member.workspaceRelativePath, focusArg: match.path,
      schemaId: node.schemaId, title: String(match.title || '').slice(0,200), summary: String(match.summary || '').slice(0,280),
      artifactKind: artifactKind(node.schemaId), topology: node.topology.role, currentness: node.currentness.state,
      sha256: member.sha256, bytes: member.bytes, lexicalScore: match.score, ...(typeof match.phraseMatch === 'boolean' ? {phraseMatch: match.phraseMatch} : {}),
      ...(match.snippet ? {matchExcerpt:match.snippet, matchField:match.snippetField} : {})};
  });
  if (candidates.some(x => !x)) return blocked('search-member-binding-unqualified', 'One or more search results have no exact qualified carried member.');
  const mismatches = (projection.findings || []).filter(f => f.code === 'lineage.parent.integrityMismatch');
  const materialErrors = (projection.findings || []).filter(f => f.severity === 'error');
  const next = state.offset + candidates.length;
  return { schema: CARRIER_FRONTIER_DISCOVERY_SCHEMA_ID, status: mismatches.length || materialErrors.length ? 'ready-with-bounded-lineage-findings' : 'ready', view: 'search', scope, query,
    summary: {qualifiedWorkspaces: workspaceCounts.length, eligibleTypedRecords: records.length, matchingTypedRecords: result.page.total, shown: candidates.length,
      parentIntegrityMismatches: mismatches.length, materialErrors: materialErrors.length},
    feed: {view:'search', ordering:'shared-lineage-lexical-score-then-contiguous-phrase-then-exact-path', total:result.page.total, offset:state.offset, limit, returned:candidates.length,
      hasMore: next < result.page.total, nextCursor: next < result.page.total ? encodeFrontierCursor({offset:next,fingerprint}) : null,
      filter: {workspace:workspaceFilter || null,kind:kindFilter || null,query},
      interpretation:'Lexical navigation over loaded typed carried records; equal scores prefer a contiguous normalized query on one line. Neither score nor phrase match is semantic relevance or truth. Empty matches do not establish global absence.'},
    sourceBinding: { carrier: resolve(carrier), workspaces: inspection.workspaces.filter(w => !workspaceFilter || w.workspaceId === workspaceFilter).map(w => ({workspaceId:w.workspaceId, archiveSha256:w.archiveSha256})), boundary:'Exact qualified snapshot identities for this separate source. Use both the member and selected Workspace archive digest on subsequent focus reads.' },
    candidates, integrityFindings: [...mismatches, ...materialErrors.filter(f => !mismatches.includes(f))].slice(0,10),
    boundaries:{carrier:'Verified carried Workspace byte bindings only; not outer transport, ordinary members, external sources or currentness.',
      source:'Read-only shared search-lineage lexical matching over title, summary, path and semantic body; standalone numeric ranges search knowledge fields, not path metadata. Match excerpts are bounded navigation hints from a matching field, not evidence of applicability.',
      semantics:'No semantic interpretation, applicability, authority, acceptance, or inference of absence from unmatched words.',
      exactRead:'Use --view focus --focus <candidate.focusArg> --read-content for exact readable source and selected relation context, or materialize-carried-member for an explicit new local copy.'}};
}

// A separate bounded view of ordinary members. No semantic nodes, content
// matching, authority inference or broad extraction. The cursor binds the
// selected carried byte identities as well as the filters and ordering.
function projectOrdinaryMembers({ ordinaryMembers, workspaceCounts, scope, workspaceFilter, query, limit, cursor }) {
  const scoped = ordinaryMembers.filter((member) => (!workspaceFilter || member.workspaceId === workspaceFilter) && (scope === 'all' || member.path.startsWith('.topics/')));
  const candidates = scoped.filter((member) => !query || member.path.toLowerCase().includes(query))
    .sort((a,b) => a.workspaceId.localeCompare(b.workspaceId) || a.path.localeCompare(b.path));
  const fingerprint = createHash('sha256').update(JSON.stringify({ scope, view: 'members', workspaceFilter, query, candidates })).digest('hex');
  const requestedCursor = String(cursor || '').trim();
  const state = requestedCursor ? decodeFrontierCursor(requestedCursor) : {offset: 0, fingerprint};
  if (!state || state.fingerprint !== fingerprint || !Number.isSafeInteger(state.offset) || state.offset < 0 || (requestedCursor && state.offset >= candidates.length)) return blocked('cursor-invalid-or-stale', 'Use the next cursor from the same carried member query.');
  const offset = state.offset;
  const page = candidates.slice(offset, offset + limit);
  const next = offset + page.length;
  return {
    schema: CARRIER_FRONTIER_DISCOVERY_SCHEMA_ID, status: 'ready', view: 'members', scope,
    summary: { qualifiedWorkspaces: workspaceCounts.length, scopedOrdinaryMembers: scoped.length, matchingOrdinaryMembers: candidates.length, shown: page.length },
    feed: { view: 'members', ordering: 'workspace-and-path', total: candidates.length, offset, returned: page.length, hasMore: next < candidates.length, nextCursor: next < candidates.length ? encodeFrontierCursor({offset: next, fingerprint}) : null, filter: {workspace: workspaceFilter || null, pathSubstring: query || null}, interpretation: 'Path metadata only. Unfiltered coverage concerns carried ordinary members, not semantic artifacts or unavailable external files; an empty filtered match is not global absence.' },
    candidates: page,
    boundaries: { carrier: 'Verified carried Workspace byte bindings only; not a full external source inventory.', source: 'read-only, metadata only; no ordinary content read or Workspace extraction', semantics: 'Ordinary members are not lineage nodes, schema-qualified artifacts, accepted deliverables, currentness or authority.', exactRead: 'Use a separate --view focus --focus <workspace/path> --read-content for lossless bounded UTF-8 members.', localCopy: 'Use materialize-carried-member <carrier> --focus <exact workspace/path> --output <new local file> [--expected-sha256 <member SHA-256>] for a byte-exact local copy, including binary or oversized text. Explicit new destination only; never executed.' }
  };
}

// Require a literal Workspace/member coordinate, not a path alias, a
// basename, a normalization guess, a host file or an external reference.
// Lexical aid for selecting a relevant exact range, not a document outline
// guarantee or an assessment of which historical section is operative.
function projectBoundedMarkdownHeadings(content) {
  const first = [], last = [];
  let offset = 0, total = 0, fence = null;
  for (const match of content.matchAll(/[^\n]*\n|[^\n]+$/g)) {
    const line = match[0].replace(/\r?\n$/, '');
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
    } else if (!fence) {
      const heading = /^ {0,3}(#{1,6})[ \t]+(.+)$/.exec(line);
      if (heading) {
        const title = heading[2].trim();
        const entry = { level: heading[1].length, title: Array.from(title).slice(0,160).join(''), titleTruncated: Array.from(title).length > 160, startByte: offset };
        total++;
        if (first.length < 12) first.push(entry);
        else { last.push(entry); if (last.length > 12) last.shift(); }
      }
    }
    offset += Buffer.byteLength(match[0], 'utf8');
  }
  return total ? { kind: 'bounded-lexical-atx-headings', total, omitted: total - first.length - last.length, headings: [...first,...last], boundary: 'First and last lexical Markdown headings only; select a relevant byte offset. Not complete outline, section coverage, currentness or semantic authority.' } : null;
}

function exactCarriedMember(provider, focus, workspaceFilter) {
  const separator = focus.indexOf('/');
  if (separator <= 0) return null;
  const workspaceId = focus.slice(0, separator);
  const innerPath = focus.slice(separator + 1);
  if (workspaceFilter && workspaceFilter !== workspaceId) return null;
  const member = resolveHandoffWorkspaceEntry(provider, workspaceId, innerPath);
  return member.state === 'qualified' && member.workspaceId === workspaceId &&
    member.workspaceRelativePath === innerPath ? member : null;
}

// An exact Role/Handoff focus can distinguish a canonical Current Schema
// locator from a pinned, different locator before a recipient tries to
// author a child. This is reference navigation only, NOT historical proof.
export function projectFocusedSchemaContinuity(markdown, focusArg) {
  const self = canonicalC14nV2SelfState(String(markdown || ''));
  if (self.state !== 'verified') return {
    status: 'source-self-unqualified', focusArg, sourceSelfIntegrity: self.state,
    boundary: 'Do not infer schema equivalence or authoring authority from an unverified source.'
  };
  let declared;
  try { declared = parseArtifactMarkdown(markdown).envelope.current.schema; }
  catch { return {status:'source-schema-unparseable', focusArg, sourceSelfIntegrity:'verified'}; }
  const schemaId = String(declared?.id || '');
  const target = String(declared?.target || '');
  const registered = String(schemaRegistry.byId?.get(schemaId)?.binding?.permalink || '');
  const pinned = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/blob\/[0-9a-f]{40}\/\.topics\/\.schemas\/[\w./-]+\.schema\.md$/i.test(target);
  const status = !registered ? 'registered-schema-unavailable'
    : target && target === registered ? 'exact-registered-target-observed'
    : pinned ? 'different-pinned-target-requires-source-proof' : 'unqualified-schema-target';
  return {
    status, focusArg, schemaId, declaredTarget: target || null, registeredTarget: registered || null,
    sourceSelfIntegrity:'verified', historicalByteEquivalence:'not-proven',
    next: status === 'different-pinned-target-requires-source-proof'
      ? 'Read the exact Parent and use the existing inspect-historical-schema-source operation with an independently verified immutable repository-read receipt before child authoring.'
      : status === 'exact-registered-target-observed'
      ? 'No schema-revision mismatch observed for this exact focused Current Schema locator. Continue normal exact Parent, Role/Holder, and Handoff audits; locator match is not sufficient authority.'
      : 'Qualify the exact schema source and local schema registry before any authoring decision.',
    boundary: 'A target string comparison is not schema byte equivalence, Role Holder authority, Handoff acceptance, publication, currentness or permission to mutate. draft/local remains usable for ordinary source work.'
  };
}

// Only a selected, exact, sealed owning-context source is examined. This
// makes process references discoverable without reverse-scanning the carrier,
// inventing a selection field, or promoting a hyperlink to invocation.
export function projectExplicitContextReferences({contextPath,processPath,sourceBytesByPath,recordsByPath}) {
  const path=String(contextPath || '').trim();
  if (!path || !recordsByPath.has(path) || !sourceBytesByPath.has(path)) return {status:'blocked',reason:'context-source-not-qualified',detail:'An exact carried and schema-typed context source is required.'};
  const content=String(sourceBytesByPath.get(path));
  if (canonicalC14nV2SelfState(content).state !== 'verified') return {status:'blocked',reason:'context-source-integrity-unqualified',detail:'Selected context source must have verified exact C14N self integrity.'};
  const schemaId=String(recordsByPath.get(path)?.schemaId || '');
  if (!['tiinex.entry.v1','tiinex.entry.session.v1','tiinex.task.v1','tiinex.handoff.v1','tiinex.relation.v1','tiinex.decision.v1','tiinex.process.v1'].includes(schemaId))
    return {status:'blocked',reason:'context-source-kind-not-authoritative',detail:'Use an exact Entry, Task, Handoff, Relation, Decision or Process artifact; carrier presence alone is not an owning context.'};
  const refs=[];
  for (const match of content.matchAll(/\[([^\]\n]{1,200})\]\(([^)\s]{1,1024})\)/g)) {
    const target=match[2].split('#')[0];
    if (!target || /^(https?:|mailto:|#)/i.test(target)) continue;
    let resolved='';
    if (/^[a-z0-9][a-z0-9-]*::\.topics\//i.test(target)) resolved=target.replace('::','/');
    else if (!target.includes('::') && !target.startsWith('/')) resolved=posix.normalize(posix.join(posix.dirname(path),target));
    if (resolved===processPath) refs.push({label:match[1],declaredTarget:match[2],resolvedTarget:resolved});
    if (refs.length>32) return {status:'blocked',reason:'context-reference-over-limit',detail:'More than 32 exact references to the selected Process; inspect source directly.'};
  }
  return {status:refs.length?'exact-process-reference-observed':'no-exact-process-reference-observed',
    contextSource:path,sourceSchemaId:schemaId,sourceSha256:createHash('sha256').update(content).digest('hex'),
    sourceSelfIntegrity:'verified',processRoot:processPath,exactReferences:refs,
    invocation:'not-qualified-from-link',transitionSelection:'not-qualified',executionAuthority:'not-granted',
    interpretation:refs.length?'Exact links exist in the caller-selected sealed context; read their local section and governing authority to determine whether any constitutes an actual selection.':'The selected sealed context did not declare an exact link to this Process; this does not prove globally absent applicability.',
    boundary:'This is exact reference navigation only. No keywords, link labels, named Required Context, proximity, Parent, Role or inventory automatically create Process applicability, transition ordering, or authorization.'};
}

// Bounded, verbatim single-line excerpts from an EXACT focused Entry only.
// Do not infer applicability, ignore omitted qualifiers, or manufacture steps.
export function projectSourceBoundEntryMethodLens(content, focusArg) {
  const source = String(content || '');
  const self = canonicalC14nV2SelfState(source);
  if (self.state !== 'verified') return {status:'unqualified-source-integrity', focusArg,
    sourceSelfIntegrity:self.state, boundary:'Do not use excerpts from unverified Entry source.'};
  const heading = /^## (.+)$/gm;
  const sections = new Map();
  const headings = [...source.matchAll(heading)];
  for (let i = 0; i < headings.length; i++) {
    const begin = headings[i].index + headings[i][0].length;
    const end = headings[i+1]?.index ?? source.length;
    sections.set(headings[i][1],source.slice(begin,end));
  }
  function field(section, label, maxChars) {
    const text = sections.get(section) || '';
    const line = text.split('\n').find((v) => v.startsWith(`- ${label}: `));
    if (!line) return null;
    const full = line.slice(label.length+4).trim();
    if (full.length <= maxChars) return {sourceSection:section,sourceField:label,verbatim:full,omittedCharacters:0};
    const fragment = full.slice(0,maxChars);
    const boundary = fragment.lastIndexOf(' ');
    const value = boundary > maxChars*0.7 ? fragment.slice(0,boundary) : fragment;
    return {sourceSection:section,sourceField:label,verbatim:value,omittedCharacters:full.length-value.length};
  }
  const excerpts=[field('Purpose And Scope','Purpose',280),
    field('Preparation','Uncertainty Policy',460),
    field('Entry Method','Method',640)].filter(Boolean);
  return {status:excerpts.length?'verified-source-excerpts':'no-method-excerpts-observed',focusArg,
    sourceSha256:createHash('sha256').update(source).digest('hex'),sourceSelfIntegrity:'verified',
    excerpts,boundary:'Read the entire selected Entry before acting. These are verbatim excerpts for orientation; omitted qualifiers remain controlling. Reading or displaying this lens does not select, activate or complete the method, grant role/task authority, or establish currentness.'};
}

function exactDeclaredProcessIdentifier(content = '') {
  // Parse only an already-existing Process Identity declaration in exact carried
  // source text. File names, Parent trees, recency and titles are not identity.
  const section = String(content).match(/^## Process Identity\s*$([\s\S]*?)(?=^## |$(?![\s\S]))/m);
  if (!section) return '';
  const matches = [...section[1].matchAll(/^- Canonical Identifier: (\S+)\s*$/gm)];
  return matches.length === 1 ? matches[0][1] : '';
}

function blocked(reason, detail = '', findings = []) {
  return { schema: CARRIER_FRONTIER_DISCOVERY_SCHEMA_ID, status: 'blocked', reason, detail, findings, boundaries: { remoteMutation: false, inferenceAuthority: false } };
}

// Direct comparison of two *independently qualified* carried Workspace snapshots.
// Never promote ZIP metadata/trace chronology to modification or currentness authority.
function compareQualifiedWorkspaceSnapshots(current, reference) {
  const currentMap = new Map((current.workspaces || []).map((ws) => [String(ws.workspaceId || ''), ws]));
  const referenceMap = new Map((reference.workspaces || []).map((ws) => [String(ws.workspaceId || ''), ws]));
  const ids = [...new Set([...currentMap.keys(), ...referenceMap.keys()])].filter(Boolean).sort();
  const workspaces = ids.map((id) => {
    const now = currentMap.get(id), before = referenceMap.get(id);
    const state = !before ? 'present-only-in-current' : !now ? 'present-only-in-reference' : now.archiveSha256 === before.archiveSha256 ? 'byte-identical' : 'changed-snapshot';
    const files = now && before && state === 'changed-snapshot'
      ? diffQualifiedWorkspaceEntries(current.workspaceByteProvider, reference.workspaceByteProvider, id)
      : null;
    return { workspaceId: id, state, files };
  });
  return {
    status: 'qualified-snapshot-comparison',
    currentWorkspaceCount: currentMap.size,
    referenceWorkspaceCount: referenceMap.size,
    workspaces,
    summary: {
      currentOnly: workspaces.filter((w) => w.state === 'present-only-in-current').length,
      referenceOnly: workspaces.filter((w) => w.state === 'present-only-in-reference').length,
      changed: workspaces.filter((w) => w.state === 'changed-snapshot').length,
      byteIdentical: workspaces.filter((w) => w.state === 'byte-identical').length
    },
    boundary: 'Pairwise qualified-carrier comparison, no inferred canonical universe, no deletion/rollback or last-modified authority.'
  };
}
function diffQualifiedWorkspaceEntries(currentProvider, referenceProvider, workspaceId) {
  const entryMap = (provider) => new Map(listHandoffWorkspaceEntries(provider, workspaceId)
    .map((entry) => [String(entry.path || entry.innerPath || ''), createHash('sha256').update(entry.data).digest('hex')]));
  const now = entryMap(currentProvider), before = entryMap(referenceProvider);
  const changed = [...new Set([...now.keys(), ...before.keys()])].sort().filter((path) => now.get(path) !== before.get(path));
  const changedSource = changed.filter((path) => !path.startsWith('.topics/'));
  return {
    changedCount: changed.length,
    changedSourceCount: changedSource.length,
    paths: changed.slice(0, 30).map((path) => ({ path, kind: !before.has(path) ? 'added' : !now.has(path) ? 'absent-from-current-snapshot' : 'byte-changed', surface: path.startsWith('.topics/') ? 'qualified-artifact-or-workspace' : 'source-material' })),
    omittedPaths: Math.max(0, changed.length - 30),
    boundary: 'Byte deltas between two qualified snapshots only; source modification time and semantic currentness are not derivable.'
  };
}

function parentNavigation(node, nodesById, mismatchNodePaths) {
  const ancestorTrail = [];
  const seen = new Set([node.id]);
  const observedMismatchNodes = new Set(mismatchNodePaths.has(node.path) ? [node.path] : []);
  let cursor = node;
  let state = 'no-parent-observed';
  for (let depth = 0; depth < 3; depth++) {
    const parentIds = cursor.topology.parents || [];
    if (parentIds.length === 0) { state = ancestorTrail.length ? 'end-of-observed-chain' : 'no-parent-observed'; break; }
    if (parentIds.length !== 1) { state = 'multiple-parents-observed'; break; }
    const parent = nodesById.get(parentIds[0]);
    if (!parent) { state = 'parent-not-in-projection'; break; }
    if (seen.has(parent.id)) { state = 'cycle-detected'; break; }
    seen.add(parent.id);
    if (mismatchNodePaths.has(parent.path)) observedMismatchNodes.add(parent.path);
    ancestorTrail.push({ focusArg: parent.path, title: parent.title, artifactKind: artifactKind(parent.schemaId) });
    cursor = parent;
    state = 'bounded-chain';
  }
  if (state === 'bounded-chain' && !(cursor.topology.parents || []).length) state = 'end-of-observed-chain';
  return { ancestorTrail, state, basis: 'operative-parent-topology-only',
    observedParentIntegrityMismatchNodes: [...observedMismatchNodes],
    boundary: 'Breadcrumbs are navigation hints, not integrity attestation, current work, controlling authority, or an obligation to traverse.' };
}

function artifactKind(schemaId = '') {
  const parts = String(schemaId).split('.');
  const value = parts[1] === 'party' && parts[2] === 'role' ? 'role' : (parts[1] || 'unknown');
  if (String(schemaId) === 'tiinex.transition.definition.v1') return 'transition-definition';
  return value === 'evidence' ? 'evidence' : value === 'task' ? 'task' :
    value === 'project' ? 'project' : value === 'reduction' ? 'reduction' :
    value === 'return' ? 'return' : value === 'decision' ? 'decision' :
    value === 'entry' ? 'entry' : value === 'handoff' ? 'handoff' :
    value === 'process' ? 'process' : value === 'role' ? 'role' : value === 'policy' ? 'policy' : value === 'scaffold' ? 'scaffold' : 'other';
}
// A first-read census from the COMPLETE qualified carrier snapshot, independent
// of the leaf feed, page, selected Workspace and its visible record kinds. It
// surfaces embedded/standalone definitions without pretending they are invoked.
function projectCarriedProcessAndTransitionAvailability(nodes, sourceBytesByPath, scope) {
  const inScope = nodes.filter((node) => scope === 'all' || node.path.includes('/.topics/'));
  const processes = inScope.filter((node) => node.schemaId === 'tiinex.process.v1')
    .sort((a,b) => a.path.localeCompare(b.path));
  const definitions = inScope.filter((node) => node.schemaId === 'tiinex.transition.definition.v1');
  const processWorkspaces = [...new Set(processes.map((node) => node.path.split('/')[0]))].sort();
  const definitionWorkspaces = [...new Set(definitions.map((node) => node.path.split('/')[0]))].sort();
  const limit = 16;
  return {
    coverage: 'complete-qualified-carried-snapshot-within-requested-scope; independent-of-frontier-page-and-filters',
    processRoots: processes.length,
    processWorkspaces,
    transitionDefinitions: definitions.length,
    transitionDefinitionWorkspaces: definitionWorkspaces,
    processSources: processes.slice(0, limit).map((node) => ({
      workspaceId: node.path.split('/')[0], title: node.title, focusArg: node.path,
      canonicalIdentifier: exactDeclaredProcessIdentifier(sourceBytesByPath.get(node.path) || '') || null
    })),
    omittedProcessSources: Math.max(0, processes.length - limit),
    navigation: {
      processInventory: '--view inventory --kind process --brief',
      transitionDefinitionInventory: '--view inventory --kind transition-definition --brief',
      processGraph: '--focus <exact-process-focusArg> --process-topology --brief',
      exactSource: '--view focus --focus <exact-qualified-focusArg> --read-content'
    },
    boundary: 'Schema-typed presence from exact carried bytes only. Definitions may be outside Process ancestry, including embedded schema directories. No applicability, currentness, invocation, Parent execution order or action authority follows from discovery.'
  };
}
function candidateKindCounts(candidates) {
  const counts = {};
  for (const candidate of candidates) counts[candidate.artifactKind] = (counts[candidate.artifactKind] || 0) + 1;
  return counts;
}
function workspaceDistribution(candidates) {
  const counts = {};
  for (const candidate of candidates) counts[candidate.workspaceId] = (counts[candidate.workspaceId] || 0) + 1;
  return counts;
}
// Read-only, filter-independent landscape of observed leaf candidates. The same
// qualified carrier and scope produce the same baseline for every Entry or Role.
// A grouping by Parent Task is navigational evidence, never an active-work vote.
function reconcileObservedFrontiers(scopeCandidates, workspaceCounts, allNodes, recordsByPath, scope) {
  const recentWindow = scopeCandidates.slice(0, 15);
  const recentDistribution = workspaceDistribution(recentWindow);
  const mostRepresented = Object.entries(recentDistribution).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] || null;
  const byKind = [...CANDIDATE_KINDS].map((kind) => {
    const members = scopeCandidates.filter((candidate) => candidate.artifactKind === kind);
    return { artifactKind: kind, leafCandidates: members.length,
      workspacesRepresented: new Set(members.map((candidate) => candidate.workspaceId)).size,
      latestCandidate: compactFrontierCandidate(members[0]) };
  }).filter((entry) => entry.leafCandidates > 0);
  const byWorkspace = workspaceCounts.map((workspace) => {
    const members = scopeCandidates.filter((candidate) => candidate.workspaceId === workspace.id);
    return { workspaceId: workspace.id, leafCandidates: members.length,
      candidateKindCounts: candidateKindCounts(members),
      latestCandidate: compactFrontierCandidate(members[0]),
      representedInRecentWindow: recentDistribution[workspace.id] || 0 };
  });
  const observedTaskContexts = new Map();
  let candidatesWithoutObservedTaskAncestor = 0;
  for (const candidate of scopeCandidates) {
    const task = candidate.artifactKind === 'task'
      ? { focusArg: candidate.focusArg, title: candidate.title, artifactKind: 'task' }
      : (candidate.navigation?.ancestorTrail || []).find((ancestor) => ancestor.artifactKind === 'task');
    if (!task) { candidatesWithoutObservedTaskAncestor++; continue; }
    const key = task.focusArg;
    if (!observedTaskContexts.has(key)) {
      observedTaskContexts.set(key, { task: { focusArg: key, title: task.title },
        leafCandidates: 0, workspaceIds: new Set(), kindCounts: {},
        newestCandidate: compactFrontierCandidate(candidate),
        observedIntegrityMismatchCount: 0 });
    }
    const context = observedTaskContexts.get(key);
    context.leafCandidates++;
    context.workspaceIds.add(candidate.workspaceId);
    context.kindCounts[candidate.artifactKind] = (context.kindCounts[candidate.artifactKind] || 0) + 1;
    if ((candidate.navigation?.observedParentIntegrityMismatchNodes || []).length) context.observedIntegrityMismatchCount++;
  }
  const taskContexts = [...observedTaskContexts.values()].map((context) => ({
    task: context.task, leafCandidates: context.leafCandidates,
    workspaceIds: [...context.workspaceIds].sort(), candidateKindCounts: context.kindCounts,
    newestCandidate: context.newestCandidate,
    evidenceLeafCandidates: context.kindCounts.evidence || 0,
    nonEvidenceLeafCandidates: context.leafCandidates - (context.kindCounts.evidence || 0),
    candidatePathsWithObservedIntegrityMismatch: context.observedIntegrityMismatchCount
  })).sort((a, b) => a.task.focusArg.localeCompare(b.task.focusArg));
  // Keep qualified Task records in view even when they are not leaves. Their
  // presence is neither evidence that they are active nor proof of ownership.
  const taskByPath = new Map(taskContexts.map((context) => [context.task.focusArg, context]));
  const taskInventory = allNodes.filter((node) => artifactKind(node.schemaId) === 'task'
    && (scope === 'all' || node.path.includes('/.topics/')))
    .map((node) => {
      const related = taskByPath.get(node.path);
      return {
        task: { focusArg: node.path, title: node.title },
        createdAt: String(recordsByPath.get(node.path)?.currentCreatedAt || ''),
        topologicalLeaf: Boolean(node.topology.leaf),
        observedLeafCandidates: related?.leafCandidates || 0,
        evidenceLeafCandidates: related?.evidenceLeafCandidates || 0,
        nonEvidenceLeafCandidates: related?.nonEvidenceLeafCandidates || 0,
        latestObservedLeaf: related?.newestCandidate || null
      };
    }).sort((a, b) => a.task.focusArg.localeCompare(b.task.focusArg));
  const recentEvidence = recentWindow.filter((candidate) => candidate.artifactKind === 'evidence');
  const recentObservedTaskCounts = new Map();
  let recentWithoutObservedTask = 0;
  for (const candidate of recentWindow) {
    const task = candidate.artifactKind === 'task'
      ? { focusArg: candidate.focusArg, title: candidate.title }
      : (candidate.navigation?.ancestorTrail || []).find((ancestor) => ancestor.artifactKind === 'task');
    if (!task) { recentWithoutObservedTask++; continue; }
    if (!recentObservedTaskCounts.has(task.focusArg)) recentObservedTaskCounts.set(task.focusArg, { task: { focusArg: task.focusArg, title: task.title }, leafCandidates: 0, evidenceLeafCandidates: 0 });
    const entry = recentObservedTaskCounts.get(task.focusArg);
    entry.leafCandidates++;
    if (candidate.artifactKind === 'evidence') entry.evidenceLeafCandidates++;
  }
  const recentTaskContexts = [...recentObservedTaskCounts.values()].sort((a, b) => a.task.focusArg.localeCompare(b.task.focusArg));
  const evidenceOnlyTaskContexts = taskContexts.filter((task) => task.evidenceLeafCandidates > 0 && task.nonEvidenceLeafCandidates === 0);
  return {
    basis: 'same-qualified-carrier-unfiltered-scope-independent-of-entry-role-workspace-kind-filter-and-page',
    scopeCandidateCount: scopeCandidates.length,
    byWorkspace, byKind,
    recentWindow: {
      count: recentWindow.length, createdAtBasis: 'declared-current-created-at',
      representedWorkspaceCount: Object.keys(recentDistribution).length,
      workspaceDistribution: recentDistribution,
      mostRepresentedWorkspace: mostRepresented ? {workspaceId:mostRepresented[0],count:mostRepresented[1]} : null,
      concentrationSignal: recentWindow.length && mostRepresented && mostRepresented[1] * 4 >= recentWindow.length * 3
        ? 'recent-window-dominated-by-one-workspace-not-a-priority-indicator'
        : 'no-single-workspace-at-or-above-three-quarters-of-recent-window',
      evidenceLeafCandidates: recentEvidence.length,
      nonEvidenceLeafCandidates: recentWindow.length - recentEvidence.length,
      observedTaskContexts: recentTaskContexts,
      withoutObservedTaskAncestor: recentWithoutObservedTask,
      interpretation: 'Multiple recent Evidence leaves linked to one observed Task describe repeated artifacts, not independent active work fronts or new conclusions.'
    },
    observedTaskInventory: {
      total: taskInventory.length, shown: taskInventory.slice(0, 40), omitted: Math.max(0, taskInventory.length - 40),
      withoutObservedLeafCandidates: taskInventory.filter((task) => task.observedLeafCandidates === 0).length,
      ordering: 'task-coordinate-lexicographic-for-neutral-navigation',
      interpretation: 'Schema-classified Task records observed in qualified Workspace snapshots, including non-leaf Tasks not represented in the chronological leaf feed; individual Parent integrity may still be unresolved. Task presence, lack of observed descendant leaves, and leaf counts do not establish activity, lifecycle, authority, or importance.'
    },
    evidenceShape: {
      evidenceLeafCandidates: scopeCandidates.filter((candidate) => candidate.artifactKind === 'evidence').length,
      evidenceOnlyObservedTaskContexts: evidenceOnlyTaskContexts.length,
      observedTaskContextsWithMultipleEvidenceLeaves: taskContexts.filter((task) => task.evidenceLeafCandidates > 1).length,
      interpretation: 'Kind-based evidence density, not verification quality or distinct discovery/implementation progress; inspect actual contents and qualified controlling context before inferring novelty.'
    },
    observedTaskContexts: {
      total: taskContexts.length, shown: taskContexts.slice(0, 12), omitted: Math.max(0, taskContexts.length - 12),
      candidatesWithoutObservedTaskAncestor,
      ordering: 'task-coordinate-lexicographic-for-neutral-navigation-not-work-priority'
    },
    unresolved: ['semantic-currentness-not-inferred', 'control-and-applicability-not-inferred',
      'last-modified-unknown-without-qualified-snapshot-comparison',
      'topological-leaves-do-not-enumerate-all-tasks-or-live-work',
      'evidence-leaf-counts-do-not-establish-distinct-progress-or-verification'],
    interpretation: 'Compare observed Task records against Task-linked leaves and Evidence density before treating repeated validation artifacts as independent work fronts. Follow relationships when useful; counts and recency indicate neither authority nor activity. No selected winner or mutation direction.'
  };
}
function compactFrontierCandidate(candidate) {
  if (!candidate) return null;
  return { workspaceId: candidate.workspaceId, focusArg: candidate.focusArg,
    title: candidate.title, artifactKind: candidate.artifactKind, createdAt: candidate.createdAt,
    currentness: candidate.currentness };
}
function encodeFrontierCursor(value) {
  const {view, ...rest} = value;
  return Buffer.from(JSON.stringify({v:2, ...rest, ...(view && view !== 'frontier' ? {view} : {})}), 'utf8').toString('base64url');
}
function decodeFrontierCursor(token) {
  if (!/^[A-Za-z0-9_-]{1,1024}$/.test(token)) return null;
  try {
    const result = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    return result?.v === 2 && encodeFrontierCursor({ offset: result.offset, scope: result.scope, view: result.view, workspaceFilter: result.workspaceFilter, kindFilter: result.kindFilter, fingerprint: result.fingerprint }) === token ? result : null;
  } catch { return null; }
}

// The concise view is a navigational, source-qualified graph, not a second
// representation with independent semantics. Every node remains addressable by
// exact qualified source, while verbose role/condition prose remains in the
// default full projection or the existing exact source reader.
function compactQualifiedProcessTopology(topology) {
  const role = (item) => ({name:item.name,
    minimum:item.fields?.['Minimum Count'] || '', maximum:item.fields?.['Maximum Count'] || '',
    acquisitionPolicy:item.fields?.['Acquisition Policy'] || '',
    targetKind:item.fields?.['Target Kind'] || '', schemaConstraint:item.fields?.['Schema Constraint'] || ''});
  const relationEffect = (item) => ({name:item.name,
    effect:item.fields?.Effect || '', predicateIdentifier:item.fields?.['Predicate Identifier'] || '',
    subjectBinding:item.fields?.['Subject Binding'] || '', objectBinding:item.fields?.['Object Binding'] || '',
    condition:item.fields?.Condition || '', directionality:item.fields?.Directionality || ''});
  return {...topology, transitions: topology.transitions.map((item) => ({
    path:item.path,name:item.name,schemaId:item.schemaId,parentPaths:item.parentPaths,
    parentIntegrity:item.parentIntegrity,sourceSha256:item.sourceSha256,selfIntegrity:item.selfIntegrity,
    readQualification:item.readQualification,canonicalIdentifier:item.canonicalIdentifier,
    transitionFamily:item.transitionFamily,inputRoles:item.inputRoles.map(role),
    outputRoles:item.outputRoles.map(role),
    declaredRelationEffects:item.declaredRelationEffects.map(relationEffect)
  })), projectionDetail:'compact-qualified-navigation; use --focus without --brief or --read-content for full typed source meaning' };
}

// Advisory comparison of exact typed role declarations already qualified by the
// existing transition catalog. A name/type-compatible pair is NOT an edge in
// the Process graph, an applicable Process, available data, or executable order.
// The candidates help recipients decide which exact sources are worth reading.
export function projectQualifiedProcessPortHints(transitions = []) {
  const qualified = transitions.filter((t) => t.readQualification === 'canonical-transition-read-qualified');
  const normalized = (value) => String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const shape = (role) => ({name:String(role?.name || '').trim(),
    targetKind:String(role?.fields?.['Target Kind'] || role?.targetKind || '').trim(),
    schemaConstraint:String(role?.fields?.['Schema Constraint'] || role?.schemaConstraint || '').trim(),
    acquisitionPolicy:String(role?.fields?.['Acquisition Policy'] || role?.acquisitionPolicy || '').trim()});
  const consumers = qualified.flatMap((transition) => (transition.inputRoles || []).map((role) => ({
    transitionPath:transition.path, role:shape(role)
  }))).filter((x) => normalized(x.role.name));
  const producers = qualified.flatMap((transition) => (transition.outputRoles || []).map((role) => ({
    transitionPath:transition.path, role:shape(role)
  }))).filter((x) => normalized(x.role.name));
  // Bound the all-pairs read-only projection even for hostile but valid source material.
  if (consumers.length + producers.length > 1024) return {
    status:'port-declarations-over-limit',
    summary:{qualifiedTransitions:qualified.length,matchingPortPairs:0,ambiguousPortPairs:0,inputPortsWithoutInProcessMatch:0},
    possibleMatches:[],unmatchedInputPorts:[],omitted:{possibleMatches:0,unmatchedInputPorts:0},
    boundary:'More than 1024 declared ports; no pairing attempted, no compatibility or executable edge asserted. Read bounded exact sources.'
  };
  const hints = [];
  const unmatched = [];
  for (const consumer of consumers) {
    const matches = producers.filter((producer) => {
      if (producer.transitionPath === consumer.transitionPath || normalized(producer.role.name) !== normalized(consumer.role.name)) return false;
      if (consumer.role.targetKind && producer.role.targetKind && consumer.role.targetKind !== producer.role.targetKind) return false;
      if (consumer.role.schemaConstraint && producer.role.schemaConstraint && consumer.role.schemaConstraint !== producer.role.schemaConstraint) return false;
      return true;
    });
    if (!matches.length) unmatched.push({transitionPath:consumer.transitionPath,
      inputRole:consumer.role.name,acquisitionPolicy:consumer.role.acquisitionPolicy,
      interpretation:'no-exact-name-compatible-producer-within-selected-process; input-may-be-external'});
    else for (const producer of matches) hints.push({
      producer:producer.transitionPath, consumer:consumer.transitionPath,
      outputRole:producer.role.name,inputRole:consumer.role.name,
      declaredTargetKind:consumer.role.targetKind || producer.role.targetKind || null,
      declaredSchemaConstraint:consumer.role.schemaConstraint || producer.role.schemaConstraint || null,
      consumerCandidates:matches.length,
      status:matches.length > 1 ? 'ambiguous-lexical-contract-match' : 'possible-lexical-contract-match',
      boundary:'No Relation edge or execution order projected; qualified source declarations only.'
    });
  }
  hints.sort((a,b)=>a.consumer.localeCompare(b.consumer)||a.producer.localeCompare(b.producer)||a.inputRole.localeCompare(b.inputRole));
  unmatched.sort((a,b)=>a.transitionPath.localeCompare(b.transitionPath)||a.inputRole.localeCompare(b.inputRole));
  const limit = 128;
  return {
    status:'advisory-exact-role-comparison-only',
    summary:{qualifiedTransitions:qualified.length,matchingPortPairs:hints.length,
      ambiguousPortPairs:hints.filter((h)=>h.consumerCandidates>1).length,
      inputPortsWithoutInProcessMatch:unmatched.length},
    possibleMatches:hints.slice(0,limit), unmatchedInputPorts:unmatched.slice(0,limit),
    omitted:{possibleMatches:Math.max(0,hints.length-limit),unmatchedInputPorts:Math.max(0,unmatched.length-limit)},
    boundary:'Only exact input/output role labels with non-conflicting declared targetKind and schemaConstraint are compared. No synonyms or Parent order, no runtime value qualification, no Process applicability, no relation/effect, no step selection, no authority. Read exact sources and require independently qualified semantics before acting.'
  };
}


// A source-qualified decision surface over the *same* Process graph, not a
// second planning contract or a Process selector. It records evidence and
// missing proof separately, so an agent can decide which exact source to read
// next without mistaking Parent ancestry for runnable ordering.
function projectProcessQualificationMap({processRoot, sourceProcessIdentifier, identityCollision,
  transitions, parentEdges, explicitRelationEdges, duplicateTransitionIdentities, typedCatalog, foreignChildren}) {
  const unresolvedTransitions = transitions.filter((step) => step.readQualification !== 'canonical-transition-read-qualified');
  const mismatches = parentEdges.filter((edge) => edge.integrity === 'historical-mismatch-observed');
  const duplicatePaths = duplicateTransitionIdentities.flatMap((x) => x.sources);
  const prioritizedSources = [
    ...(identityCollision?.sources || []),
    ...unresolvedTransitions.map((step) => step.path),
    ...mismatches.map((edge) => edge.to),
    ...duplicatePaths,
    ...foreignChildren.map((child) => child.path)
  ];
  const distinctSources = [...new Set(prioritizedSources)].sort();
  const MAX_LIST = 32;
  const qualifiedCount = transitions.length - unresolvedTransitions.length;
  // A Process source can be safe to inspect without being selected or runnable.
  // Keep epistemic prerequisites distinct and never use Parent continuity or
  // lexical port compatibility as a substitute for governing invocation.
  const identityReady = Boolean(sourceProcessIdentifier) && !identityCollision;
  const definitionBytesQualified = Boolean(transitions.length) && qualifiedCount === transitions.length;
  const transitionIdentityUnambiguous = duplicateTransitionIdentities.length === 0;
  const parentIntegrityReady = mismatches.length === 0;
  const conditionalEffectDeclarations = transitions.reduce((count, step) =>
    count + (Array.isArray(step.declaredRelationEffects) ? step.declaredRelationEffects.length : 0), 0);
  const topologyObservation = explicitRelationEdges.length
    ? 'explicit-relation-declarations-observed-not-executable-order'
    : conditionalEffectDeclarations ? 'conditional-relation-effects-declared-without-qualified-execution-topology'
    : 'no-explicit-relation-topology';
  const unresolvedPrerequisites = [
    ...(!identityReady ? ['exact-process-identity'] : []),
    ...(!definitionBytesQualified ? ['typed-transition-definition-read-qualification'] : []),
    ...(!transitionIdentityUnambiguous ? ['duplicate-transition-identity-reconciliation'] : []),
    ...(!parentIntegrityReady ? ['parent-continuity-integrity'] : []),
    'qualified-owning-invocation',
    'contextual-transition-input-binding',
    'conditional-relation-and-order-qualification',
    'bounded-action-authorization',
    'execution-and-outcome-evidence'
  ];
  return {
    status:'read-only-qualification-observations',
    identity:{state:!sourceProcessIdentifier?'identifier-undeclared':identityCollision?'identifier-collides-in-qualified-carrier':'no-duplicate-identifier-observed-in-qualified-carrier',
      canonicalIdentifier:sourceProcessIdentifier,
      exactSelectedSource:processRoot.path,
      competingSources:(identityCollision?.sources || []).filter((path)=>path!==processRoot.path),
      boundary:'Full exact Process source path disambiguates carriage only, not invocation or globally authoritative Process identity.'},
    transitionDefinitions:{state:unresolvedTransitions.length?'partially-read-qualified':'all-observed-definitions-read-qualified',
      observed:transitions.length,readQualified:qualifiedCount,unqualified:unresolvedTransitions.length,
      interpretation:'Read qualification of typed definitions is distinct from applicability, data availability and executable transition topology.'},
    parentContinuity:{state:mismatches.length?'historical-integrity-findings-present':'no-parent-integrity-mismatch-observed',
      edges:parentEdges.length,mismatches:mismatches.length,
      interpretation:'Parent edges are continuity, never inferred execution order or mandatory next steps.'},
    relationTopology:{state:explicitRelationEdges.length?'explicit-relation-declarations-observed':'no-explicit-relation-edges-observed',
      declaredEdges:explicitRelationEdges.length,
      executableOrdering:'unqualified',
      interpretation:'Even explicit Relation declarations do not independently establish a selected branch, execution, authorization or ordering.'},
    duplicateTransitionRepresentations:duplicateTransitionIdentities.length,
    excludedNonTransitionChildren:foreignChildren.length,
    decisionPreflight:{
      status:'advisory-only-not-an-execution-or-selection-gate',
      inspection:{identity:identityReady?'exact-identifier-unambiguous':'unresolved',
        transitionDefinitions:definitionBytesQualified?'typed-sources-read-qualified':'unresolved',
        transitionIdentities:transitionIdentityUnambiguous?'no-duplicate-canonical-transition-ids':'duplicate-canonical-transition-identities-observed',
        parentContinuity:parentIntegrityReady?'no-mismatch-observed':'integrity-findings-present'},
      invocation:{state:'not-qualified-from-inventory-or-process-source',source:null},
      transitionSelection:{state:'not-qualified-without-contextual-inputs',source:null},
      executableTopology:{state:topologyObservation,qualification:'not-evaluated-for-execution',
        explicitRelationEdges:explicitRelationEdges.length,conditionalEffectDeclarations},
      actionAuthority:{state:'not-established-by-process-definition'},
      outcome:{state:'not-observed'},
      unresolvedPrerequisites,
      allowedDisposition:'inspect-qualified-sources-or-investigate-or-ask-or-no-op',
      forbiddenInferences:['parent-is-execution-order','port-match-is-relation',
        'process-presence-is-applicability','definition-is-action-authority'],
      boundary:'This surface reports which proof is present in the selected carried Process graph and which proof is absent. It neither creates an invocation nor chooses, orders, executes or completes Transitions.'
    },
    exactNextSources:distinctSources.slice(0,MAX_LIST), omittedExactNextSources:Math.max(0,distinctSources.length-MAX_LIST),
    selection:{applicability:'unresolved-without-qualified-owning-invocation',stepSelection:'unresolved',
      execution:'not-authorized-by-definition-carriage',
      nextDecision:'Read exact owning Entry/Handoff/work/Relation, qualify Process applicability and data against the concrete context; then separately qualify a possible transition and actual authority. If unresolved, investigate, ask or no-op.'},
    contractFindings:(typedCatalog.findings || []).filter((finding)=>finding.severity==='error').slice(0,8).map((finding)=>({code:finding.code,severity:finding.severity})),
    boundary:'A review aid over exact carried source. No extra schema, selection protocol, Relation edge, Process default, branch ordering, completion, or execution permission is created.'
  };
}

// An explicit read-only Process graph lens over the SAME qualified carrier bytes.
// Parent is continuity, never a synthetic executable sequence. The transition
// catalog remains the canonical read-qualification path for typed definitions.
function projectQualifiedProcessTopology({ processRoot, nodesById, sourceBytesByPath, parsed, mismatchNodePaths, processIdentifierCollisions = [] }) {
  const MAX_PROCESS_NODES = 256;
  const rootContent = sourceBytesByPath.get(processRoot.path);
  if (typeof rootContent !== 'string' || canonicalC14nV2SelfState(rootContent).state !== 'verified') {
    return {status:'blocked',reason:'process-topology-root-integrity-unqualified',
      detail:'The selected Process root does not have a verified exact C14N v2 self integrity declaration.'};
  }
  const included = new Map([[processRoot.id, processRoot]]);
  const queue = [processRoot];
  const foreignChildren = [];
  // Relation artifacts can branch from a Transition via Parent while declaring
  // their OWN typed non-Parent target. Include them as relation SOURCE facts,
  // never as Transition Definitions or implied successor steps.
  const relationSourceNodes = new Map();
  while (queue.length) {
    const node = queue.shift();
    for (const childId of node.topology.children || []) {
      const child = nodesById.get(childId);
      if (!child) continue;
      if (child.schemaId === 'tiinex.relation.v1') {
        if (relationSourceNodes.size + included.size >= MAX_PROCESS_NODES) return {status:'blocked',reason:'process-topology-too-large', detail:`Process continuity and Relation sources exceed ${MAX_PROCESS_NODES} nodes.`};
        relationSourceNodes.set(child.path, child);
        continue;
      }
      if (child.schemaId !== 'tiinex.transition.definition.v1') {
        foreignChildren.push({path: child.path, schemaId: child.schemaId, boundary:'not-projected-as-a-Transition-Definition-or-Relation'});
        continue;
      }
      if (included.has(child.id)) continue;
      if (included.size >= MAX_PROCESS_NODES) return {status:'blocked', reason:'process-topology-too-large', detail:`Process continuity exceeds ${MAX_PROCESS_NODES} nodes.`};
      included.set(child.id, child);
      queue.push(child);
    }
  }
  const steps = [...included.values()].filter((node) => node.id !== processRoot.id)
    .sort((a, b) => a.path.localeCompare(b.path));
  const sourceFiles = steps.map((step) => ({path:step.path,content:sourceBytesByPath.get(step.path) || ''}));
  const typedCatalog = projectPortableTransitionCatalog({files:sourceFiles,includeNative:false});
  const definitions = new Map((typedCatalog.candidates || []).map((def) => [def.path,def]));
  const parentEdges = steps.flatMap((step) => (step.topology.parents || [])
    .filter((id) => included.has(id))
    .map((id) => ({from:included.get(id).path,to:step.path,kind:'parent-continuity',
      integrity:mismatchNodePaths.has(step.path)?'historical-mismatch-observed':'no-projected-parent-mismatch',
      executionOrder:'not-inferred-from-parent'})));
  // Resolve relation targets against the *complete carried snapshot*, so
  // a sub-Process in a different qualified branch is not falsely unresolved.
  // Limit the displayed edges to exact Relation artifacts whose Parent is
  // inside the selected Process continuity, not every carrier Relation.
  const relationGraph = projectPortableLineageRelationNeighborhood({
    records:parsed.records || [], representationCoverage:'complete'
  });
  const relationSources = [...relationSourceNodes.values()].sort((a,b)=>a.path.localeCompare(b.path))
    .map((node) => ({path:node.path,
      parentPaths:(node.topology.parents || []).filter((id)=>included.has(id)).map((id)=>included.get(id).path),
      sourceSha256:createHash('sha256').update(sourceBytesByPath.get(node.path) || '').digest('hex'),
      selfIntegrity:canonicalC14nV2SelfState(sourceBytesByPath.get(node.path) || '').state,
      parentIntegrity:mismatchNodePaths.has(node.path)?'historical-mismatch-observed':'no-projected-parent-mismatch',
      interpretation:'a Relation declaration with Parent continuity, not a Transition Definition or evidence of execution'}));
  const relationStatusByPath = new Map(relationSources.map((item)=>[item.path,item]));
  const declaredRelationEdges = (relationGraph.edges || [])
    .filter((edge) => edge.kind === 'relation-target' && relationStatusByPath.has(edge.from))
    .map(({from,to,reference,declaration,resolution,qualification}) => ({from,to,reference,declaration,resolution,qualification,
      declaringSelfIntegrity:relationStatusByPath.get(from).selfIntegrity,
      sourceQualification:relationStatusByPath.get(from).selfIntegrity === 'verified' &&
        qualification.declaring === 'exact' ? 'qualified-relation-source' : 'relation-source-not-fully-qualified',
      interpretation:'explicit-source-relation-declaration; no-execution-or-applicability-inferred'}))
    .sort((a,b)=>a.from.localeCompare(b.from)||a.reference.localeCompare(b.reference));
  const explicitRelationEdges = declaredRelationEdges.filter((edge)=>edge.sourceQualification==='qualified-relation-source'
    && edge.resolution.state==='resolved' && edge.qualification.target==='exact'
    && canonicalC14nV2SelfState(sourceBytesByPath.get(edge.to) || '').state==='verified');
  const transitions = steps.map((step) => {
    const def = definitions.get(step.path);
    const selfIntegrity = canonicalC14nV2SelfState(sourceBytesByPath.get(step.path) || '').state;
    const qualified = Boolean(def?.canonicalReadQualified && selfIntegrity === 'verified');
    return {
      path:step.path, name:step.title, schemaId:step.schemaId,
      parentPaths:(step.topology.parents || []).filter((id) => included.has(id)).map((id) => included.get(id).path),
      parentIntegrity:mismatchNodePaths.has(step.path)?'historical-mismatch-observed':'no-projected-parent-mismatch',
      sourceSha256:createHash('sha256').update(sourceBytesByPath.get(step.path) || '').digest('hex'),
      selfIntegrity,
      readQualification:qualified?'canonical-transition-read-qualified':
        selfIntegrity !== 'verified' ? 'self-integrity-unqualified' : (def?.representationQualification || 'contract-unqualified'),
      canonicalIdentifier:qualified?def.canonicalIdentifier:null,
      transitionFamily:qualified?def.transitionFamily:null,
      inputRoles:qualified?def.inputRoles:[], outputRoles:qualified?def.outputRoles:[],
      declaredRelationEffects:qualified?def.relationEffects:[],
      applicabilityMeaning:qualified?def.applicabilityMeaning:null,
      semanticBoundary:qualified?def.semanticBoundary:null
    };
  });
  const byCanonicalId = new Map();
  for (const step of transitions) {
    if (!step.canonicalIdentifier) continue;
    if (!byCanonicalId.has(step.canonicalIdentifier)) byCanonicalId.set(step.canonicalIdentifier,[]);
    byCanonicalId.get(step.canonicalIdentifier).push(step.path);
  }
  const duplicateTransitionIdentities = [...byCanonicalId.entries()]
    .filter(([,paths]) => paths.length > 1)
    .map(([canonicalIdentifier,paths]) => ({canonicalIdentifier,sources:paths.sort(),disposition:'distinct-source-representations; no-collapse-or-execution-inferred'}));
  const sourceProcessIdentifier = exactDeclaredProcessIdentifier(rootContent) || null;
  const identityCollision = (processIdentifierCollisions || []).find((item) => item.canonicalIdentifier === sourceProcessIdentifier) || null;
  const processQualificationMap = projectProcessQualificationMap({processRoot, sourceProcessIdentifier, identityCollision,
    transitions, parentEdges, explicitRelationEdges, duplicateTransitionIdentities, typedCatalog, foreignChildren});
  return {
    status:'qualified-loaded-graph-projection',
    sourceProcess:{path:processRoot.path, schemaId:processRoot.schemaId,
      canonicalIdentifier:exactDeclaredProcessIdentifier(sourceBytesByPath.get(processRoot.path)||'')||null,
      sha256:createHash('sha256').update(rootContent).digest('hex'),selfIntegrity:'verified'},
    summary:{transitionDefinitions:transitions.length,
      canonicalReadQualified:transitions.filter((step)=>step.readQualification==='canonical-transition-read-qualified').length,
      parentContinuityEdges:parentEdges.length, parentIntegrityMismatches:parentEdges.filter((edge)=>edge.integrity==='historical-mismatch-observed').length,
      explicitNonParentRelationEdges:explicitRelationEdges.length, declaredRelationEdges:declaredRelationEdges.length,
      relationSourceArtifacts:relationSources.length, unqualifiedRelationDeclarations:declaredRelationEdges.length-explicitRelationEdges.length,
      duplicateCanonicalTransitionIds:duplicateTransitionIdentities.length,
      excludedNonTransitionChildren:foreignChildren.length},
    transitions,parentContinuityEdges:parentEdges, relationSources,declaredRelationEdges,explicitRelationEdges,duplicateTransitionIdentities,
    portCompatibility:projectQualifiedProcessPortHints(transitions),
    processQualificationMap,
    excludedNonTransitionChildren:foreignChildren,
    transitionContractAuthority:typedCatalog.contractAuthority || null,
    transitionContractFindings:(typedCatalog.findings || []).slice(0,10),
    qualification:{applicability:'not-evaluated',invocation:'not-selected',execution:'not-authorized',
      executableOrdering:'not-projected',relationEffectExecution:'not-inferred'},
    boundary:'Exact qualified carried material; Parent/graph ancestry describes semantic continuity only. Typed Transition Definition metadata and explicitly linked Relation targets remain separate from runtime selection, ordering, effects, authorization and actual execution. No implicit chain, branch selection, Role or new Process authority.'
  };
}
