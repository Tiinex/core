import { resolveTargetMethod } from './cli.target-method.js';
import { canonicalCarrierFilename, normalizeExtraExtension } from '../../handoff/carrierTransportFilename.js';
import { assertPortableOutputPath } from '../../../../workspaces/path.portability.js';
import { projectWorkspaceSnapshotContinuity } from '../../handoff/workspaceSnapshotContinuity.js';
import { sha256Hex } from '../../../../export/package.bytes.js';
import { access, lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { prepareNodeHandoffManufacturingInput } from '../node/handoff.manufacture.js';
import { prepareNodeWorkspaceCarrierManufacturingInput } from '../node/workspaceCarrier.manufacture.js';
import { prepareNodeBootstrapCarrierManufacturingInput } from '../node/bootstrapCarrier.manufacture.js';
import { projectHandoffHumanOutput, projectWorkspaceCarrierHumanOutput, projectBootstrapCarrierHumanOutput } from '../../handoff/carrierProjection.js';
import { portableRuntimePackageZipBuffer } from '../../output/node.zip.js';
import { handoffPackageV1ZipBytes } from '../../handoff/handoffPackageV1.zip.js';
import { inspectHandoffPackageV1 } from '../../handoff/handoffPackageV1.inspect.js';
import { allocateHandoffCarrierMajor, carrierLineageFromCliParent, initialHandoffCarrierLineage, normalizeHandoffCarrierLineage, normalizeHandoffCarrierPrefix, parentHandoffCarrierLineageFromBundle, parentHandoffCarrierProfileFromBundle } from '../../handoff/carrierLineage.js';
import { projectHandoffCarrierMajorAllocation } from '../../handoff/carrierMajorAllocation.js';
import { loadNodePortableInput, loadNodePortableZipInputBytes } from '../../input/node.input.js';
import { resolveHandoffSiblingAllocation } from './cli.handoff-sibling-allocation.js';
import { normalizeHandoffCarrierProfile } from '../../handoff/carrierProfile.js';


const LEGACY_CARRIER_PARENT_TOPOLOGY_CODES = new Set([
  'portable.handoff-package-v1.root.package-namespace-invalid',
  'portable.handoff-package-v1.start.package-namespace-invalid',
  'portable.handoff-package-v1.bootstrap.package-namespace-invalid',
  'portable.handoff-package-v1.artifact.package-namespace-leak',
  'portable.handoff-package-v1.root.dimension-invalid',
  'portable.handoff-package-v1.start.dimension-invalid',
  'portable.handoff-package-v1.bootstrap.dimension-invalid',
  'portable.handoff-package-v1.workspace.sibling-dimension-invalid',
  'portable.handoff-package-v1.workspace.archive-coordinate-mismatch',
  'portable.handoff-package-v1.route.workspace-ancestor-mismatch'
]);

export function qualifyLegacyCarrierContinuationParent(inspection = {}) {
  if (String(inspection.status || '') === 'valid') return Object.freeze({ state: 'not-applicable', allocationInspection: inspection });
  const errors = [...(inspection.findings || [])].filter((finding) => String(finding.severity || '').toLowerCase() === 'error');
  if (!errors.length || errors.some((finding) => !LEGACY_CARRIER_PARENT_TOPOLOGY_CODES.has(String(finding.code || '')))) {
    return Object.freeze({ state: 'unqualified', allocationInspection: null });
  }
  const lineage = inspection.carrierProjection?.lineage || inspection.rootArtifact?.carrierLineage || null;
  const dimension = String(lineage?.dimension || '').trim();
  if (!/^\d{3}(?:-\d+)*$/.test(dimension)) return Object.freeze({ state: 'unqualified', allocationInspection: null });
  if (!(inspection.routes || []).every((route) => String(route.state || 'qualified') === 'qualified')) return Object.freeze({ state: 'unqualified', allocationInspection: null });
  return Object.freeze({
    state: 'qualified',
    allocationInspection: Object.freeze({ ...inspection, status: 'ready', qualification: 'legacy-carrier-continuation-only' }),
    boundary: 'Compatibility qualification for carrier-lineage continuation only. A pre-correction Package V1 may contribute its exact declared carrier lineage and qualified route order when every blocking finding is one of the known package-local namespace/workspace-topology defects corrected by current Core. The legacy package remains invalid as a Package V1 source and is never reused for Workspace or material authority through this qualification.'
  });
}

export async function prepareHandoffManufactureCliCommand(parsed = {}, runtime = {}) {
  const flags = parsed.flags || {};
  if (parsed.repeatedFlags?.includes('extra-extension')) throw new Error('portable.handoff-carrier.extra-extension.repeated');
  const targetMethod = resolveTargetMethod(parsed,runtime);
  if (targetMethod) {
    flags['extra-extension'] = targetMethod.handoff.extraExtension;
    parsed.targetMethod = targetMethod;
  }
  normalizeExtraExtension(flags['extra-extension']);
  const workspaceRoot = flags.workspace || parsed.positionals?.[0] || '.';
  const carrierMode = String(flags['carrier-mode'] || 'handoff').trim().toLowerCase();
  if (!['handoff', 'workspace', 'bootstrap'].includes(carrierMode)) throw new Error(`portable.cli.handoff-carrier.carrier-mode.invalid:${carrierMode}`);
  if (carrierMode === 'workspace') return prepareWorkspaceCarrierCliCommand(flags, workspaceRoot, runtime);
  if (carrierMode === 'bootstrap') return prepareBootstrapCarrierCliCommand(flags, runtime);
  if (flags['package-major'] && flags['package-consolidation']) throw new Error('portable.cli.handoff-carrier.package-major-consolidation-conflict');
  const continuationState = parsed.surfaceCommand === 'handoff'
    ? await readGroundContinuationState(workspaceRoot)
    : {};
  const explicitPackageParentPath = String(flags['package-parent'] || '').trim();
  const continuationPackageParentPath = String(continuationState.packageParentPath || '').trim();
  const continuationPackageParentInferred = parsed.surfaceCommand === 'handoff' && !explicitPackageParentPath && Boolean(continuationPackageParentPath);
  const handoffPath = flags.handoff || parsed.positionals?.[1] || continuationState.returnHandoffPath || '';
  if (!flags['workspace-id'] && continuationState.workspaceId) flags['workspace-id'] = continuationState.workspaceId;
  if (!flags['workspace-target'] && continuationState.workspaceTarget) flags['workspace-target'] = continuationState.workspaceTarget;
  if (!flags['package-parent'] && continuationState.packageParentPath) flags['package-parent'] = continuationState.packageParentPath;
  if (!flags.route && handoffPath) flags.route = handoffPath;
  if (!flags.output && !flags['output-dir'] && parsed.surfaceCommand === 'handoff' && continuationState.returnOutputDir) flags['output-dir'] = continuationState.returnOutputDir;
  const materialBindings = await readOptionalJson(flags['material-bindings'] || flags.materials);
  const schemaReferenceResolutionValue = await readOptionalJson(flags['reference-resolutions']);
  const schemaReferenceResolutions = schemaReferenceResolutionValue.referenceResolutions || (Array.isArray(schemaReferenceResolutionValue) ? schemaReferenceResolutionValue : []);
  const reconciliationProof = await readOptionalJson(flags['reconciliation-proof']);
  const requireReconciliationProof = Boolean(flags['require-reconciliation-proof']);
  const packageParentWorkspaceIds = splitFlag(flags['package-parent-workspaces']);
  if (!packageParentWorkspaceIds.length && flags['package-major'] && String(flags['package-parent'] || '').trim()) packageParentWorkspaceIds.push('all');
  const packageParentWorkspaceAliases = await readOptionalJson(flags['package-parent-workspace-aliases']);
  const operatorCarrierProfile = await readOptionalJson(flags['carrier-profile']);
  const carrierExistingNamesValue = await readOptionalJson(flags['carrier-existing-filenames'] || flags['carrier-existing']);
  const carrierExistingFilenames = carrierExistingNamesValue.existingFilenames || carrierExistingNamesValue.names || (Array.isArray(carrierExistingNamesValue) ? carrierExistingNamesValue : []);
  const expectedToolingBootstrap = await readOptionalJson(flags['tooling-bootstrap-manifest']);
  const workspaceDescriptorValue = await readOptionalJson(flags['workspace-roots'] || flags['workspace-descriptors']);
  const workspaceTargetValue = await readOptionalJson(flags['workspace-targets']);
  const workspaceScopeValue = await readOptionalJson(flags['workspace-scopes']);
  const routeDescriptorValue = await readOptionalJson(flags['workspace-routes'] || flags['handoff-route-descriptors']);
  const additionalWorkspaces = [
    ...splitFlag(flags['additional-workspaces']),
    ...descriptorArray(workspaceDescriptorValue, 'workspaces')
  ];
  const handoffRoutes = [
    ...splitFlag(flags['handoff-routes'] || flags.routes),
    ...descriptorArray(routeDescriptorValue, 'routes')
  ];
  const verifyRoundtrip = !flags['no-roundtrip'];
  const parentPackagePath = String(flags['package-parent'] || '').trim();
  let packageParentBundle = null;
  let packageParentSha256 = '';
  let predecessorWorkspaceSnapshots = [];
  const requestedCarrierPrefix = normalizeHandoffCarrierPrefix(flags['carrier-prefix'] || '');
  let carrierLineage = initialHandoffCarrierLineage(requestedCarrierPrefix);
  let inheritedCarrierProfile = normalizeHandoffCarrierProfile(null);
  let carrierAllocation = Object.freeze({ state: 'root', allocationMode: 'initial-root', siblingIndex: null, provenance: Object.freeze({ basis: 'initial-carrier-root' }) });
  if (parentPackagePath) {
    const resolvedParent = path.resolve(parentPackagePath);
    let parentBytes;
    try { parentBytes = new Uint8Array(await readFile(resolvedParent)); }
    catch (error) {
      if (continuationPackageParentInferred) throw new Error(`portable.cli.handoff-carrier.received-package-parent.unavailable: ${resolvedParent}. Restore the exact received Handoff Package V1 used by ground --continue and rerun handoff; Tooling will not emit a partial return without it.`);
      throw error;
    }
    const parentBundle = await loadNodePortableInput([resolvedParent], { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] });
    const parentInspection = inspectHandoffPackageV1(parentBundle);
    const legacyCarrierParent = qualifyLegacyCarrierContinuationParent(parentInspection);
    if (parentInspection.status !== 'valid' && legacyCarrierParent.state !== 'qualified') throw new Error('portable.cli.handoff-carrier.package-parent.invalid');
    const carrierParentInspection = parentInspection.status === 'valid' ? parentInspection : legacyCarrierParent.allocationInspection;
    packageParentBundle = parentBundle;
    predecessorWorkspaceSnapshots = projectQualifiedPredecessorSnapshots(parentInspection);
    inheritedCarrierProfile = parentHandoffCarrierProfileFromBundle(parentBundle);
    const parentLineage = carrierParentInspection.carrierProjection?.lineage || carrierParentInspection.rootArtifact?.carrierLineage || null;
    const provisionalLineage = carrierLineageFromCliParent({
      bundle: parentBundle,
      parentPath: resolvedParent,
      parentBytes,
      qualifiedParentLineage: parentLineage,
      major: Boolean(flags['package-major']),
      majorReason: flags['major-reason'] || ''
    });
    const expectedContinuationParentSha256 = continuationPackageParentInferred ? String(continuationState.packageParentSha256 || '').trim().toLowerCase() : '';
    if (expectedContinuationParentSha256 && provisionalLineage.parentPackageSha256 !== expectedContinuationParentSha256) {
      throw new Error(`portable.cli.handoff-carrier.received-package-parent.identity-mismatch: expected ${expectedContinuationParentSha256} at ${resolvedParent}, observed ${provisionalLineage.parentPackageSha256}. Restore the exact received package used by ground --continue; Tooling will not substitute a different carrier by path.`);
    }
    if (flags['package-major']) {
      const allocation = projectHandoffCarrierMajorAllocation({
        prefix: requestedCarrierPrefix || provisionalLineage.prefix,
        parentFilename: resolvedParent,
        existingFilenames: carrierExistingFilenames
      });
      if (allocation.state !== 'ready') throw new Error(`portable.cli.handoff-carrier.package-major.allocation-blocked:${allocation.reasonCode || allocation.state}`);
      carrierLineage = allocateHandoffCarrierMajor(requestedCarrierPrefix || provisionalLineage.prefix, allocation.nextMajorDimension, flags['major-reason'] || '', {
        dimension: provisionalLineage.parentDimension,
        packageSha256: provisionalLineage.parentPackageSha256,
        packageFilename: canonicalCarrierFilename(path.basename(resolvedParent))
      });
      carrierAllocation = Object.freeze({
        state: 'qualified', allocationMode: 'monotonic-prefix-major-with-parent', siblingIndex: null, childDimension: carrierLineage.dimension,
        provenance: Object.freeze({ basis: 'highest-observed-prefix-major-plus-one', parentPackagePath: resolvedParent, parentPackageSha256: provisionalLineage.parentPackageSha256, parentDimension: provisionalLineage.parentDimension, highestObservedMajor: allocation.highestObservedMajor, observedCount: allocation.observed.length }),
        boundary: allocation.boundary
      });
    } else {
      const siblingAllocation = await resolveHandoffSiblingAllocation({
        parentInspection: carrierParentInspection,
        parentPackagePath: resolvedParent,
        parentPackageSha256: provisionalLineage.parentPackageSha256,
        parentDimension: provisionalLineage.parentDimension,
        selectedRoutePointer: continuationState.selectedRoutePointer || flags['package-parent-route-pointer'] || '',
        selectedRouteId: continuationState.selectedRouteId || flags['package-parent-route-id'] || '',
        explicitSiblingIndex: flags['package-sibling-index'],
        consolidation: Boolean(flags['package-consolidation']),
        enabled: Boolean(flags.output || flags['output-dir'])
      });
      carrierAllocation = siblingAllocation;
      carrierLineage = carrierLineageFromCliParent({
        bundle: parentBundle,
        parentPath: resolvedParent,
        parentBytes,
        qualifiedParentLineage: parentLineage,
        siblingIndex: siblingAllocation.siblingIndex
      });
    }
    packageParentSha256 = String(carrierLineage.parentPackageSha256 || '');
    const inheritedPrefix = normalizeHandoffCarrierPrefix(carrierLineage.prefix || '');
    if (inheritedPrefix && requestedCarrierPrefix && inheritedPrefix !== requestedCarrierPrefix) throw new Error('portable.cli.handoff-carrier.carrier-prefix.parent-conflict');
    if (!inheritedPrefix && requestedCarrierPrefix) carrierLineage = normalizeHandoffCarrierLineage({ ...carrierLineage, prefix: requestedCarrierPrefix });
  }
  if (!parentPackagePath && flags['package-major']) {
    if (!requestedCarrierPrefix) throw new Error('portable.cli.handoff-carrier.package-major.prefix-required');
    const allocation = projectHandoffCarrierMajorAllocation({ prefix: requestedCarrierPrefix, existingFilenames: carrierExistingFilenames });
    if (allocation.state !== 'ready') throw new Error(`portable.cli.handoff-carrier.package-major.allocation-blocked:${allocation.reasonCode || allocation.state}`);
    carrierLineage = allocateHandoffCarrierMajor(requestedCarrierPrefix, allocation.nextMajorDimension, flags['major-reason'] || '');
    carrierAllocation = Object.freeze({
      state: 'qualified',
      allocationMode: 'monotonic-prefix-major',
      siblingIndex: null,
      childDimension: carrierLineage.dimension,
      provenance: Object.freeze({ basis: 'highest-observed-prefix-major-plus-one', prefix: requestedCarrierPrefix, highestObservedMajor: allocation.highestObservedMajor, observedCount: allocation.observed.length, parentPackagePath: '' }),
      boundary: allocation.boundary
    });
  }
  if (!parentPackagePath && flags['package-consolidation']) throw new Error('portable.cli.handoff-carrier.package-consolidation.parent-required');
  const carrierProfile = selectCarrierProfile({
    operator: operatorCarrierProfile,
    inherited: inheritedCarrierProfile,
    runtime: runtime.defaultCarrierProfile || null
  });
  const explicitContentRoots = splitFlag(flags['content-sources'] || flags['content-roots']);
  const discoverInstalledContentSources = await hasPackageJson(workspaceRoot);
  const input = await prepareNodeHandoffManufacturingInput({
    workspaceRoot,
    handoffPath,
    handoffRoutes,
    additionalWorkspaces,
    workspaceId: flags['workspace-id'] || '',
    workspaceTitle: flags['workspace-title'] || flags.title || '',
    workspaceTargetPath: flags['workspace-target'] || flags['workspace-artifact'] || '',
    workspaceTargets: workspaceTargetValue,
    workspaceScopes: descriptorArray(workspaceScopeValue, 'scopes').length ? descriptorArray(workspaceScopeValue, 'scopes') : workspaceScopeValue,
    contentSources: [...(runtime.contentSources || []), ...explicitContentRoots],
    compositionRoot: discoverInstalledContentSources ? path.resolve(workspaceRoot) : '',
    discoverInstalledContentSources,
    toolingBootstrap: flags['tooling-bootstrap'] || 'embedded',
    expectedToolingBootstrap,
    materialBindings,
    schemaReferenceResolutions,
    referenceTargets: splitFlag(flags['reference-targets']),
    maxFiles: flags['max-files'],
    bootstrapMaxFiles: flags['bootstrap-max-files'],
    verifyRoundtrip,
    // `--route` selects the recipient-facing human/transport projection. When the host
    // supplies an explicit shared route set, manufacture must carry that whole qualified
    // set; otherwise the presentation selector would silently collapse Pack multi.
    recipientRouteSelector: recipientRouteSelectorForManufacture(flags.route || '', handoffRoutes),
    carrierLineage,
    carrierAllocation,
    carrierProfile,
    packageParentBundle,
    predecessorWorkspaceSnapshots,
    packageParentPath: parentPackagePath ? path.resolve(parentPackagePath) : '',
    packageParentSha256,
    packageParentRoutePointer: continuationState.selectedRoutePointer || flags['package-parent-route-pointer'] || '',
    packageParentRouteId: continuationState.selectedRouteId || flags['package-parent-route-id'] || '',
    packageParentWorkspaceIds,
    packageParentWorkspaceAliases,
    reconciliationProof,
    requireReconciliationProof,
    returnPackageSiblingIndex: flags['return-package-sibling-index'],
    returnPackageMajor: Boolean(flags['return-package-major'])
  }, runtime);
  return {
    input,
    options: {
      verifyRoundtrip,
      packageInput: { builtAt: flags['built-at'] || undefined }
    }
  };
}


