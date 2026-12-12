import path from 'node:path';
import { enumerateNodeWorkspace } from './handoff.manufacture.enumeration.js';
import { buildToolingBootstrapTransportFiles } from './handoff.manufacture.bootstrap.js';
import { discoverDeclaredLocalTiinexContentSource } from './contentSource.discovery.js';
import { qualifyToolingRuntimeSourceAlignment } from './handoff.manufacture.runtimeSource.js';
import { inferWorkspaceTitle, normalizeAdditionalWorkspaceDescriptors, safeWorkspaceToken } from './handoff.manufacture.multiRoot.js';
import { normalizeWorkspaceScopes, normalizeWorkspaceTargetBindings, projectBoundedWorkspaceMaterialization } from './handoff.manufacture.scope.js';
import { preparePackageParentWorkspaceReuse, normalizePackageParentWorkspaceSelection } from './handoff.manufacture.packageParent.js';
import { normalizeHandoffCarrierLineage } from '../../handoff/carrierLineage.js';
import { normalizeHandoffCarrierProfile } from '../../handoff/carrierProfile.js';

export async function prepareNodeWorkspaceCarrierManufacturingInput(input = {}, options = {}) {
  const workspaceRoot = path.resolve(String(input.workspaceRoot || input.workspace || '.'));
  const workspaceId = safeWorkspaceToken(input.workspaceId || path.basename(workspaceRoot) || 'workspace');
  const requestedWorkspaceTitle = String(input.workspaceTitle || input.title || '').trim();
  const predecessorWorkspaceSnapshots = Object.freeze((input.predecessorWorkspaceSnapshots || []).map((item) => Object.freeze({ id: String(item.id || ''), sha256: String(item.sha256 || ''), ...(Array.isArray(item.entries) ? { entries: Object.freeze(item.entries.map(e => Object.freeze({ path: String(e.path), sha256: String(e.sha256) }))) } : {}) })).filter((item) => item.id));
  const additionalWorkspaceDescriptors = normalizeAdditionalWorkspaceDescriptors(input.additionalWorkspaces || input.workspaceRoots || input.workspaceDescriptors || []);
  const seen = new Set([workspaceId]);
  const descriptors = [{ id: workspaceId, root: workspaceRoot, title: requestedWorkspaceTitle, primary: true }, ...additionalWorkspaceDescriptors.map((descriptor) => {
    const id = safeWorkspaceToken(descriptor.id || descriptor.workspaceId || '');
    if (!descriptor.id && !descriptor.workspaceId) throw new Error('portable.workspace-carrier.additional-workspace.id.required');
    if (seen.has(id)) throw new Error(`portable.workspace-carrier.workspace-id.duplicate:${id}`);
    seen.add(id);
    const rootValue = descriptor.root || descriptor.workspaceRoot || descriptor.path;
    if (!rootValue) throw new Error(`portable.workspace-carrier.additional-workspace.root.required:${id}`);
    return { ...descriptor, id, root: path.resolve(String(rootValue)), title: String(descriptor.title || descriptor.name || descriptor.workspaceTitle || '').trim(), primary: false };
  })];

  const selection = normalizePackageParentWorkspaceSelection(input.packageParentWorkspaceIds || []);
  if (selection.mode !== 'none' && !input.packageParentBundle?.files?.length) throw new Error('portable.workspace-carrier.package-parent.required');
  const reuse = preparePackageParentWorkspaceReuse({
    bundle: selection.mode === 'none' && !Object.keys(input.packageParentWorkspaceAliases || {}).length ? null : input.packageParentBundle,
    currentWorkspaceIds: [...seen],
    parentPackagePath: input.packageParentPath,
    parentPackageSha256: input.packageParentSha256,
    workspaceIds: input.packageParentWorkspaceIds || [],
    workspaceAliases: input.packageParentWorkspaceAliases || {}
  });
  const enumerations = await Promise.all(descriptors.map(async (descriptor) => {
    const enumeration = await enumerateNodeWorkspace(descriptor.root, {
      workspaceId: descriptor.id,
      workspaceTitle: descriptor.title,
      sourceMetadata: descriptor.source || descriptor.sourceMetadata || {},
      excludeDirectories: descriptor.excludeDirectories || input.excludeDirectories || options.excludeDirectories,
      excludeRelativePaths: descriptor.excludeRelativePaths || input.excludeRelativePaths || options.excludeRelativePaths,
      maxFiles: descriptor.maxFiles || input.maxFiles || options.maxFiles
    });
    if (enumeration.status !== 'qualified-complete') throw new Error(`portable.workspace-carrier.workspace-enumeration.${descriptor.id}.${enumeration.status}`);
    const title = descriptor.title || inferWorkspaceTitle(enumeration) || descriptor.id;
    return Object.freeze({ descriptor, root: descriptor.root, materialization: Object.freeze({ ...enumeration.materialization, title }), evidence: enumeration.evidence });
  }));

  const localWorkspaceTargets = normalizeWorkspaceTargetBindings({
    primaryWorkspaceId: workspaceId,
    primaryTargetPath: input.workspaceTargetPath || input.workspaceArtifactPath || '',
    explicitBindings: input.workspaceTargets || input.workspaceTargetBindings || [],
    additionalWorkspaceDescriptors
  });
  const workspaceScopes = normalizeWorkspaceScopes(input.workspaceScopes || input.workspaceScopeBindings || []);
  for (const inherited of reuse.inherited) {
    if (workspaceScopes.has(inherited.id)) throw new Error(`portable.workspace-carrier.package-parent.workspace-scope-conflict:${inherited.id}`);
    if (localWorkspaceTargets.some(target => target.workspaceId === inherited.id)) throw new Error(`portable.workspace-carrier.package-parent.workspace-target-conflict:${inherited.id}`);
  }
  const workspaceTargets = Object.freeze([...localWorkspaceTargets, ...reuse.workspaceTargets]);
  const materializations = enumerations.map((item) => {
    const materialization = item.materialization;
    const scope = workspaceScopes.get(String(materialization.id || '')) || null;
    if (!scope || scope.coverage !== 'bounded') return materialization;
    const targets = workspaceTargets.filter((target) => String(target.workspaceId || '') === String(materialization.id || ''));
    if (targets.length !== 1) throw new Error(`portable.workspace-carrier.workspace-scope.target-${targets.length ? 'ambiguous' : 'required'}:${materialization.id}`);
    return projectBoundedWorkspaceMaterialization(materialization, scope, targets[0].path);
  });
  // Reuse is exact source carriage, not automatic bootstrap-content selection.
  materializations.push(...reuse.inherited.map(item => item.enumeration.materialization));
  const automaticWorkspaceContentSources = [];
  for (let index = 0; index < enumerations.length; index += 1) {
    const item = enumerations[index];
    const id = String(materializations[index]?.id || item.materialization?.id || item.descriptor?.id || '').trim();
    const source = await discoverDeclaredLocalTiinexContentSource({ root: item.root, kind: 'carried-workspace-declared-content-source', workspaceIds: id ? [id] : [] });
    if (source.status === 'ready') automaticWorkspaceContentSources.push(source);
  }
  const toolingBootstrap = await buildToolingBootstrapTransportFiles({
    delivery: input.toolingBootstrap || input.bootstrapDelivery || 'embedded',
    runtimeRoot: input.runtimeRoot || options.runtimeRoot,
    expected: input.expectedToolingBootstrap || null,
    maxFiles: input.bootstrapMaxFiles || options.bootstrapMaxFiles,
    contentSources: [
      ...(Array.isArray(input.contentSources) ? input.contentSources : []),
      ...automaticWorkspaceContentSources
    ],
    selectedWorkspaceMaterializations: materializations,
    compositionRoot: input.compositionRoot || options.compositionRoot,
    discoverInstalledContentSources: input.discoverInstalledContentSources === true || options.discoverInstalledContentSources === true
  });
  const runtimeSourceAlignment = await qualifyToolingRuntimeSourceAlignment({
    runtimeIdentity: toolingBootstrap.runtimeIdentity,
    localWorkspaces: enumerations.map((item, index) => Object.freeze({ id: materializations[index].id, root: item.root, materialization: item.materialization })),
    maxFiles: input.bootstrapMaxFiles || options.bootstrapMaxFiles
  });
  return Object.freeze({
    carrierMode: 'workspace',
    createdAt: String(input.createdAt || ''),
    workspaceMaterializations: Object.freeze(materializations),
    materialRepresentationWorkspaceIds: Object.freeze([...(input.materialRepresentationWorkspaceIds || input.genericMaterialWorkspaceIds || [])].map(String)),
    workspaceTargets,
    additionalTransportFiles: toolingBootstrap.files,
    carrierLineage: normalizeHandoffCarrierLineage(input.carrierLineage || null),
    carrierAllocation: input.carrierAllocation ? Object.freeze({ ...input.carrierAllocation }) : null,
    carrierProfile: normalizeHandoffCarrierProfile(input.carrierProfile || null),
    toolingBootstrap: toolingBootstrap.summary,
    manufacturingEvidence: Object.freeze({
      carrierAllocation: input.carrierAllocation ? Object.freeze({ ...input.carrierAllocation }) : null,
      predecessorWorkspaceSnapshots,
      workspaceEnumerations: Object.freeze([...enumerations.map((item) => Object.freeze({ id: item.materialization.id, root: item.root, evidence: item.evidence })), ...reuse.inherited.map(item => Object.freeze({ id: item.id, root: '', evidence: item.enumeration.evidence, provider: 'qualified-package-parent-workspace' }))]),
      packageParentWorkspaceReuse: Object.freeze({ state: reuse.state, selectionMode: reuse.selectionMode, requestedWorkspaceIds: reuse.requestedWorkspaceIds, inheritedWorkspaceIds: Object.freeze(reuse.inherited.map(item => item.id)), workspaceAliases: reuse.workspaceAliases, boundary: reuse.boundary }),
      toolingBootstrap: toolingBootstrap.summary, runtimeSourceAlignment
    }),
    verifyRoundtrip: input.verifyRoundtrip !== false
  });
}
