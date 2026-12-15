import { isZipTransportPath } from '../../handoff/carrierTransportFilename.js';
import { markPortableBootstrapCanonicalSource } from '../../providers/schema.bootstrap.provenance.js';
import { projectPortableSchemaRegistryMaterial } from '../../schema/registry.material.js';
import { readFile } from 'node:fs/promises';
import { sha256Hex } from '../../../../export/package.bytes.js';
import path from 'node:path';
import { loadNodePortableInput } from '../../input/node.input.js';
import { normalizePortableInput } from '../../input/portable.input.js';
import { prepareHandoffManufactureCliCommand } from './cli.handoff-manufacture.js';
import { prepareEditorAssistanceCliInput } from './cli.editor-assistance.js';
import { prepareOperatorBridgeCliInput } from './cli.operator-bridge.js';
import { groundInput } from './cli.ground-recovery.js';
import { prepareQualifyColdStartCommandInput } from './cli.cold-start-input.js';
import { reductionPreflightCliInput } from './cli.reduction-input.js';
import {land} from './cli.land.js';
import { OPERATIONS_WITHOUT_EXPLICIT_MATERIAL } from './cli.material-policy.js';
import { prepareSourceFrontierComparisonCliInput } from './cli.source-frontier-comparison.js';
import { prepareSourceFrontierReconciliationCliInput } from './cli.source-frontier-reconciliation.js';