export function recipientRouteSelectorForManufacture(route = '', handoffRoutes = []) {
  return Array.isArray(handoffRoutes) && handoffRoutes.length > 1 ? '' : String(route || '').trim();
}

export async function materializeHandoffManufactureCliOutput(result = {}, flags = {}, targetMethod = null) {
  const extraExtension = normalizeExtraExtension(flags['extra-extension']);
  const carrierMode = String(result.carrierProjection?.mode || '');
  const workspaceMode = carrierMode === 'workspace';
  const bootstrapMode = carrierMode === 'bootstrap';
  const projectedFilename = flags['projected-filename'] || flags.projectedFilename || result?.input?.projectedFilename || '';
  let humanOutput = workspaceMode ? projectWorkspaceCarrierHumanOutput({ projection: result.carrierProjection || {}, filename: projectedFilename, collisionInstance: flags['collision-instance'] || 1 }) : bootstrapMode ? projectBootstrapCarrierHumanOutput({ projection: result.carrierProjection || {}, filename: projectedFilename, replacement: flags['bootstrap-replacement'] === true || String(flags['bootstrap-intent'] || '').trim().toLowerCase() === 'replacement' }) : projectHandoffHumanOutput({
    projection: result.carrierProjection || {},
    route: flags.route || '',
    filename: projectedFilename,
    collisionInstance: flags['collision-instance'] || 1,
    carrierPrefix: flags['carrier-prefix'] || ''
  });
  if (extraExtension && humanOutput.status === 'ready') {
    const filename = `${humanOutput.primary.filename}.${extraExtension}`;
    const filenamePortability = assertPortableOutputPath(filename, {kind:'carrier'});
    humanOutput = Object.freeze({ ...humanOutput,
      extraExtension: Object.freeze({ extension: extraExtension, filename, filenamePortability, kind: 'exact-transport-copy', canonical: false, ...(targetMethod ? {linkLabel:targetMethod.handoff.linkLabel,targetMethod} : {}) }),
      normalEmissionBoundary: Object.freeze({ ...humanOutput.normalEmissionBoundary, allowed: Object.freeze([...(humanOutput.normalEmissionBoundary?.allowed || []), 'exact-transport-copy']) })
    });
  }
  const wantsWrite = Boolean(flags.output || flags['output-dir']);
  const blocked = result.status === 'blocked' || result.transportExecutable === false || Number(result.findingSummary?.counts?.error || 0) > 0;
  if (!wantsWrite || blocked) return summarizeHandoffManufactureCliOutput(result, {}, humanOutput, null);
  const shared = result.carrierProjection?.mode === 'shared';
  if (wantsWrite && humanOutput.status !== 'ready') {
    if (humanOutput.status === 'selection-required') throw new Error('portable.cli.handoff-carrier.route-selection.required');
    if (humanOutput.status === 'prefix-required') throw new Error('portable.cli.handoff-carrier.carrier-prefix.required');
    if (humanOutput.status === 'prefix-conflict') throw new Error('portable.cli.handoff-carrier.carrier-prefix.conflict');
    if (humanOutput.status === 'route-parties-required') throw new Error('portable.cli.handoff-carrier.route-parties.required');
    throw new Error('portable.cli.handoff-carrier.output.blocked');
  }
  const target = resolveHandoffOutputPath(flags, humanOutput.primary.filename);
  const destinationPortability=assertPortableOutputPath(humanOutput.primary.filename,{absolutePath:target,kind:'carrier'});
  if(destinationPortability.state==='near-limit') humanOutput=Object.freeze({...humanOutput,destinationPortability});
  const extraTarget = extraExtension ? `${target}.${extraExtension}` : '';
  if (extraTarget) {
    const destinationPortability = assertPortableOutputPath(path.basename(extraTarget), {absolutePath:extraTarget,kind:'carrier'});
    humanOutput = Object.freeze({...humanOutput, extraExtension:Object.freeze({...humanOutput.extraExtension,destinationPortability})});
  }
  const sidecarFlag = normalizeTransportTextFlag(flags['transport-text']);
  if (sidecarFlag) {
    const sidecarTarget = sidecarFlag === true ? defaultSidecarPath(target) : path.resolve(String(sidecarFlag));
    assertPortableOutputPath(path.basename(sidecarTarget),{absolutePath:sidecarTarget,kind:'carrier'});
    if (extraTarget && sidecarTarget.toLowerCase() === extraTarget.toLowerCase()) throw new Error('portable.handoff-carrier.extra-extension.sidecar-conflict');
  }
  const writeBundle = result.bundle;
  const packageV1 = String(writeBundle?.transportFormat || '') === 'tiinex-handoff-package-v1';
  const bytes = packageV1 ? handoffPackageV1ZipBytes(writeBundle) : portableRuntimePackageZipBuffer(writeBundle);
  // Check both known destinations before publishing either. An OS failure or
  // concurrent external writer is still possible; do not claim atomicity.
  if (extraTarget) {
    if (!packageV1) throw new Error('portable.handoff-carrier.extra-extension.package-v1-required');
    await assertCompatibleTransportDestination(target, bytes);
    await assertCompatibleTransportDestination(extraTarget, bytes);
  }
  const writeReceipt = await writeExactTransportBytes(target, bytes, {
    schema: packageV1 ? 'tiinex.portable.handoff-package-v1.zip-write.v1' : 'tiinex.portable.runtime-package.zip-write.v1',
    packageId: packageV1 ? '' : String(writeBundle?.packageId || '')
  });
  let extraOutput = null;
  if (extraTarget) {
    const receipt = await writeExactTransportBytes(extraTarget, bytes, {schema:'tiinex.portable.handoff-carrier-extra-extension-write.v1',authority:'none',normalEmission:true});
    const actual = await readFile(extraTarget), primary = await readFile(target);
    if (actual.byteLength !== writeReceipt.bytes || primary.byteLength !== writeReceipt.bytes || sha256Hex(actual) !== writeReceipt.sha256 || sha256Hex(primary) !== writeReceipt.sha256) throw new Error('portable.handoff-carrier.extra-extension.byte-identity-mismatch');
    extraOutput = Object.freeze({...receipt, filename: path.basename(extraTarget), extension: extraExtension, canonicalFilename: path.basename(target), canonical:false, exactByteIdentity:true,...(targetMethod ? {linkLabel:targetMethod.handoff.linkLabel} : {})});
  }
  const transportTextTarget = normalizeTransportTextFlag(flags['transport-text']);
  const transportTextReceipt = transportTextTarget ? await writeTransportTextSidecar(humanOutput, target, transportTextTarget) : null;
  return summarizeHandoffManufactureCliOutput(result, writeReceipt, humanOutput, transportTextReceipt, extraOutput);
}

