import { assertPortableOutputPath } from '../../../../workspaces/path.portability.js';
import path from 'node:path';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { preparePortableWorkspaceInitialization } from '../../workspace/workspace.initialize.js';
import { inspectNodeWorkspaceSourceIdentity } from '../node/workspace.sourceSelection.js';
import { schemaMarkdown } from '../../../../schemas/registry.js';
import { schemaReferenceAuthorityForRegisteredSchema } from '../../../../schemas/creation.schemaReferences.js';
import { projectPortableCliOperation } from './cli.invocation.js';
import { resolveTargetMethod, targetMethodArgs } from './cli.target-method.js';

export async function runCommonWorkspaceInitCli(parsed = {}, runtime = {}) {
  const root = path.resolve(String(parsed.positionals?.[0] || '').trim() || '.');
  const flags = parsed.flags || {};
  const targetMethod = resolveTargetMethod(parsed,runtime);
  const targetArgs = targetMethodArgs(targetMethod,flags,{manufacture:true});
  const schemaMaterialPath = String(flags['schema-material'] || '').trim();
  const explicitSchemaTarget = String(flags['schema-target'] || '').trim();
  const bundledWorkspaceSchema = !schemaMaterialPath && !explicitSchemaTarget
    ? String(schemaMarkdown('tiinex.workspace.v1') || '')
    : '';
  const workspaceSchemaMarkdown = schemaMaterialPath ? await readFile(path.resolve(schemaMaterialPath), 'utf8') : bundledWorkspaceSchema;
  const schemaTarget = explicitSchemaTarget || (!schemaMaterialPath ? String(schemaReferenceAuthorityForRegisteredSchema('tiinex.workspace.v1')?.preferredTarget || '').trim() : '');
  const explicitRepository = String(flags.repository || '').trim();
  const source = explicitRepository
    ? Object.freeze({ repository: explicitRepository, ref: String(flags.ref || '').trim(), sourceKind: String(flags['source-kind'] || '').trim(), rootPath: String(flags['root-path'] || '.').trim(), gitState: 'operator-supplied' })
    : await inspectNodeWorkspaceSourceIdentity(root);
  const inferredLabel = path.basename(root) || 'workspace';
  const result = preparePortableWorkspaceInitialization({
    title: String(flags.title || flags['workspace-title'] || inferredLabel).trim(),
    workspaceId: String(flags['workspace-id'] || inferredLabel).trim(),
    repository: source.repository,
    ref: String(flags.ref || source.ref || '').trim(),
    sourceKind: String(flags['source-kind'] || source.sourceKind || '').trim(),
    rootPath: String(flags['root-path'] || source.rootPath || '.').trim(),
    authors: String(flags.authors || '').trim(),
    schemaTarget,
    schemaMarkdown: workspaceSchemaMarkdown,
    sameRepositorySchema: flags['same-repository-schema'] === true
  });
  if (result.status !== 'ready') return Object.freeze({ ...result, root, sourceDetection: source });
  const target = path.resolve(root, ...String(result.path).split('/'));
  const rel = path.relative(root, target);
  if (!rel || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw new Error('portable.workspace-init.target-outside-root');
  assertPortableOutputPath(result.path,{absolutePath:target});
  try { await access(target); throw new Error(`portable.workspace-init.target-exists:${result.path}`); }
  catch (error) { if (String(error?.message || '').startsWith('portable.workspace-init.target-exists:')) throw error; }
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, result.markdown, { encoding: 'utf8', flag: 'wx' });
  const checkpointArgs = [root, '--carrier-mode', 'workspace', '--workspace-id', result.workspaceId, '--workspace-target', result.path, '--output-dir', '<output-directory>', ...targetArgs];
  const nextOperations = Object.freeze({
    state: 'local-workspace-descriptor-written',
    ...(targetMethod ? {targetMethod} : {}),
    workspaceBinding: Object.freeze({ root, id: result.workspaceId, workspaceTargetPath: result.path }),
    ...projectWorkspaceAuthoringNavigation(root, runtime, result.workspaceId),
    reviewDeliverable: projectPortableCliOperation(runtime, 'review-deliverable', ['--artifact', '<actual-reusable-file>', '--workspace', root, '--workspace-id', result.workspaceId]),
    checkpointIndependent: projectPortableCliOperation(runtime, 'handoff', [...checkpointArgs, '--new-root']),
    checkpointContinue: projectPortableCliOperation(runtime, 'handoff', [...checkpointArgs, '--package-parent', '<intended-predecessor-carrier>', '--package-parent-workspaces', '<qualified-ids-or-all>']),
    receiptBindings: Object.freeze({
      authorPreflight: Object.freeze({ requiredStatus: 'qualified-preflight', expectedAbsolutePath: 'artifact.absolutePath', parentPath: 'artifact.parentPath', next: 'After checking owner, destination and Parent, use creationContinuation.apply for the exact allocation (even if assets are added first). For existing body edits use revisionContinuation, not a new allocation.' }),
      checkpoint: Object.freeze({ requiredStatus: 'ready', requiredWriteStatus: 'written', defaultPrimaryPath: 'transport.primary.path', defaultWriteStatus: 'transport.primary.status', fullPrimaryPath: 'primaryOutput.path', fullWriteStatus: 'primaryOutput.status', ...(targetMethod ? {extraOutputPath:'transport.extraOutput.path',extraOutputLabel:targetMethod.handoff.linkLabel,fullExtraOutputPath:'extraOutput.path'} : {}), boundary: 'Use the actual output path from the receipt, never reconstruct a filename. Verify recovery and expose exact bytes through the host before asserting delivery.' })
    }),
    boundary: 'Templates bind the just-written Workspace, not a work assignment. Substitute real values; choose qualified Parent or --no-parent for genuinely independent work, review preflight before authoring, and choose independent or continuing carrier intent explicitly. No artifact, checkpoint or delivery was performed by initialization.'
  });
  return Object.freeze({ ...result, root, sourceDetection: source, writeReceipt: Object.freeze({ path: target, workspaceRelativePath: result.path, bytes: Buffer.byteLength(result.markdown, 'utf8') }), nextOperations });
}