export async function commandInput(parsed, runtime = {}) {
  const flags = parsed.flags;
  if (parsed.command === 'resolve-capabilities') return {
    input: {
      schemaId: flags.schema || parsed.positionals[0] || '',
      capability: flags.capability || parsed.positionals[1] || '',
      checksum: flags.checksum || ''
    },
    options: {}
  };
  if (parsed.command === 'inspect-creation-contract') return {
    input: { schemaId: flags.schema || parsed.positionals[0] || '', transitionType: flags.transition || 'create-artifact' },
    options: {}
  };
  if (parsed.command === 'form-field-help') return {
    input: { schemaId: flags.schema || parsed.positionals[0] || '', field: flags.field || '' },
    options: {}
  };
  if (parsed.command === 'restore-session') {
    const file = parsed.positionals[0] || flags.input;
    if (!file) throw new Error('portable.cli.session-file.required');
    return { input: JSON.parse(await readFile(file, 'utf8')), options: {} };
  }
  if (parsed.command === 'create-checkpoint') {
    const file = flags.session || parsed.positionals[0] || flags.input;
    if (!file) throw new Error('portable.cli.session-file.required');
    return {
      input: { session: JSON.parse(await readFile(file, 'utf8')), createdAt: flags['created-at'] || '' },
      options: {}
    };
  }
  if (parsed.command === 'restore-checkpoint') {
    const file = parsed.positionals[0] || flags.input;
    if (!file) throw new Error('portable.cli.checkpoint-file.required');
    return { input: JSON.parse(await readFile(file, 'utf8')), options: {} };
  }
  if (parsed.command === 'inspect-runtime-package') {
    const file = flags.bundle || parsed.positionals[0] || flags.input;
    if (!file) throw new Error('portable.cli.package-bundle.required');
    const value = JSON.parse(await readFile(file, 'utf8'));
    return { input: value.bundle || value, options: {} };
  }
  if (parsed.command === 'roundtrip-runtime-package' && (flags.bundle || (parsed.positionals[0] || '').toLowerCase().endsWith('.json'))) {
    const file = flags.bundle || parsed.positionals[0];
    const value = JSON.parse(await readFile(file, 'utf8'));
    return { input: { bundle: value.bundle || value }, options: {} };
  }
  if (parsed.command === 'process-live-turn' || parsed.command === 'read-live-lineage' || parsed.command === 'export-live-lineage') {
    const stateValue = await readOptionalJson(flags.state || parsed.positionals[0]);
    const updateValue = parsed.command === 'process-live-turn' ? await readOptionalJson(flags.turn || flags.update || parsed.positionals[1]) : {};
    const materialTargets = splitFlag(flags.material || flags.workspace);
    const material = await loadCliMaterial(materialTargets, runtime, flags);
    return {
      input: {
        ...material,
        ...updateValue,
        state: stateValue.state || stateValue.liveLineage || stateValue,
        artifactIds: splitFlag(flags.artifacts),
        ...(flags.assets ? { assets: await readOptionalJson(flags.assets) } : {}),
        requireInterleaved: Boolean(flags['require-interleaved'])
      },
      options: {}
    };
  }
  if (parsed.command === 'plan-durable-materialization') {
    const session = await readOptionalJson(flags.session || parsed.positionals[0]);
    const specsValue = await readOptionalJson(flags.specs || parsed.positionals[1]);
    return {
      input: {
        session: session.session || session,
        materializations: specsValue.materializations || specsValue.specs || (Array.isArray(specsValue) ? specsValue : [])
      },
      options: {}
    };
  }
  if (parsed.command === 'explain-findings' || parsed.command === 'repair-plan') {
    const file = parsed.positionals[0] || flags.input;
    if (!file) throw new Error('portable.cli.findings-file.required');
    return { input: JSON.parse(await readFile(file, 'utf8')), options: {} };
  }

  if (parsed.command === 'discover-tooling') {
    const host = await readOptionalJson(flags.host || flags.tools);
    return { input: host, options: {} };
  }

  if (parsed.command === 'describe-cold-start-ingress') return { input: { ingressKind: flags.ingress || flags.kind || parsed.positionals[0] || 'routed-handoff-package' }, options: {} };

  if (parsed.command === 'project-cold-start-host') {
    const host = await readOptionalJson(flags.host || flags.tools);
    return { input: { ...host, host, ingressKind: flags.ingress || flags.kind || parsed.positionals[0] || 'routed-handoff-package', toolingInvocationAvailable: Boolean(flags['tooling-invocation']) }, options: {} };
  }

  if (parsed.command === 'qualify-cold-start') return prepareQualifyColdStartCommandInput(parsed, flags);

  if (parsed.command === 'project-grounding-readiness') {
    const packagePath = String(flags.package || parsed.positionals[0] || flags.input || '').trim();
    if (!packagePath) throw new Error('portable.cli.ground.input.required');
    const copying = Boolean(flags.continue || flags['materialize-workspace'] || flags['workspace-output']);
    const packageSourceSha256 = copying ? sha256Hex(await readFile(packagePath)) : '';
    const material = await loadCliExplicitMaterial([packagePath], parsed.command, flags, { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] });
    if (copying && sha256Hex(await readFile(packagePath)) !== packageSourceSha256) throw Error('portable.cli.ground.carrier-bytes-changed');
    const { host, recoveryAcceptance } = await groundInput(flags, await readOptionalJson(flags.host || flags.tools));
    return {
      input: {
        ...material,
        bundle: material,
        route: flags.route || '',
        packageSourcePath: packagePath,
        packageSourceSha256,
        includeLegacyTopics: Boolean(flags['include-legacy-topics']),
        includeRequiredContext: flags['include-required-context'] || '',
        holderBinding: { roleLabel: flags['holder-role'] || '', holderId: flags['holder-id'] || '', assignmentMode: flags['holder-assignment-mode'] || '', sourceLocator: holderBindingCliSource(flags) },
        host,
        recoveryAcceptance
      },
      options: {}
    };
  }

  if (parsed.command === 'plan-host-action') {
    const host = await readOptionalJson(flags.host || flags.tools);
    const request = await readOptionalJson(flags.request);
    return {
      input: { ...host, host, action: flags.action || flags.capability || parsed.positionals[0] || '', request },
      options: { allowRemoteWrite: Boolean(flags['allow-remote-write']) }
    };
  }
  if (parsed.command === 'accept-host-receipt') {
    const plan = await readOptionalJson(flags.plan || parsed.positionals[0]);
    const receipt = await readOptionalJson(flags.receipt || parsed.positionals[1]);
    const prior = await readOptionalJson(flags.prior || flags.previous);
    return { input: { plan: plan.result || plan, receipt: receipt.result || receipt, priorAcceptance: prior.result || prior }, options: {} };
  }

  if (parsed.command === 'compare-source-frontiers') return prepareSourceFrontierComparisonCliInput(parsed, flags);
  if (parsed.command === 'audit-recovery-acceptance') {
    const basisPath = String(flags.basis || parsed.positionals[0] || '').trim();
    const candidatePath = String(flags.candidate || parsed.positionals[1] || '').trim();
    if (!basisPath || !candidatePath) throw new Error('portable.cli.recovery-acceptance.basis-candidate-required');
    const [basis, candidate, expectedValue] = await Promise.all([
      loadNodePortableInput([basisPath], { maxFiles: flags['max-carrier-files'] || 10000, maxTextBytes: flags['max-text-bytes'] || 16 * 1024 * 1024 }),
      loadNodePortableInput([candidatePath], { maxFiles: flags['max-carrier-files'] || 10000, maxTextBytes: flags['max-text-bytes'] || 16 * 1024 * 1024 }),
      readOptionalJson(flags['expected-removals'])
    ]);
    return { input: { basis, candidate, workspaceIds: splitFlag(flags.workspaces || flags['workspace-ids']), expectedRemovals: expectedValue.expectedRemovals || expectedValue || {} }, options: {} };
  }
  if (parsed.command === 'prove-source-reconciliation') {
    const dispositions = await readOptionalJson(flags.dispositions || flags['disposition-file']);
    return prepareSourceFrontierReconciliationCliInput(flags, dispositions);
  }

  if (parsed.command === 'project-handoff-carrier-major-frontier') {
    const value = await readOptionalJson(flags.candidates || flags.frontier || parsed.positionals[0]);
    return { input: { prefix: flags.prefix || value.prefix || '', candidates: value.candidates || (Array.isArray(value) ? value : []) }, options: {} };
  }

  if (parsed.command === 'project-handoff-carrier-major-allocation') {
    const value = await readOptionalJson(flags.existing || flags.names || '');
    return { input: {
      prefix: flags.prefix || value.prefix || '',
      parentFilename: flags['parent-filename'] || flags.parentFilename || '',
      existingFilenames: value.existingFilenames || value.names || (Array.isArray(value) ? value : [])
    }, options: {} };
  }

  if (parsed.command === 'project-handoff-carrier-transport-name') {
    const value = await readOptionalJson(flags.existing || flags.names || '');
    return { input: {
      mode: flags.mode || 'continuation',
      parentFilename: flags['parent-filename'] || flags.parentFilename || flags.filename || parsed.positionals[0] || '',
      ordinal: flags.ordinal || 1,
      existingFilenames: value.existingFilenames || value.names || (Array.isArray(value) ? value : [])
    }, options: {} };
  }

  if (parsed.command === 'project-handoff-carrier-output-collision') {
    const value = await readOptionalJson(flags.existing || flags.names || parsed.positionals[0]);
    return { input: { filename: flags.filename || flags.base || value.filename || '', existingFilenames: value.existingFilenames || value.names || (Array.isArray(value) ? value : []) }, options: {} };
  }

  if (parsed.command === 'project-lineage-relation-neighborhood' && (flags['workspace-roots'] || flags.roots)) {
    const rootsValue = await readOptionalJson(flags['workspace-roots'] || flags.roots);
    const descriptors = normalizeWorkspaceRootDescriptors(rootsValue);
    const records = [];
    const findings = [];
    for (const descriptor of descriptors) {
      const loaded = await loadNodePortableInput([descriptor.root], { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] });
      const normalized = normalizePortableInput(loaded);
      records.push(...normalized.records.map((record) => ({ ...record, workspaceId: descriptor.id })));
      findings.push(...(normalized.findings || []));
    }
    const currentnessValue = await readOptionalJson(flags.currentness || flags.facts);
    return { input: {
      records,
      findings,
      focus: splitFlag(flags.focus || flags.target || flags['controlling-artifact']),
      representationCoverage: flags.coverage || 'unknown',
      depth: flags.depth || 1,
      currentness: currentnessValue.currentness || currentnessValue.facts?.currentness || (Array.isArray(currentnessValue) ? currentnessValue : [])
    }, options: {} };
  }

  if (parsed.command === 'project-transport-completion') {
    const packagePath = String(flags.package || parsed.positionals[0] || '').trim();
    if (!packagePath) throw new Error('portable.cli.transport-completion.package-required');
    const material = await loadNodePortableInput([packagePath], { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] });
    const primaryRole = await readOptionalJson(flags['primary-role'] || flags.role);
    const participants = await readOptionalJson(flags.participants);
    return { input: {
      bundle: material, filename: path.basename(packagePath),
      contentSources: runtime.contentSources || [],
      route: flags.route || flags.pointer || '',
      independentEntry: flags['independent-entry'] === true || flags['independent-entry'] === 'true',
      entryId: flags.entry || flags['entry-id'] || flags.mode || '',
      targetEntryId: flags.target || flags.where || flags['target-entry-id'] || '',
      customInstruction: flags['custom-instruction'] || '',
      primaryRole: primaryRole.primaryRole || primaryRole.role || primaryRole || null,
      participants: participants.participants || (Array.isArray(participants) ? participants : [])
    }, options: {} };
  }
  if (parsed.command === 'project-workspace-party-catalog') {
    const request = await readOptionalJson(flags.request);
    if (!flags.request || !Array.isArray(request.localSources) || !Array.isArray(request.carrierSources)) throw new Error('portable.cli.workspace-party-catalog.request-required');
    const localMaterials = [];
    const carrierMaterials = [];
    for (const source of request.carrierSources) {
      const packagePath = String(source.packagePath || '').trim();
      if (!packagePath || (source.workspaceIds !== undefined && !Array.isArray(source.workspaceIds))) throw new Error('portable.cli.workspace-party-catalog.carrier-source-invalid');
      carrierMaterials.push({ packagePath, workspaceIds: source.workspaceIds, bundle: await loadNodePortableInput([packagePath], { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] }) });
    }
    for (const source of request.localSources) {
      const root = String(source.root || '').trim();
      if (!root) throw new Error('portable.cli.workspace-party-catalog.local-source-invalid');
      localMaterials.push({ root: path.resolve(root), workspaceId: source.workspaceId, material: await loadNodePortableInput([root], { includePathPrefixes: ['.topics'], maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] }) });
    }
    return { input: { localMaterials, carrierMaterials, includeEndpoints: request.includeEndpoints === true }, options: {} };
  }

  if (parsed.command === 'project-workspace-carrier-entry') {
    const packagePath = String(flags.package || parsed.positionals[0] || '').trim();
    if (!packagePath) throw new Error('portable.cli.workspace-entry.package-required');
    const material = await loadNodePortableInput([packagePath], { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] });
    const primaryRole = await readOptionalJson(flags['primary-role'] || flags.role);
    const participants = await readOptionalJson(flags.participants);
    return { input: {
      bundle: material,
      contentSources: runtime.contentSources || [],
      packageSourcePath: packagePath,
      mode: flags.mode || flags.entry || flags['entry-id'] || '',
      targetEntryId: flags.target || flags.where || flags['target-entry'] || flags['target-entry-id'] || '',
      route: flags.route || flags.pointer || '',
      independentEntry: flags['independent-entry'] === true || flags['independent-entry'] === 'true',
      filename: path.basename(packagePath),
      customInstruction: flags['custom-instruction'] || flags.instruction || '',
      primaryRole: primaryRole.primaryRole || primaryRole.role || primaryRole || null,
      participants: participants.participants || (Array.isArray(participants) ? participants : [])
    }, options: {} };
  }

  if (parsed.command === 'manufacture-handoff-package' || parsed.command === 'project-handoff-participants') {
    return prepareHandoffManufactureCliCommand(parsed, runtime);
  }
  if (parsed.command === 'describe-checkpoint-gate') return { input: { profile: flags.profile || parsed.positionals[0] || 'source-clean' }, options: {} };
  if (parsed.command === 'qualify-checkpoint') {
    const file = flags.receipt || flags.report || parsed.positionals[0] || flags.input;
    if (!file) throw new Error('portable.cli.checkpoint-qualification-file.required');
    const value = JSON.parse(await readFile(file, 'utf8'));
    return { input: value.qualificationInput || value.input || value, options: {} };
  }

  // An exact self-contained Core projection request is an independently
  // runnable portable tool, not a VS Code-only wrapper or material loader.
  if (parsed.command === 'project-lineage-maintenance' && (flags.request || flags.plan)) {
    const request = await readOptionalJson(flags.request || flags.plan);
    return { input: request.request || request, options: {} };
  }
  const explicitTargets = parsed.positionals.length ? parsed.positionals : flags.input ? [flags.input] : [];
  const schemaAwareOperations = new Set(['resolve-schema-material', 'resolve-schema-chain-material', 'describe-schema-chain', 'make-writer-brief', 'schema-guide', 'read-schema-section', 'plan-artifact', 'prepare-materialization', 'create-local-artifact-set', 'create-local-draft', 'update-local-draft', 'validate-draft', 'stage-draft', 'materialize-durable-findings', 'process-live-turn', 'export-live-lineage']);
  const schemaAware = schemaAwareOperations.has(parsed.command);
  const defaultSchemaTargets = schemaAware ? normalizeRuntimePaths(runtime.defaultSchemaMaterialPaths) : [];
  const schemaTargets = defaultSchemaTargets.filter((target) => !explicitTargets.includes(target));
  const registrySchemaMaterial = schemaAware ? projectPortableSchemaRegistryMaterial() : emptyMaterial();
  if (!explicitTargets.length && !schemaTargets.length && !(registrySchemaMaterial.files || []).length && !OPERATIONS_WITHOUT_EXPLICIT_MATERIAL.has(parsed.command)) throw new Error('portable.cli.input.required');
  const loadOptions = { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] };
  const explicitMaterial = explicitTargets.length ? await loadCliExplicitMaterial(explicitTargets, parsed.command, flags, loadOptions) : emptyMaterial();
  const defaultSchemaMaterial = schemaTargets.length ? decorateDefaultSchemaMaterial(await loadNodePortableInput(schemaTargets, loadOptions), runtime.defaultSchemaSource) : registrySchemaMaterial;
  const material = mergeLoadedMaterial(explicitMaterial, defaultSchemaMaterial);
  if (parsed.command === 'project-transition-catalog' || parsed.command === 'project-transition-neighborhood') return {
    input: {
      ...material,
      outputSchemaId: flags['output-schema'] || flags.schema || '',
      inputSchemaId: flags['input-schema'] || '',
      includeNative: !flags['no-native'],
    },
    options: {}
  };
  if (parsed.command === 'project-handoff-carrier-output') return {
    input: { ...material, route: flags.route || '', collisionInstance: flags['collision-instance'] || 1, filename: explicitTargets[0] ? path.basename(explicitTargets[0]) : '' },
    options: {}
  };
  if(parsed.command==='project-workspace-landing')return land(flags,material,readOptionalJson,splitFlag);
  if (parsed.command === 'project-asset-relocation') {
    const requestPath = String(flags.request || flags.plan || parsed.positionals[0] || '').trim();
    if (!requestPath) throw new Error('portable.cli.asset-relocation.request-required');
    const value = await readOptionalJson(requestPath);
    return { input: value.request || value, options: {} };
  }
  if (parsed.command === 'project-lineage-maintenance') {
    const request = await readOptionalJson(flags.request || flags.plan);
    const operation = request.operation || {
      kind: flags.kind || flags.operation || '',
      workspaceId: flags['workspace-id'] || '',
      selectedPaths: splitFlag(flags.selected || flags['selected-paths']),
      targetDirectory: flags['target-directory'] || flags.directory || '',
      orderedPaths: splitFlag(flags.ordered || flags['insert-paths']),
      targetPath: flags['target-path'] || ''
    };
    return { input: { ...material, ...request, representationCoverage: request.representationCoverage || request.coverage || flags.coverage || 'unknown', operation }, options: {} };
  }
  if (parsed.command === 'qualify-lineage-directory') return { input: { ...material, workspaceId: flags['workspace-id'] || '', directory: flags.directory || flags['target-directory'] || '', representationCoverage: flags.coverage || 'unknown' }, options: {} };
  if (parsed.command === 'qualify-lineage-workspace') return { input: { ...material, workspaceId: flags['workspace-id'] || '', representationCoverage: flags.coverage || 'unknown' }, options: {} };
  if (parsed.command === 'project-lineage-relation-neighborhood') {
    const currentnessValue = await readOptionalJson(flags.currentness || flags.facts);
    return { input: {
      ...material,
      focus: splitFlag(flags.focus || flags.target || flags['controlling-artifact']),
      representationCoverage: flags.coverage || 'unknown',
      depth: flags.depth || 1,
      currentness: currentnessValue.currentness || currentnessValue.facts?.currentness || (Array.isArray(currentnessValue) ? currentnessValue : [])
    }, options: {} };
  }
  if (parsed.command === 'project-authoring-parent') return { input: { ...material, reference: flags.reference || '', publishedReference: flags['published-reference'] || flags['parent-reference'] || '' }, options: {} };
  const operatorBridgeInput = await prepareOperatorBridgeCliInput(parsed.command, material, flags, readOptionalJson);
  if (operatorBridgeInput) return operatorBridgeInput;
  if (parsed.command === 'project-editor-assistance') return prepareEditorAssistanceCliInput(material, flags);
  const options = {
    startId: flags.start || '',
    direction: flags.direction || 'ancestors',
    maxDepth: flags.depth || 3,
    includeMarkdown: Boolean(flags['include-markdown']),
    includeSchemaMarkdown: flags['no-schema-markdown'] ? false : true
  };
  const host = await readOptionalJson(flags.host);
  const schemaCache = await readOptionalJson(flags.cache);
  if (parsed.command === 'ground-cold-consumer') {
    const interaction = await readOptionalJson(flags.interaction);
    const participantsValue = await readOptionalJson(flags.participants);
    const contributionsValue = await readOptionalJson(flags.contributions);
    const roleMaterialPath = String(flags['role-material'] || '').trim();
    const roleMaterials = roleMaterialPath ? [{ path: roleMaterialPath, markdown: await readFile(roleMaterialPath, 'utf8') }] : [];
    return {
      input: {
        ...material,
        bundle: material,
        host,
        ingressKind: flags.ingress || flags.kind || 'routed-handoff-package',
        route: flags.route || '',
        interaction: interaction.interaction || interaction,
        participants: participantsValue.participants || (Array.isArray(participantsValue) ? participantsValue : []),
        contributions: contributionsValue.contributions || (Array.isArray(contributionsValue) ? contributionsValue : []),
        currentContributionId: flags['current-contribution'] || '',
        roleMaterials,
        toolingAvailable: flags['tooling-unavailable'] ? false : true
      },
      options
    };
  }
  if (parsed.command === 'prepare-task') return {
    input: {
      ...material,
      host,
      schemaCache,
      task: flags.task || flags.intent || 'inspect',
      schemaId: flags.schema || '',
      query: flags.query || '',
      assetPath: flags.asset || '',
      path: flags.path || '',
      markdown: flags.draft ? (draftFromMaterial(material, flags.draft).markdown) : '',
      values: await readOptionalJson(flags.values),
      inputs: await readOptionalJson(flags.values)
    },
    options
  };
  if (parsed.command === 'materialize-durable-findings') {
    const session = await readOptionalJson(flags.session);
    const specsValue = await readOptionalJson(flags.specs);
    return {
      input: {
        ...material,
        session: session.session || session,
        materializations: specsValue.materializations || specsValue.specs || (Array.isArray(specsValue) ? specsValue : [])
      },
      options
    };
  }
  if (parsed.command === 'build-runtime-package' || parsed.command === 'roundtrip-runtime-package') {
    const session = await readOptionalJson(flags.session);
    const stagedValue = await readOptionalJson(flags.staged);
    return {
      input: {
        ...material,
        session: session.session || session,
        stagedArtifacts: stagedValue.stagedArtifacts || (Array.isArray(stagedValue) ? stagedValue : []),
        title: flags.title || '',
        workspaceId: flags['workspace-id'] || '',
        allowBlocked: Boolean(flags['allow-blocked']),
        includeDegraded: flags['exclude-degraded'] ? false : true
      },
      options
    };
  }
  if (parsed.command === 'list-material-providers') return {
    input: { ...material, host, schemaCache },
    options
  };
  if (parsed.command === 'resolve-schema-material') return {
    input: { ...material, host, schemaCache, schemaId: flags.schema || parsed.positionals[0] || '', repository: flags.repository || runtime.defaultSchemaProviderSource?.repository || '', ref: flags.ref || runtime.defaultSchemaProviderSource?.ref || '', sourceProfile: runtime.defaultSchemaProviderSource || null },
    options
  };
  if (parsed.command === 'resolve-schema-chain-material') return {
    input: { ...material, host, schemaCache, schemaId: flags.schema || parsed.positionals[0] || '', repository: flags.repository || runtime.defaultSchemaProviderSource?.repository || '', ref: flags.ref || runtime.defaultSchemaProviderSource?.ref || '', sourceProfile: runtime.defaultSchemaProviderSource || null, maxDepth: flags.depth || 16 },
    options
  };
  if (parsed.command === 'make-writer-brief') return {
    input: { ...material, schemaId: flags.schema || '', transitionType: flags.transition || 'create-artifact' },
    options
  };
  if (parsed.command === 'describe-schema-chain') return {
    input: { ...material, schemaId: flags.schema || parsed.positionals[0] || '' },
    options
  };
  if (parsed.command === 'schema-guide') return {
    input: { ...material, schemaId: flags.schema || '', task: flags.task || 'read', detail: flags.detail || 'compact' },
    options
  };
  if (parsed.command === 'read-schema-section') return {
    input: { ...material, schemaId: flags.schema || '', sections: splitFlag(flags.section || flags.sections) },
    options: { ...options, maxChars: flags['max-chars'] || 12000 }
  };
  if (parsed.command === 'plan-artifact') return {
    input: { ...material, schemaId: flags.schema || '', task: flags.task || 'create', detail: flags.detail || 'compact', inputs: await readOptionalJson(flags.values) },
    options
  };
  if (parsed.command === 'prepare-materialization' || parsed.command === 'create-local-artifact-set') {
    const proposalDocument = await readOptionalJson(flags.proposals || flags.plan);
    const proposals = proposalDocument.proposals || proposalDocument.proposal || (Array.isArray(proposalDocument) ? proposalDocument : []);
    return { input: { ...material, proposals }, options };
  }
  if (parsed.command === 'create-local-draft') return {
    input: {
      ...material,
      schemaId: flags.schema || '',
      transitionType: flags.transition || 'create-artifact',
      path: flags.path || '',
      ...(Object.prototype.hasOwnProperty.call(flags, 'title') ? { title: flags.title } : {}),
      ...(Object.prototype.hasOwnProperty.call(flags, 'summary') ? { summary: flags.summary } : {}),
      ...(Object.prototype.hasOwnProperty.call(flags, 'why') ? { why: flags.why } : {}),
      ...(Object.prototype.hasOwnProperty.call(flags, 'authors') ? { authors: flags.authors } : {}),
      ...(Object.prototype.hasOwnProperty.call(flags, 'created-at') ? { createdAt: flags['created-at'] } : {}),
      schemaReferences: await readOptionalJson(flags.references || flags['schema-references']),
      values: await readOptionalJson(flags.values),
      sections: await readOptionalJson(flags.sections),
      parent: await readOptionalJson(flags.parent),
      allowIncomplete: Boolean(flags['allow-incomplete'])
    },
    options
  };
  if (parsed.command === 'update-local-draft') {
    const draft = draftFromMaterial(material, flags.draft || '');
    const replacementPath = String(flags.replacement || '').trim();
    if (!replacementPath) throw new Error('portable.cli.replacement-file.required');
    return {
      input: {
        ...material,
        draft: { ...draft, schemaId: flags.schema || draft.schemaId || '', sourceMode: 'local-portable-draft', source: null },
        replacementMarkdown: await readFile(replacementPath, 'utf8'),
        allowInvalid: Boolean(flags['allow-invalid']),
        allowSchemaChange: Boolean(flags['allow-schema-change']),
        allowContinuityChange: Boolean(flags['allow-continuity-change'])
      },
      options
    };
  }
  if (parsed.command === 'delete-local-draft') {
    const draft = draftFromMaterial(material, flags.draft || '');
    return {
      input: {
        draft: { ...draft, schemaId: flags.schema || draft.schemaId || '', sourceMode: 'local-portable-draft', source: null },
        confirmId: flags.confirm || '',
        reason: flags.reason || ''
      },
      options
    };
  }
  if (parsed.command === 'stage-draft') {
    const draft = draftFromMaterial(material, flags.draft || '');
    return { input: { ...material, draft: { ...draft, schemaId: flags.schema || draft.schemaId || '', sourceMode: 'local-portable-draft', source: null }, allowInvalid: Boolean(flags['allow-invalid']) }, options };
  }
  if (parsed.command === 'inspect-assets') return { input: material, options };
  if (parsed.command === 'prepare-asset-analysis') return {
    input: { ...material, assetPath: flags.asset || flags.path || '', host },
    options
  };
  if (parsed.command === 'validate-draft') {
    const draft = draftFromMaterial(material, flags.draft || '');
    return { input: { ...material, ...draft, schemaId: flags.schema || draft.schemaId || '' }, options };
  }
  if (parsed.command === 'project-lifecycle-readiness') {
    const value = await readOptionalJson(flags.facts);
    const facts = value.facts || value;
    return { input: { ...material, facts, controllingTask: flags['controlling-task'] || flags.task || value.controllingTask || '', workObligations: value.workObligations || facts.workObligations || [] }, options };
  }
  if (parsed.command === 'reduction-preflight') return reductionPreflightCliInput({ material, flags, options, readOptionalJson, splitFlag });
  if (parsed.command === 'search-lineage') return {
    input: {
      ...material,
      query: flags.query || '',
      scope: flags.scope || '',
      startId: flags.start || '',
      maxDepth: flags.depth || 16,
      filters: {
        schemaIds: splitFlag(flags.schema),
        parentSchemaIds: splitFlag(flags['parent-schema']),
        sourceModes: splitFlag(flags.source),
        paths: splitFlag(flags.path),
        relation: flags.relation || '',
        hasIntegrity: flags.integrity,
        hasContinuityContext: flags.continuity,
        findingSeverities: splitFlag(flags.finding),
        qualification: splitFlag(flags.qualification),
        searchFields: splitFlag(flags.fields),
        limit: flags.limit,
        offset: flags.offset,
        snippetChars: flags['snippet-chars']
      }
    },
    options
  };
  return { input: material, options };
}