async function prepareWorkspaceCarrierCliCommand(flags = {}, workspaceRoot = '.', runtime = {}) {
  if (flags.handoff || flags.route || flags.routes || flags['handoff-routes'] || flags['workspace-routes']) throw new Error('portable.cli.workspace-carrier.handoff-route.forbidden');
  const operatorCarrierProfile = await readOptionalJson(flags['carrier-profile']);
  const carrierExistingNamesValue = await readOptionalJson(flags['carrier-existing-filenames'] || flags['carrier-existing']);
  const carrierExistingFilenames = carrierExistingNamesValue.existingFilenames || carrierExistingNamesValue.names || (Array.isArray(carrierExistingNamesValue) ? carrierExistingNamesValue : []);
  const expectedToolingBootstrap = await readOptionalJson(flags['tooling-bootstrap-manifest']);
  const workspaceDescriptorValue = await readOptionalJson(flags['workspace-roots'] || flags['workspace-descriptors']);
  const workspaceTargetValue = await readOptionalJson(flags['workspace-targets']);
  const workspaceScopeValue = await readOptionalJson(flags['workspace-scopes']);
  const additionalWorkspaces = [...splitFlag(flags['additional-workspaces']), ...descriptorArray(workspaceDescriptorValue, 'workspaces')];
  const verifyRoundtrip = !flags['no-roundtrip'];
  const parentPackagePath = String(flags['package-parent'] || '').trim();
  if (flags['package-parent-workspaces'] === true) throw new Error('portable.cli.workspace-carrier.package-parent-workspaces.value-required');
  const packageParentWorkspaceIds = splitFlag(flags['package-parent-workspaces']);
  const packageParentWorkspaceAliases = await readOptionalJson(flags['package-parent-workspace-aliases']);
  if ((packageParentWorkspaceIds.length || flags['package-parent-workspace-aliases']) && !parentPackagePath) throw new Error('portable.cli.workspace-carrier.package-parent.required');
  let packageParentBundle = null;
  let packageParentSha256 = '';
  const explicitNewRoot = flags['new-root'] === true;
  const explicitMajor = flags['package-major'] === true;
  if (parentPackagePath && explicitNewRoot) throw new Error('portable.cli.workspace-carrier.root-parent.conflict');
  if (explicitMajor && explicitNewRoot) throw new Error('portable.cli.workspace-carrier.major-root.conflict');
  if (!parentPackagePath && !explicitNewRoot && !explicitMajor) throw new Error('portable.cli.workspace-carrier.root-intent.required');
  const explicitSibling = flags['package-sibling-index'];
  if (explicitSibling !== undefined && (!parentPackagePath || explicitMajor || explicitNewRoot)) throw new Error('portable.cli.workspace-carrier.sibling-index.requires-progression-parent');
  if (explicitSibling !== undefined && !/^[1-9]\d{0,5}$/.test(String(explicitSibling))) throw new Error('portable.handoff-carrier-lineage.sibling-index.invalid');
  let carrierLineage = Object.freeze({ ...initialHandoffCarrierLineage(flags['carrier-prefix'] || ''), checkpointKind: 'progression', majorReason: '' });
  let inheritedCarrierProfile = normalizeHandoffCarrierProfile(null);
  let predecessorWorkspaceSnapshots = [];
  let carrierAllocation = Object.freeze({ state: explicitMajor ? 'unresolved' : explicitNewRoot ? 'root' : 'qualified', allocationMode: explicitMajor ? 'pending-prefix-major' : explicitNewRoot ? 'initial-root' : 'parent-continuation', siblingIndex: null, provenance: Object.freeze({ basis: explicitMajor ? 'pending-prefix-major' : explicitNewRoot ? 'initial-carrier-root' : 'explicit-carrier-parent' }) });
  if (parentPackagePath) {
    const resolvedParent = path.resolve(parentPackagePath);
    const sourceInfo = await lstat(resolvedParent);
    if (!sourceInfo.isFile() || sourceInfo.isSymbolicLink()) throw new Error('portable.cli.workspace-carrier.package-parent.not-regular-file');
    const parentBytes = await readFile(resolvedParent);
    const parentBundle = await loadNodePortableZipInputBytes(resolvedParent, parentBytes, { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] });
    const parentInspection = inspectHandoffPackageV1(parentBundle);
    packageParentBundle = parentBundle;
    packageParentSha256 = sha256Hex(parentBytes);
    predecessorWorkspaceSnapshots = projectQualifiedPredecessorSnapshots(parentInspection);
    if (explicitSibling !== undefined && (parentInspection.status !== 'valid' || parentInspection.carrierProjection?.mode !== 'workspace' || (parentInspection.routes || []).length !== 0)) throw new Error('portable.cli.workspace-carrier.sibling-index.requires-qualified-pointerless-parent');
    inheritedCarrierProfile = parentHandoffCarrierProfileFromBundle(parentBundle);
    const parentLineage = parentHandoffCarrierLineageFromBundle(parentBundle, { packageSha256: packageParentSha256, packageFilename: canonicalCarrierFilename(path.basename(resolvedParent)) });
    if (explicitMajor) {
      const requestedPrefix = normalizeHandoffCarrierPrefix(flags['carrier-prefix'] || parentLineage.prefix || '');
      if (!requestedPrefix) throw new Error('portable.cli.workspace-carrier.package-major.prefix-required');
      if (parentLineage.prefix && requestedPrefix !== parentLineage.prefix) throw new Error('portable.cli.workspace-carrier.carrier-prefix.parent-conflict');
      const allocation = projectHandoffCarrierMajorAllocation({
        prefix: requestedPrefix,
        parentFilename: resolvedParent,
        existingFilenames: carrierExistingFilenames
      });
      if (allocation.state !== 'ready') throw new Error(`portable.cli.workspace-carrier.package-major.allocation-blocked:${allocation.reasonCode || allocation.state}`);
      carrierLineage = allocateHandoffCarrierMajor(requestedPrefix, allocation.nextMajorDimension, flags['major-reason'] || '', {
        dimension: parentLineage.dimension,
        packageSha256: parentLineage.packageSha256 || '',
        packageFilename: canonicalCarrierFilename(path.basename(resolvedParent))
      });
      carrierAllocation = Object.freeze({
        state: 'qualified',
        allocationMode: 'monotonic-prefix-major-with-parent',
        siblingIndex: null,
        childDimension: carrierLineage.dimension,
        provenance: Object.freeze({ basis: 'highest-observed-prefix-major-plus-one', prefix: requestedPrefix, highestObservedMajor: allocation.highestObservedMajor, observedCount: allocation.observed.length, parentPackagePath: resolvedParent, parentDimension: parentLineage.dimension, parentPackageSha256: packageParentSha256 }),
        boundary: allocation.boundary
      });
    } else {
      carrierLineage = carrierLineageFromCliParent({
        bundle: parentBundle,
        parentPath: resolvedParent,
        parentBytes,
        qualifiedParentLineage: parentLineage,
        major: false,
        siblingIndex: explicitSibling === undefined ? 1 : Number(explicitSibling)
      });
      carrierAllocation = Object.freeze({ state: 'qualified', allocationMode: explicitSibling === undefined ? 'parent-continuation' : 'explicit-pointerless-sibling', siblingIndex: explicitSibling === undefined ? 1 : Number(explicitSibling), childDimension: carrierLineage.dimension, provenance: Object.freeze({ basis: explicitSibling === undefined ? 'explicit-carrier-parent' : 'caller-declared-pointerless-sibling', parentPackagePath: resolvedParent, parentDimension: parentLineage.dimension, parentPackageSha256: packageParentSha256 }), boundary: 'Explicit pointerless allocation is local to the exact parent and caller-selected Workspace scope; it is not a global reservation, semantic Handoff route, or proof of aggregate sibling coverage. Divergent bytes at the same output path remain blocked.' });
    }
  } else if (explicitMajor) {
    const requestedPrefix = normalizeHandoffCarrierPrefix(flags['carrier-prefix'] || '');
    if (!requestedPrefix) throw new Error('portable.cli.workspace-carrier.package-major.prefix-required');
    const allocation = projectHandoffCarrierMajorAllocation({ prefix: requestedPrefix, existingFilenames: carrierExistingFilenames });
    if (allocation.state !== 'ready') throw new Error(`portable.cli.workspace-carrier.package-major.allocation-blocked:${allocation.reasonCode || allocation.state}`);
    carrierLineage = allocateHandoffCarrierMajor(requestedPrefix, allocation.nextMajorDimension, flags['major-reason'] || '');
    carrierAllocation = Object.freeze({
      state: 'qualified',
      allocationMode: 'monotonic-prefix-major',
      siblingIndex: null,
      childDimension: carrierLineage.dimension,
      provenance: Object.freeze({ basis: 'highest-observed-prefix-major-plus-one', prefix: requestedPrefix, highestObservedMajor: allocation.highestObservedMajor, observedCount: allocation.observed.length, parentPackagePath: '' }),
      boundary: allocation.boundary
    });
  }
  const carrierProfile = selectCarrierProfile({ operator: operatorCarrierProfile, inherited: inheritedCarrierProfile, runtime: runtime.defaultCarrierProfile || null });
  const projectedFilename = String(flags['projected-filename'] || flags.projectedFilename || '').trim();
  const explicitContentRoots = splitFlag(flags['content-sources'] || flags['content-roots']);
  const input = await prepareNodeWorkspaceCarrierManufacturingInput({
    workspaceRoot,
    additionalWorkspaces,
    predecessorWorkspaceSnapshots,
    packageParentBundle,
    packageParentPath: parentPackagePath ? path.resolve(parentPackagePath) : '',
    packageParentSha256,
    packageParentWorkspaceIds,
    packageParentWorkspaceAliases,
    workspaceId: flags['workspace-id'] || '',
    workspaceTitle: flags['workspace-title'] || flags.title || '',
    workspaceTargetPath: flags['workspace-target'] || flags['workspace-artifact'] || '',
    workspaceTargets: workspaceTargetValue,
    workspaceScopes: descriptorArray(workspaceScopeValue, 'scopes').length ? descriptorArray(workspaceScopeValue, 'scopes') : workspaceScopeValue,
    materialRepresentationWorkspaceIds: splitFlag(flags['material-representation-workspaces'] || flags['generic-material-workspaces']),
    contentSources: [...(runtime.contentSources || []), ...explicitContentRoots],
    toolingBootstrap: flags['tooling-bootstrap'] || 'embedded',
    expectedToolingBootstrap,
    maxFiles: flags['max-files'],
    bootstrapMaxFiles: flags['bootstrap-max-files'],
    verifyRoundtrip,
    createdAt: flags['built-at'] || undefined,
    projectedFilename,
    carrierLineage,
    carrierAllocation,
    carrierProfile
  }, runtime);
  return { input, options: { verifyRoundtrip, packageInput: { builtAt: flags['built-at'] || undefined } } };
}