// These are alternatives at the actual local working root, not an inferred
// Task assignment or an automatic decision about a semantic Parent.
export function projectWorkspaceAuthoringNavigation(root, runtime = {}, workspaceId = '<actual-workspace-id>') {
  const creation = ['--schema', '<applicable-schema-id>', '--directory', '<semantic-directory>', '--body', '<substantive-body-file>'];
  return Object.freeze({
    searchExisting: projectPortableCliOperation(runtime, 'search-lineage', [root, '--query', '<knowledge-query>', '--fields', 'title,summary,path,body', '--limit', '12', '--compact']),
    discoverWorkStructure: projectPortableCliOperation(runtime, 'catalog', ['--brief', '--json', '--query', 'workspace work root']),
    compareWorkSchemas: projectPortableCliOperation(runtime, 'catalog', ['--view', 'schemas', '--schema-ids', 'tiinex.topic.v1,tiinex.task.v1', '--json']),
    schemaGuide: projectPortableCliOperation(runtime, 'schema-guide', ['--schema', '<applicable-schema-id>', '--task', 'create', '--brief']),
    authorPreflight: projectPortableCliOperation(runtime, 'author', [root, ...creation, '--no-parent', '--preflight']),
    continueAuthoring: projectPortableCliOperation(runtime, 'author', [root, ...creation, '--parent', '<qualified-parent-relative-path>', '--preflight']),
    reviseExisting: projectPortableCliOperation(runtime, 'author', [root, '--path', '<existing-artifact-relative-path>', '--body', '<revised-body-file>', '--overwrite', '--preflight']),
    consolidateRedundant: projectPortableCliOperation(runtime, 'maintain', [root, '--remove', '<redundant-trace-path>', '--keep', '<retained-owner-path>', '--preflight']),
    maintainLocalClosure: projectPortableCliOperation(runtime, 'maintain', [root, '--request', '<local-change-set.json>', '--preflight']),
    retireWorkLineage: projectPortableCliOperation(runtime, 'reduction-preflight', [root, '--retire-lineage', '<finished-lineage-root>', '--recovery-carrier', '<exact-source-carrier.zip>', '--workspace-id', workspaceId]),
    authoringBoundary: 'For existing local work, searchExisting searches current loaded local bytes; avoid repeatedly searching/materializing an earlier carrier when the local copy is the intended working set. Exact historical reads still require their source binding. Choose by actual semantic ownership: authorPreflight is an independent new unit, continueAuthoring develops a real qualified Parent, and reviseExisting maintains an existing body without changing metadata or the working continuation. For consolidation or coordinated corrections use consolidateRedundant or maintainLocalClosure; preserve intended value without a mandatory Reduction. For valuable but obsolete detail, retireWorkLineage projects actual historical closure for Reduction. Use the preflight receipt’s exact continuation, not another allocation. Work structure and schema comparison are discovery, not mandatory new Task/Topic creation; an adequate existing owner wins. No authority or semantic decision is inferred.'
  });
}