const LEGACY_TOPICS_GROUNDING_COMMANDS = new Set(['inspect', 'audit', 'project-operating-overview', 'project-grounding-readiness', 'resolve-lineage', 'search-lineage', 'prepare-task']);

async function loadCliExplicitMaterial(targets = [], command = '', flags = {}, loadOptions = {}) {
  const loaded = [];
  loadOptions = {...loadOptions, carrierObservations: new Map()};
  for (const target of targets) {
    loaded.push(await loadNodePortableInput([target], cliGroundingLoadOptions(target, command, flags, loadOptions)));
  }
  return loaded.reduce((material, next) => mergeLoadedMaterial(material, next), emptyMaterial());
}

function cliGroundingLoadOptions(target = '', command = '', flags = {}, loadOptions = {}) {
  const normalizedCommand = String(command || '');
  if (['project-operator-context', 'project-handoff-endpoints', 'project-workspace-session-roles', 'project-workspace-package-sources'].includes(normalizedCommand)) {
    return { ...loadOptions, includePathPrefixes: ['.topics'] };
  }
  if (!LEGACY_TOPICS_GROUNDING_COMMANDS.has(normalizedCommand)) return loadOptions;
  if (Boolean(flags['include-legacy-topics'])) return loadOptions;
  const normalized = path.resolve(String(target || '')).replace(/\\/g, '/');
  if (isZipTransportPath(normalized)) return loadOptions;
  if (/(?:^|\/)\.topics\/development(?:\/|$)/.test(normalized)) return loadOptions;
  const prefix = normalized.endsWith('/.topics') ? 'development' : '.topics/development';
  return { ...loadOptions, excludePathPrefixes: [prefix] };
}