async function prepareBootstrapCarrierCliCommand(flags = {}, runtime = {}) {
  if (flags.handoff || flags.route || flags.routes || flags['handoff-routes'] || flags['workspace-routes'] || flags.workspace || flags['workspace-target'] || flags['workspace-targets'] || flags['workspace-roots'] || flags['workspace-descriptors']) throw new Error('portable.cli.bootstrap-carrier.source-material-or-route.forbidden');
  const operatorCarrierProfile = await readOptionalJson(flags['carrier-profile']);
  const expectedToolingBootstrap = await readOptionalJson(flags['tooling-bootstrap-manifest']);
  const verifyRoundtrip = !flags['no-roundtrip'];
  const carrierProfile = selectCarrierProfile({ operator: operatorCarrierProfile, runtime: runtime.defaultCarrierProfile || null });
  const explicitContentSelection = Object.prototype.hasOwnProperty.call(flags, 'content-sources') || Object.prototype.hasOwnProperty.call(flags, 'content-roots');
  const explicitContentRoots = splitFlag(flags['content-sources'] || flags['content-roots']);
  const contentSources = explicitContentSelection ? explicitContentRoots : [...(runtime.contentSources || [])];
  const input = await prepareNodeBootstrapCarrierManufacturingInput({
    toolingBootstrap: flags['tooling-bootstrap'] || 'embedded', expectedToolingBootstrap, bootstrapMaxFiles: flags['bootstrap-max-files'], verifyRoundtrip, createdAt: flags['built-at'] || undefined,
    contentSources,
    carrierLineage: Object.freeze({ ...initialHandoffCarrierLineage(), checkpointKind: 'progression', majorReason: '' }), carrierProfile
  }, runtime);
  return { input, options: { verifyRoundtrip, packageInput: { builtAt: flags['built-at'] || undefined } } };
}

function projectQualifiedPredecessorSnapshots(inspection = {}) {
  if (inspection.status !== 'valid') return Object.freeze([]);
  return Object.freeze((inspection.workspaces || []).filter(item => item.workspaceId && item.archive?.state === 'qualified').map(item => Object.freeze({
    id: String(item.workspaceId), sha256: String(item.archiveSha256 || ''),
    entries: Object.freeze((item.archive.entries || []).map(entry => Object.freeze({ path: String(entry.path), sha256: String(entry.sha256) })))
  })));
}

// A Workspace id alone does not demonstrate that a revised snapshot retains
// the earlier working set. Report exact path-set changes without interpreting
// domain deletion, replacement, retirement or acceptance.
function projectPredecessorMemberReview(predecessors = [], emitted = []) {
  const byId = new Map(emitted.map(item => [String(item.workspaceId || ''), item]));
  const revisions = [];
  for (const prior of predecessors) {
    const next = byId.get(prior.id);
    if (!next || (prior.sha256 && prior.sha256 === next.archiveSha256)) continue;
    if (!Array.isArray(prior.entries) || next.archive?.state !== 'qualified' || !Array.isArray(next.archive.entries)) {
      revisions.push(Object.freeze({ workspaceId: prior.id, state: 'member-comparison-unavailable' }));
      continue;
    }
    const before = new Map(prior.entries.map(e => [e.path, e.sha256]));
    const after = new Map(next.archive.entries.map(e => [e.path, e.sha256]));
    const removed = [...before.keys()].filter(p => !after.has(p)).sort();
    const added = [...after.keys()].filter(p => !before.has(p));
    const modified = [...before.keys()].filter(p => after.has(p) && before.get(p) !== after.get(p));
    revisions.push(Object.freeze({ workspaceId: prior.id, state: removed.length ? 'member-removal-needs-disposition' : 'compared-no-member-removal', previousEntryCount: before.size, emittedEntryCount: after.size, removedMemberCount: removed.length, removedMemberPaths: Object.freeze(removed.slice(0, 20)), removedMemberPathsOmitted: Math.max(0, removed.length - 20), addedMemberCount: added.length, modifiedMemberCount: modified.length, unchangedMemberCount: before.size - removed.length - modified.length }));
  }
  const missing = predecessors.filter(item => !byId.has(item.id)).map(item => item.id);
  const losses = revisions.filter(item => item.state === 'member-removal-needs-disposition').map(item => item.workspaceId);
  const unavailable = revisions.filter(item => item.state === 'member-comparison-unavailable').map(item => item.workspaceId);
  const state = !predecessors.length ? 'no-qualified-predecessor-snapshot-evidence' : missing.length || losses.length ? 'coverage-contraction-needs-disposition' : unavailable.length ? 'member-comparison-incomplete' : 'no-member-removals-observed';
  return Object.freeze({ state, missingWorkspaceIds: Object.freeze(missing), memberRemovalWorkspaceIds: Object.freeze(losses), unreviewedRevisionWorkspaceIds: Object.freeze(unavailable), revisedWorkspaces: Object.freeze(revisions), boundary: 'Exact immediate-predecessor archive path and byte comparison only; deliberate deletion, retirement or replacement requires domain disposition, and a partial predecessor cannot establish an earlier complete recovery floor.' });
}