async function loadCliMaterial(targets = [], runtime = {}, flags = {}) {
  const explicitTargets = normalizeRuntimePaths(targets);
  const schemaTargets = normalizeRuntimePaths(runtime.defaultSchemaMaterialPaths).filter((target) => !explicitTargets.includes(target));
  const loadOptions = { maxFiles: flags['max-files'], maxTextBytes: flags['max-text-bytes'] };
  const explicitMaterial = explicitTargets.length ? await loadNodePortableInput(explicitTargets, loadOptions) : emptyMaterial();
  const defaultSchemaMaterial = schemaTargets.length ? decorateDefaultSchemaMaterial(await loadNodePortableInput(schemaTargets, loadOptions), runtime.defaultSchemaSource) : projectPortableSchemaRegistryMaterial();
  return mergeLoadedMaterial(explicitMaterial, defaultSchemaMaterial);
}

async function readOptionalJson(file = '') {
  if (!file) return {};
  return JSON.parse(await readFile(file, 'utf8'));
}


function draftFromMaterial(material = {}, preferredPath = '') {
  const files = Array.isArray(material.files) ? material.files : [];
  const preferred = preferredPath ? files.find((file) => file.path === preferredPath || file.path.endsWith(preferredPath)) : null;
  const candidate = preferred || files.find((file) => !String(file.path || '').toLowerCase().endsWith('.schema.md') && typeof file.content === 'string') || files.find((file) => typeof file.content === 'string');
  if (!candidate) throw new Error('portable.cli.draft.required');
  return { path: candidate.path || 'draft.md', markdown: candidate.content || candidate.markdown || '', schemaId: '' };
}