export function summarizeHandoffManufactureCliOutput(result = {}, writeReceipt = {}, humanOutput = null, transportTextReceipt = null, extraOutput = null) {
  const summarizeRequirement = (item = {}) => Object.freeze({
    requirementId: String(item.requirementId || ''),
    classification: String(item.classification || ''),
    disposition: String(item.disposition || ''),
    referenceTarget: String(item.referenceTarget || ''),
    selectedPath: String(item.selectedMaterial?.path || ''),
    selectedSha256: String(item.selectedMaterial?.sha256 || ''),
    providerId: String(item.selectedMaterial?.provider?.id || '')
  });
  const summarizeWorkspace = (item = {}) => Object.freeze({
    id: String(item.id || ''),
    materialization: String(item.materialization || ''),
    qualification: String(item.qualification || ''),
    entryCount: Array.isArray(item.includedEntries) ? item.includedEntries.length : 0,
    completenessState: String(item.completenessEvidence?.state || ''),
    completenessProof: String(item.completenessEvidence?.proof || ''),
    scopeState: String(item.scopeEvidence?.state || ''),
    scopeProof: String(item.scopeEvidence?.proof || '')
  });
  const bootstrapInspection = result.toolingBootstrapInspection || {};
  const projection = result.carrierProjection || {};
  const predecessorSnapshots = result.manufacturingEvidence?.predecessorWorkspaceSnapshots || [];
  const emittedSnapshots = result.inspection?.workspaces || [];
  const emittedById = new Map(emittedSnapshots.map((item) => [String(item.workspaceId || ''), String(item.archiveSha256 || '')]));
  const predecessorIds = predecessorSnapshots.map((item) => String(item.id || '')).filter(Boolean);
  const missingPredecessorIds = predecessorIds.filter((id) => !emittedById.has(id));
  const identicalPredecessorIds = predecessorSnapshots.filter((item) => item.sha256 && emittedById.get(item.id) === item.sha256).map((item) => item.id);
  const changedPredecessorIds = predecessorSnapshots.filter((item) => emittedById.has(item.id) && item.sha256 !== emittedById.get(item.id)).map((item) => item.id);
  const newWorkspaceIds = [...emittedById.keys()].filter((id) => !predecessorIds.includes(id));
  const routeSummary = Object.freeze((projection.routes || []).map((route) => Object.freeze({
    id: String(route.id || ''),
    state: String(route.state || ''),
    workspaceId: String(route.workspaceId || ''),
    workspaceRelativePath: String(route.workspaceRelativePath || ''),
    dimension: String(route.dimension || ''),
    from: String(route.parties?.from || ''),
    to: String(route.parties?.to || ''),
    projectedFilename: String(route.projectedFilename || '')
  })));
  return Object.freeze({
    schema: result.schema || 'tiinex.portable.operation.result.v1',
    operation: String(result.operation || 'manufacture-handoff-package'),
    resultSchema: String(result.resultSchema || ''),
    status: String(result.status || 'unknown'),
    executable: Boolean(result.executable),
    transportExecutable: Boolean(result.transportExecutable),
    verification: Object.freeze({ ...(result.verification || {}) }),
    planSummary: Object.freeze({
      status: String(result.plan?.status || 'unknown'),
      requiredClosureReady: Boolean(result.plan?.requiredClosureReady),
      semanticHandoffStatus: String(result.plan?.semanticHandoffStatus || 'unknown'),
      required: Object.freeze((result.plan?.requirements?.required || []).map(summarizeRequirement)),
      reference: Object.freeze((result.plan?.requirements?.reference || []).map(summarizeRequirement)),
      participantRoles: Object.freeze((result.plan?.requirements?.participantRoles || []).map((item = {}) => Object.freeze({
        requirementId: String(item.id || item.requirementId || ''),
        label: String(item.roleLabel || item.name || item.requirementName || ''),
        reference: String(item.materialReference || item.reference?.target || item.referenceTarget || ''),
        workspaceId: String(item.targetWorkspaceId || ''),
        path: String(item.targetPath || '')
      }))),
      semanticParticipantRoutes: Object.freeze((result.plan?.requirements?.semanticParticipantRoutes || []).map((route = {}) => Object.freeze({
        routeWorkspaceId: String(route.routeWorkspaceId || ''),
        routePath: String(route.routePath || ''),
        state: String(route.state || 'not-established'),
        currentTask: route.currentTask ? Object.freeze({ path: String(route.currentTask.path || ''), schemaId: String(route.currentTask.schemaId || '') }) : null,
        participants: Object.freeze((route.participantRoles || []).map((role = {}) => Object.freeze({
          label: String(role.label || ''),
          reference: String(role.reference || ''),
          workspaceId: String(role.workspaceId || ''),
          path: String(role.path || '')
        })))
      }))),
      workspaces: Object.freeze((result.plan?.workspaceMaterializations || []).map(summarizeWorkspace))
    }),
    receiverMaterialReview: Object.freeze({
      status: 'needs-source-dependency-assessment',
      carriedWorkspaceIds: Object.freeze((result.plan?.workspaceMaterializations || []).map((item) => String(item.id || '')).filter(Boolean)),
      predecessorCoverage: Object.freeze({
        state: predecessorIds.length ? (missingPredecessorIds.length ? 'missing-previous-workspace-ids-needs-relevance-decision' : 'all-previous-workspace-ids-present') : 'no-qualified-predecessor-snapshot-evidence',
        predecessorWorkspaceIds: Object.freeze(predecessorIds),
        missingPredecessorWorkspaceIds: Object.freeze(missingPredecessorIds),
        unchangedPredecessorWorkspaceIds: Object.freeze(identicalPredecessorIds),
        revisedPredecessorWorkspaceIds: Object.freeze(changedPredecessorIds),
        newWorkspaceIds: Object.freeze(newWorkspaceIds),
        boundary: 'This is a mechanical comparison of complete qualified Workspace snapshots by ID and archive SHA against the explicit carrier parent. Missing does not prove relevance; matching an ID does not prove semantic sufficiency, and an independent --new-root has no predecessor relation to compare. Review relevance before excluding a received Workspace.'
      }),
      predecessorMemberReview: projectPredecessorMemberReview(predecessorSnapshots, emittedSnapshots),
      workspaceContinuity: projectWorkspaceSnapshotContinuity(result.inspection),
      trigger: 'before-declaring-a-checkpoint-content-complete-or-delivering-for-independent-continuation',
      check: 'Assess the actual source Workspaces and ordinary files needed for the intended recovery scope using only this ZIP as the receiver material. Compare with carried snapshots; include required qualified missing material or disclose the affected limit. Distinguish local lineage findings from unresolved external recovery. This is a local assessment, not an additional independent recipient test or operator decision. A verified intermediate recovery point does not end feasible delegated work; an unfinished scope may be checkpointed without claiming final readiness.',
      manufactureOptions: 'For a pointerless Workspace carrier, use --package-parent-workspaces <id,...|all> to explicitly reuse complete qualified parent snapshots, or supply additional exact Workspace roots/targets via --workspace-roots. --package-parent establishes intended carrier lineage, not automatic source inclusion. Keep original snapshots immutable. Bounded parent representations cannot be promoted to complete snapshots.',
      boundary: 'Preflight, package inspection and roundtrip establish the packaged representation, not completeness against undeclared external dependencies. Do not infer missing dependencies or copy all parent Workspaces indiscriminately; user-approved scope, confidentiality, ownership and actual work relevance govern inclusion.'
    }),
    carrierProjection: Object.freeze({
      status: String(projection.status || 'unknown'),
      mode: String(projection.mode || ''),
      lineage: projection.lineage ? Object.freeze({ ...projection.lineage }) : null,
      workspaces: Object.freeze((projection.workspaces || []).map((workspace) => Object.freeze({ ...workspace }))),
      workspace: Object.freeze({ ...(projection.workspace || {}) }),
      selection: Object.freeze({ ...(projection.selection || {}) }),
      routes: routeSummary
    }),
    humanOutput: humanOutput ? Object.freeze({
      status: humanOutput.status,
      ...(humanOutput.filenamePortability ? { filenamePortability: humanOutput.filenamePortability } : {}),
      ...(humanOutput.destinationPortability ? { destinationPortability: humanOutput.destinationPortability } : {}),
      primary: humanOutput.primary,
      ...(humanOutput.extraExtension ? {extraExtension:humanOutput.extraExtension} : {}),
      normalInlineRouting: humanOutput.normalInlineRouting ? Object.freeze({ ...humanOutput.normalInlineRouting }) : null,
      sharedRouting: humanOutput.sharedRouting ? Object.freeze({ ...humanOutput.sharedRouting, routes: Object.freeze([...(humanOutput.sharedRouting.routes || [])].map((item) => Object.freeze({ ...item }))) }) : null,
      presentation: humanOutput.presentation ? Object.freeze({ ...humanOutput.presentation }) : null,
      normalEmissionBoundary: humanOutput.normalEmissionBoundary ? Object.freeze({ ...humanOutput.normalEmissionBoundary, allowed: Object.freeze([...(humanOutput.normalEmissionBoundary.allowed || [])]) }) : null,
      fallbackTransportText: humanOutput.fallbackTransportText ? Object.freeze({ ...humanOutput.fallbackTransportText, content: undefined }) : null
    }) : null,
    toolingBootstrap: result.toolingBootstrap || null,
    carrierLineage: result.carrierLineage || projection.lineage || null,
    carrierAllocation: result.carrierAllocation || result.manufacturingEvidence?.carrierAllocation || null,
    majorReadiness: result.majorReadiness || null,
    operationBoundary: result.operationBoundary ? Object.freeze({ ...result.operationBoundary }) : null,
    manufacturingEvidence: result.manufacturingEvidence || null,
    toolingBootstrapInspection: Object.freeze({
      schema: String(bootstrapInspection.schema || ''),
      status: String(bootstrapInspection.status || 'unknown'),
      delivery: String(bootstrapInspection.delivery || 'unknown'),
      counts: Object.freeze({ ...(bootstrapInspection.counts || {}) }),
      qualification: Object.freeze({ ...(bootstrapInspection.qualification || {}) })
    }),
    roundtripSummary: result.roundtrip ? Object.freeze({
      schema: String(result.roundtrip.schema || ''),
      status: String(result.roundtrip.status || 'unknown'),
      verification: Object.freeze({ ...(result.roundtrip.verification || {}) }),
      runtimeStatus: String(result.roundtrip.runtime?.status || '')
    }) : null,
    findings: Object.freeze((result.findings || []).map((finding) => Object.freeze({
      severity: String(finding.severity || ''),
      code: String(finding.code || ''),
      message: String(finding.message || '')
    }))),
    findingSummary: result.findingSummary || null,
    boundary: String(result.boundary || ''),
    writeReceipt: writeReceipt?.status ? writeReceipt : null,
    primaryOutput: writeReceipt?.status ? Object.freeze({ ...writeReceipt, projectedFilename: String(humanOutput?.primary?.filename || ''), selectedRoute: String(humanOutput?.primary?.workspaceRelativeHandoffPath || '') }) : null,
    ...(extraOutput ? {extraOutput} : {}),
    transportTextSidecar: transportTextReceipt
  });
}


function resolveHandoffOutputPath(flags = {}, projectedFilename = '') {
  const filename = String(projectedFilename || '').trim();
  if (!filename) throw new Error('portable.cli.handoff-carrier.output-filename.unresolved');
  if (flags.output) {
    const requested = path.resolve(String(flags.output));
    if (path.basename(requested) !== filename) throw new Error('portable.cli.handoff-carrier.output-filename.mismatch');
    return requested;
  }
  if (!flags['output-dir']) throw new Error('portable.cli.handoff-carrier.output-dir.required');
  return path.resolve(String(flags['output-dir']), filename);
}
function normalizeTransportTextFlag(value) {
  if (value === true) return true;
  if (value === false || value === undefined || value === null) return false;
  const text = String(value).trim();
  if (!text || text.toLocaleLowerCase() === 'false') return false;
  if (text.toLocaleLowerCase() === 'true') return true;
  return text;
}
async function writeTransportTextSidecar(humanOutput, packageTarget, flagValue) {
  const target = flagValue === true
    ? defaultSidecarPath(packageTarget)
    : path.resolve(String(flagValue));
  const content = String(humanOutput.fallbackTransportText?.content || '');
  return writeExactTransportBytes(target, Buffer.from(content, 'utf8'), {
    schema: 'tiinex.portable.handoff-transport-text-write.v1',
    authority: 'none',
    normalEmission: false
  });
}