function emptyMaterial() {
  return { files: [], findings: [], sourceMode: 'portable-node-local' };
}

function decorateDefaultSchemaMaterial(material = {}, source = {}) {
  const repository = String(source.repository || '');
  const commit = String(source.commit || source.ref || '');
  const sourcePathPrefix = String(source.sourcePathPrefix || '.topics/.schemas').replace(/\/$/, '');
  return {
    ...material,
    files: (material.files || []).map((file) => ({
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
    }))
  };
}

function mergeLoadedMaterial(primary = {}, secondary = {}) {
  return {
    files: [...(primary.files || []), ...(secondary.files || [])],
    findings: [...(primary.findings || []), ...(secondary.findings || [])],
    sourceMode: primary.files?.length ? primary.sourceMode : secondary.sourceMode || 'portable-node-local'
  };
}

function normalizeRuntimePaths(value) { const paths = Array.isArray(value) ? value : value ? [value] : []; return paths.map((entry) => String(entry || '').trim()).filter(Boolean); }
function holderBindingCliSource(flags = {}) {
  const fields = [];
  if (Object.prototype.hasOwnProperty.call(flags, 'holder-role')) fields.push('--holder-role');
  if (Object.prototype.hasOwnProperty.call(flags, 'holder-id')) fields.push('--holder-id');
  if (Object.prototype.hasOwnProperty.call(flags, 'holder-assignment-mode')) fields.push('--holder-assignment-mode');
  return fields.length ? `cli:${fields.join(',')}` : '';
}


function normalizeWorkspaceRootDescriptors(value = {}) {
  const raw = value.workspaces || value.workspaceRoots || value.roots || value;
  if (Array.isArray(raw)) return raw.map((item) => ({ id: String(item?.id || item?.workspaceId || '').trim(), root: String(item?.root || item?.path || '').trim() })).filter((item) => item.id && item.root);
  if (!raw || typeof raw !== 'object') return [];
  return Object.entries(raw).map(([id, root]) => ({ id: String(id || '').trim(), root: String(root?.root || root?.path || root || '').trim() })).filter((item) => item.id && item.root);
}

function splitFlag(value) { return !value || value === true ? [] : String(value).split(',').map((item) => item.trim()).filter(Boolean); }