async function assertCompatibleTransportDestination(target, bytes) {
  let info;
  try { info = await lstat(target); }
  catch (error) { if (error.code === 'ENOENT') return; throw error; }
  if (!info.isFile() || info.isSymbolicLink() || info.size !== bytes.byteLength || !Buffer.from(await readFile(target)).equals(Buffer.from(bytes))) {
    const error = new Error('portable.cli.handoff-carrier.output-existing-divergent');
    error.outputPath = target;
    throw error;
  }
}

async function writeExactTransportBytes(target, bytesValue, metadata = {}) {
  const bytes = Buffer.isBuffer(bytesValue)
    ? bytesValue
    : Buffer.from(bytesValue.buffer, bytesValue.byteOffset, bytesValue.byteLength);
  await mkdir(path.dirname(target), { recursive: true });
  try {
    await writeFile(target, bytes, { flag: 'wx' });
    return Object.freeze({
      schema: String(metadata.schema || 'tiinex.portable.transport-write.v1'),
      status: 'written',
      path: target,
      bytes: bytes.byteLength,
      sha256: sha256Hex(bytes),
      ...(metadata.packageId ? { packageId: String(metadata.packageId) } : {}),
      ...(metadata.authority !== undefined ? { authority: metadata.authority } : {}),
      ...(metadata.normalEmission !== undefined ? { normalEmission: metadata.normalEmission } : {}),
      boundary: Object.freeze({ localFilesystemWrite: true, exactPathOverwrite: false, remoteWrite: false, sourceMutation: false })
    });
  } catch (error) {
    if (String(error?.code || '') !== 'EEXIST') throw error;
  }
  const existing = await readFile(target);
  if (existing.length === bytes.length && existing.equals(bytes)) {
    return Object.freeze({
      schema: String(metadata.schema || 'tiinex.portable.transport-write.v1'),
      status: 'already-present-identical',
      path: target,
      bytes: bytes.byteLength,
      sha256: sha256Hex(bytes),
      ...(metadata.packageId ? { packageId: String(metadata.packageId) } : {}),
      ...(metadata.authority !== undefined ? { authority: metadata.authority } : {}),
      ...(metadata.normalEmission !== undefined ? { normalEmission: metadata.normalEmission } : {}),
      boundary: Object.freeze({ localFilesystemWrite: false, exactPathOverwrite: false, idempotentExistingBytes: true, remoteWrite: false, sourceMutation: false })
    });
  }
  const error = new Error('portable.cli.handoff-carrier.output-existing-divergent');
  error.code = 'portable.cli.handoff-carrier.output-existing-divergent';
  error.outputPath = target;
  throw error;
}
function defaultSidecarPath(packageTarget) {
  const suffix = '.handoff-package.zip';
  return packageTarget.toLowerCase().endsWith(suffix) ? `${packageTarget.slice(0, -suffix.length)}.transport.txt` : `${packageTarget}.transport.txt`;
}
async function readOptionalJson(file = '') { if (!file) return {}; return JSON.parse(await readFile(file, 'utf8')); }
function descriptorArray(value, key) { if (Array.isArray(value)) return value; if (Array.isArray(value?.[key])) return value[key]; return []; }
async function hasPackageJson(root = '.') {
  try { await access(path.join(path.resolve(String(root || '.')), 'package.json')); return true; }
  catch { return false; }
}

function splitFlag(value) { if (!value || value === true) return []; return String(value).split(',').map((item) => item.trim()).filter(Boolean); }


function selectCarrierProfile({ operator = null, inherited = null, runtime = null } = {}) {
  for (const [value, source] of [[operator, 'operator'], [inherited, 'inherited-package'], [runtime, 'runtime-profile']]) {
    const profile = normalizeHandoffCarrierProfile(value, { source });
    if (profile.state === 'qualified') return profile;
  }
  return normalizeHandoffCarrierProfile(null);
}

async function readGroundContinuationState(workspaceRoot = '.') {
  try { return JSON.parse(await readFile(path.join(path.resolve(String(workspaceRoot || '.')), '.tiinex', 'continuation.json'), 'utf8')); }
  catch { return {}; }
}
