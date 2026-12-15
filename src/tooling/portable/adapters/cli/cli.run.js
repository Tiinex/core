import { assertPortableOutputPath } from '../../../../workspaces/path.portability.js';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { listPortableOperations, runPortableOperation } from '../../operation.catalog.js';
import { writePortableRuntimePackageZip } from '../../output/node.zip.js';
import { materializeCliArtifactSetResult, materializeCliLocalDraftResult } from './cli.local-output.js';
import { portableCliHelpText } from './cli.help.js';
import { materializeHandoffManufactureCliOutput } from './cli.handoff-manufacture.js';
import { commandInput } from './cli.command-input.js';
import { continueGroundWithHostResult } from './cli.ground-recovery.js';
import { groundContinuationOperationInput, materializeGroundWorkspaceCliOutput } from './cli.ground-materialize.js';
import { runCommonAuthorCli } from './cli.common-author.js';
import { runCommonMaintainCli } from './cli.maintain.js';
import { runCarrierReductionPreflightCli } from './cli.reduction-carrier.js';
import { runPrepareReturnCli } from './cli.prepare-return.js';
import { runQualifyReturnCli } from './cli.qualify-return.js';
import { runCommonWorkspaceInitCli, projectWorkspaceAuthoringNavigation } from './cli.workspace-init.js';
import { runDeliverableContinuityReviewCli } from './cli.deliverable-review.js';
import { projectCommonCliDefaultOutput } from './cli.common-output.js';
import { runSchemasCli } from './cli.schemas.js';
import { runVersionCli, formatVersionHuman } from './cli.version.js';
import { runCatalogCli, formatCatalogHuman, readCatalogContent } from './cli.catalog.js';
import { runScaffoldPlanCli } from './cli.scaffold-plan.js';
import { runLineageMaintenanceApplyCli, runLineageMaintenanceRecoveryCli } from './cli.lineage-maintenance.js';
import { inspectPortableAssetRelocationWorkspace } from '../node/asset.relocation.inspect.js';
import { inspectPortableScopedMoveWorkspace } from '../node/lineage.scoped-move.inspect.js';
import { qualifyCrossWorkspacePublication } from '../../lineage/lineage.crossWorkspacePublication.js';
import { inspectNodeCrossWorkspaceGitSource } from '../node/lineage.gitSource.inspect.js';
import { inspectPortableCrossWorkspaceContinuity, recheckPortableCrossWorkspaceContinuity } from '../node/lineage.crossWorkspace.inspect.js';
import { inspectPortableHistoricalSchemaSource } from '../../schema/schema.historicalSource.inspect.js';
import { projectPortableAuthoringParent } from '../../editor/authoring.parent.js';
import { inspectPortableCrossWorkspaceStandaloneTransfer, applyPortableCrossWorkspaceStandaloneTransfer, recoverPortableCrossWorkspaceTransfer } from '../node/lineage.crossWorkspace.transfer.js';
import {inspectPortableCrossWorkspaceAssetBundle,applyPortableCrossWorkspaceAssetBundle,recoverPortableCrossWorkspaceAssetBundle} from '../node/lineage.crossWorkspace.bundle.js';
import {inspectPortableCrossWorkspaceClosedGraph} from '../node/lineage.crossWorkspace.graphBundle.js';
import { readFile as readNodeFile } from 'node:fs/promises';
import { runGitCommitProvenanceCli } from './cli.git-commit-provenance.js';
import { runPortableAgentRoleSyncNode } from '../node/agent.roleSync.node.js';
import { discoverCarrierFrontier, materializeCarriedMember } from '../node/carrierFrontier.discovery.js';
import { materializeCarriedWorkspace } from '../node/carriedWorkspace.materialize.js';
import { projectPortableCliOperation } from './cli.invocation.js';
import { projectTargetMethodRead, resolveTargetMethod, targetMethodArgs } from './cli.target-method.js';
import { projectDecisionGuidance, withDecisionGuidance, decisionGuidanceOperationSupported } from './cli.decision-guidance.js';

function projectSearchContinuation(result, runtime) {
  if (result?.view !== 'search' || result.status === 'blocked') return result;
  if (result.mode === 'paired-independent-carriers') {
    // Shared presentation metadata is identical on both independent reads.
    // Keep every source's status, exact source binding, counts, hits, findings
    // and pagination; omit only repeated invariant presentation fields.
    const first = result.sources[0];
    const sources = result.sources.map(source => {
      const {schema,view,scope,query,boundaries,...side} = projectSearchContinuation(source,runtime);
      return side;
    });
    return { ...result, scope:first.scope, boundaries:first.boundaries, sources };
  }
  const source = result.sourceBinding;
  if (!source?.carrier) return result;
  const filter = result.feed.filter;
  const args = [source.carrier, '--view','search','--query',result.query,'--scope',result.scope,'--limit',String(result.feed.limit)];
  if (filter.workspace) args.push('--workspace',filter.workspace);
  if (filter.kind) args.push('--kind',filter.kind);
  // Retain exact argv only. A CLI rendering, identical runtime projection and
  // invocation for each action would cost more context without adding safety.
  const action = (args) => ({ invocation:projectPortableCliOperation(runtime,'discover-carrier-frontier',args).invocation });
  return { ...result, nextOperations: {
    focus: action([source.carrier,'--view','focus','--focus','<candidate.focusArg>','--read-content','--expected-sha256','<candidate.sha256>','--expected-archive-sha256','<selected-source-workspace.archiveSha256>']),
    nextPage: result.feed.nextCursor ? action([...args,'--cursor',result.feed.nextCursor,'--brief']) : null,
    boundary:'Use this exact source and its matching candidate/Workspace digest. A page from one source is not a page of the other.'
  }};
}

// A blocked request is not a successful empty inventory. Offer only an
// explicit retry of the simple wrong-view query, retaining the actual source
// arguments and compatible selectors. Never execute it or drop a cursor,
// exact-read guard, Process selector, or other substantive request to repair
// a mixed invocation. The corrected operation independently requalifies.
function projectDiscoveryQueryRecovery(result, parsed, runtime) {
  if (result?.status !== 'blocked' || result.reason !== 'query-requires-members-view') return result;
  const f = parsed.flags;
  if ((f.view && !['frontier','inventory'].includes(f.view)) ||
      ['cursor','focus','depth','read-content','process-topology','context-source','full','expected-sha256','expected-archive-sha256'].some(k => f[k] !== undefined)) return result;
  const carrier = String(parsed.positionals[0] || f.carrier || '').trim();
  const query = String(f.query || '').trim();
  if (!carrier || !query) return result;
  if (f['compare-carrier'] !== undefined && (!String(f['compare-carrier']).trim() || path.resolve(carrier) === path.resolve(String(f['compare-carrier']).trim()))) return result;
  if (f.limit !== undefined && (!Number.isSafeInteger(Number(f.limit)) || Number(f.limit) < 1 || Number(f.limit) > 100)) return result;
  const common = [path.resolve(carrier)];
  const selectors = [];
  for (const k of ['scope','workspace','limit']) if (f[k] !== undefined) selectors.push('--'+k, f[k]);
  const alternatives = {};
  const make = (view, extra=[]) => ({ invocation:projectPortableCliOperation(runtime,'discover-carrier-frontier', [...common,'--view',view,'--query',query,...selectors,...extra,'--brief',...(f.compact ? ['--compact'] : [])]).invocation });
  // Reuse the same lexical input boundary; punctuation-only ordinary path
  // filters remain possible. A typed kind or second carrier cannot be
  // represented by the ordinary member view, so do not suggest dropping it.
  if (query.length <= 256 && /[a-z0-9]/i.test(query.normalize('NFKD').replace(/[\u0300-\u036f]/g,''))) {
    const extra = [];
    if (f.kind !== undefined) extra.push('--kind',f.kind);
    if (f['compare-carrier'] !== undefined) extra.push('--compare-carrier',path.resolve(String(f['compare-carrier']).trim()));
    alternatives.typedText = make('search',extra);
  }
  if (f.kind === undefined && f['compare-carrier'] === undefined) alternatives.ordinaryPaths = make('members');
  if (!Object.keys(alternatives).length) return result;
  return {...result, recovery:{state:'unexecuted-choice', alternatives,
    boundary:'Original operation remains blocked. Choose typedText for typed artifact text, ordinaryPaths for ordinary carried file paths. Each retry independently validates the same supplied carrier and selectors; neither source qualification nor semantic intent has been inferred. Without explicit scope, typedText defaults to topics and ordinaryPaths to all. Execute the chosen invocation argv, not both automatically.'}};
}

// A reader who reaches a qualified inventory should not need to look back
// through orientation or reconstruct the older broad exact-read command.
// This is an additive CLI presentation, not an inventory or search change.
function projectInventoryContinuation(result, parsed, runtime) {
  if (!['ready','ready-with-bounded-lineage-findings'].includes(result?.status) ||
      !['frontier','inventory','members'].includes(result.view) || parsed.flags.focus || parsed.flags['compare-carrier'] || parsed.flags['process-topology']) return result;
  const carrier = path.resolve(String(parsed.positionals[0] || parsed.flags.carrier).trim());
  const f = parsed.flags;
  const action = args => ({invocation:projectPortableCliOperation(runtime,'discover-carrier-frontier',[carrier,...args]).invocation});
  const focusArgs = ['--view','focus','--focus','<candidate.focusArg>','--read-content'];
  if (f.workspace) focusArgs.push('--workspace',f.workspace);
  if (result.view === 'members') focusArgs.push('--expected-sha256','<candidate.sha256>');
  const searchArgs = ['--view','search','--query','<text>','--brief'];
  for (const k of ['workspace','scope','kind']) if (f[k] !== undefined) searchArgs.push('--'+k,f[k]);
  return {...result,nextOperations:{
    ...(result.candidates?.length ? {focus:action(focusArgs)} : {}),
    ...(result.view !== 'members' ? {typedText:action(searchArgs)} : {}),
    boundary:'Use a selected candidate from this receipt. Focus independently requalifies the same carrier path; ordinary member reads also bind the reported member digest. Typed inventory is not a byte-version binding; use search candidate member and archive digests when exact prior-version binding is required. Search is lexical and does not infer a semantic owner or authority.'
  }};
}

// A blocked whole read is not a blocked work goal. Project exact safe
// alternatives, bound to the same member AND archive; no implicit extraction.
function projectReadContinuation(result, parsed, runtime) {
  const member = result.exactMember;
  const page = result.sourceRead?.range;
  if (!member && !page) return result;
  const carrier = path.resolve(String(parsed.positionals[0] || parsed.flags.carrier));
  const focus = member?.focusArg || result.sourceRead.focusArg;
  const digest = member?.sha256 || result.sourceRead.sha256;
  const archive = member?.archiveSha256 || result.sourceRead.archiveSha256;
  if (!digest || !archive) return result;
  const bind = ['--expected-sha256',digest,'--expected-archive-sha256',archive];
  const read = (offset,bytes) => projectPortableCliOperation(runtime,'discover-carrier-frontier',[carrier,'--view','focus','--focus',focus,'--read-content','--read-offset',offset,'--read-bytes',bytes,...bind]);
  const nextOperations = {
    ...(result.reason === 'read-content-too-large' && result.losslessText ? { readFirstPage: read(0,16384) } : {}),
    ...(result.headingNavigation?.headings?.length ? { readAtHeading: read('<heading.startByte>',16384) } : {}),
    ...(page?.nextOffset != null ? { readNextPage: read(page.nextOffset,page.requestedBytes) } : {}),
    materializeExactMember: projectPortableCliOperation(runtime,'materialize-carried-member',[carrier,'--focus',focus,'--output','<new-local-file>',...bind]),
    boundary: 'Read only the relevant exact ranges, or explicitly copy the entire member to a new local file if needed. Partial pages do not establish full content coverage. No semantic currentness, new Workspace, operator decision or automatic write is implied.'
  };
  return {...result,nextOperations};
}

export function portableCliRuntimeContentRoots(argv = process.argv.slice(2)) {
  const parsed = parseArgs(argv);
  const value = parsed.flags['content-sources'] || parsed.flags['content-roots'] || '';
  return Object.freeze(String(value || '').split(',').map((item) => item.trim()).filter(Boolean));
}

export async function runPortableCli(argv = process.argv.slice(2), io = console, runtime = {}) {
  const parsed = parseArgs(argv);
  if (!parsed.command || parsed.command === 'help' || parsed.flags.help) {
    io.log(portableCliHelpText(runtime, parsed.flags.help ? parsed.surfaceCommand : ''));
    return 0;
  }
  if (Object.hasOwn(parsed.flags, 'decision-preview')) {
    // Explicit no-action branch: never execute the underlying write or package
    // operation even when the requested projection cannot be recovered.
    if (parsed.flags['decision-preview'] !== true || !decisionGuidanceOperationSupported(parsed.command)) {
      writeJson(io, { schema: 'tiinex.portable.decision-guidance.v1', state: 'unavailable', reason: 'invalid-preview-operation-or-flag', readOnly: true });
      return 2;
    }
    const guidance = await projectDecisionGuidance(parsed, runtime, 'before');
    writeJson(io, { ...(guidance || { schema: 'tiinex.portable.decision-guidance.v1', operation: parsed.command, phase: 'before', state: 'not-selected' }), readOnly: true, operationPerformed: false }, parsed.flags.compact !== true);
    return guidance?.state === 'projected' ? 0 : 2;
  }
  if (parsed.command === 'operations') {
    writeJson(io, listPortableOperations(), parsed.flags.compact !== true);
    return 0;
  }
  if (parsed.command === 'agent-role-sync') {
    try {
      const result=await runPortableAgentRoleSyncNode({
        workspace:parsed.flags.workspace || parsed.positionals[0],
        roleFile:parsed.flags.role,
        target:parsed.flags.target,
        mode:parsed.flags.mode || 'plan',
        approved:parsed.flags.approved===true,
        expectedAfterSha256:parsed.flags['expected-after-sha256'] || ''
      });
      writeJson(io,result,parsed.flags.compact!==true);
      return result.status==='ready'?0:2;
    } catch(error) {
      io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)})); return 1;
    }
  }
  if (parsed.command === 'materialize-carried-member') {
    const allowed = new Set(['focus','output','expected-sha256','expected-archive-sha256','compact']);
    if (parsed.positionals.length !== 1 || parsed.repeatedFlags.length || Object.keys(parsed.flags).some(k => !allowed.has(k)) || ['focus','output'].some(k => typeof parsed.flags[k] !== 'string') || (['expected-sha256','expected-archive-sha256'].some(key => parsed.flags[key] !== undefined && typeof parsed.flags[key] !== 'string')) || (parsed.flags.compact !== undefined && parsed.flags.compact !== true)) {
      writeJson(io, { schema: 'tiinex.portable.carried-member-materialization.v1', status: 'blocked', reason: 'cli-arguments-invalid' });
      return 2;
    }
    try {
      const result = await materializeCarriedMember({ carrier: parsed.positionals[0], focus: parsed.flags.focus, output: parsed.flags.output, expectedSha256: parsed.flags['expected-sha256'], expectedArchiveSha256: parsed.flags['expected-archive-sha256'] });
      writeJson(io, result, parsed.flags.compact !== true);
      return result.status === 'ready' ? 0 : 2;
    } catch (error) {
      io.error(JSON.stringify({ schema: 'tiinex.portable.cli.error.v1', command: parsed.command, error: String(error?.message || error) }));
      return 1;
    }
  }
  if (parsed.command === 'materialize-carried-workspace') {
    const allowed = new Set(['workspace','output','expected-archive-sha256','compact','target-method','content-sources','content-roots']);
    if (parsed.positionals.length !== 1 || parsed.repeatedFlags.length || Object.keys(parsed.flags).some(k => !allowed.has(k)) || ['workspace','output'].some(k => typeof parsed.flags[k] !== 'string') || (parsed.flags['expected-archive-sha256'] !== undefined && typeof parsed.flags['expected-archive-sha256'] !== 'string') || (parsed.flags.compact !== undefined && parsed.flags.compact !== true)) {
      writeJson(io, { schema: 'tiinex.portable.carried-workspace-materialization.v1', status: 'blocked', reason: 'cli-arguments-invalid' });
      return 2;
    }
    try {
      const targetMethod = resolveTargetMethod(parsed,runtime);
      const targetArgs = targetMethodArgs(targetMethod,parsed.flags,{manufacture:true});
      const result = await materializeCarriedWorkspace({ carrier: parsed.positionals[0], workspace: parsed.flags.workspace, output: parsed.flags.output, expectedArchiveSha256: parsed.flags['expected-archive-sha256'] });
      const output = result.status === 'ready' ? { ...result, nextOperations: {
        ...(targetMethod ? {targetMethod} : {}),
        ...projectWorkspaceAuthoringNavigation(result.output.path, runtime, result.output.workspaceId),
        continueSameCarrier: projectPortableCliOperation(runtime, 'handoff', [result.output.path,'--carrier-mode','workspace','--package-parent',result.source.carrier,'--package-parent-workspaces','all','--workspace-id',result.output.workspaceId,'--workspace-target',result.output.workspaceTarget,'--output-dir','<new-output-dir>',...targetArgs]),
        independentRoot: projectPortableCliOperation(runtime, 'handoff', [result.output.path,'--carrier-mode','workspace','--new-root','--workspace-id',result.output.workspaceId,'--workspace-target',result.output.workspaceTarget,'--output-dir','<new-output-dir>',...targetArgs]),
        boundary: 'Explicit alternative carrier intents only. Before choosing same-carrier continuation, verify that the predecessor path still has the recorded carrierSha256 and that the full predecessor working set is appropriate. A local copy does not select parentage, establish authority, or require producing a carrier when read-only work suffices.'
      }} : result;
      writeJson(io, output, parsed.flags.compact !== true);
      return result.status === 'ready' ? 0 : 2;
    } catch (error) {
      io.error(JSON.stringify({ schema: 'tiinex.portable.cli.error.v1', command: parsed.command, error: String(error?.message || error) }));
      return 1;
    }
  }
  if (parsed.command === 'discover-carrier-frontier') {
    try {
      const allowedFlags = new Set(['carrier','scope','limit','focus','compare-carrier','full','compact','cursor','kind','workspace','depth','view','brief','read-content','process-topology','context-source','query','expected-sha256','expected-archive-sha256','read-offset','read-bytes']);
      const unexpected = Object.keys(parsed.flags).filter((key) => !allowedFlags.has(key));
      if (unexpected.length || parsed.positionals.length > 1 || parsed.repeatedFlags.length || (parsed.positionals.length && parsed.flags.carrier !== undefined) ||
          ['full','compact','brief','read-content','process-topology'].some((key) => parsed.flags[key] !== undefined && parsed.flags[key] !== true) ||
          ['carrier','scope','limit','focus','compare-carrier','cursor','kind','workspace','depth','view','context-source','query','expected-sha256','expected-archive-sha256','read-offset','read-bytes'].some((key) => parsed.flags[key] === true)) {
        const result = { schema: 'tiinex.portable.carrier-frontier-discovery.v1', status: 'blocked',
          reason: 'cli-arguments-invalid', unexpectedFlags: unexpected,
          detail: 'Unknown flags, extra positionals, missing flag values and invalid boolean flag values are rejected.' };
        writeJson(io, result, parsed.flags.compact !== true);
        return 2;
      }
      const result = await discoverCarrierFrontier({ carrier: parsed.positionals[0] || parsed.flags.carrier, scope: parsed.flags.scope, limit: parsed.flags.limit, focus: parsed.flags.focus, compareCarrier: parsed.flags['compare-carrier'], cursor: parsed.flags.cursor, workspace: parsed.flags.workspace, kind: parsed.flags.kind, depth: parsed.flags.depth, view: parsed.flags.view, query: parsed.flags.query, brief: parsed.flags.brief === true, readContent: parsed.flags['read-content'] === true, processTopology: parsed.flags['process-topology'] === true, contextSource: parsed.flags['context-source'], expectedSha256: parsed.flags['expected-sha256'], expectedArchiveSha256: parsed.flags['expected-archive-sha256'], readOffset: parsed.flags['read-offset'], readBytes: parsed.flags['read-bytes'], full: parsed.flags.full === true });
      const projected = projectReadContinuation(projectInventoryContinuation(projectSearchContinuation(projectDiscoveryQueryRecovery(result, parsed, runtime), runtime), parsed, runtime), parsed, runtime);
      writeJson(io, projected, parsed.flags.compact !== true);
      return result.status === 'blocked' ? 2 : 0;
    } catch (error) {
      io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));
      return 1;
    }
  }
  if (parsed.command === 'inspect-agent-capabilities') {
    const query = String(parsed.flags.query || '');
    const result = await runPortableOperation('inspect-agent-capabilities', { query });
    writeJson(io, result, parsed.flags.compact !== true);
    return result.status === 'blocked' ? 2 : 0;
  }
  if (parsed.command === 'version') {
    try {
      const result = await runVersionCli(parsed, runtime);
      if (parsed.flags.json) writeJson(io, result, parsed.flags.compact !== true);
      else io.log(formatVersionHuman(result, { tree: parsed.flags.tree === true }));
      return 0;
    } catch (error) {
      io.error(JSON.stringify({ schema: 'tiinex.portable.cli.error.v1', error: String(error?.message || error), command: parsed.command }, null, 2));
      return 1;
    }
  }
  if (['plan-cross-workspace-closed-graph','apply-cross-workspace-closed-graph','recover-cross-workspace-closed-graph'].includes(parsed.command)) {
    try {
      const requestPath=String(parsed.flags.request || parsed.flags.plan || parsed.positionals[0] || '');
      if(!requestPath)throw new Error('portable.cli.closed-graph.request-required');
      const value=JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result=parsed.command==='plan-cross-workspace-closed-graph'
        ?await inspectPortableCrossWorkspaceClosedGraph(value.request||value)
        :parsed.command==='apply-cross-workspace-closed-graph'
        ?await applyPortableCrossWorkspaceAssetBundle(value.plan||value)
        :await recoverPortableCrossWorkspaceAssetBundle({...value.request||value,allowCurrentProcess:false});
      writeJson(io,result,parsed.flags.compact!==true);
      return result.status==='ready'?0:2;
    }catch(error){io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1;}
  }
  if (['plan-cross-workspace-assets','apply-cross-workspace-assets','recover-cross-workspace-assets'].includes(parsed.command)) {
    try {
      const requestPath=String(parsed.flags.request || parsed.flags.plan || parsed.positionals[0] || '');
      if(!requestPath)throw new Error('portable.cli.cross-workspace-assets.request-required');
      const value=JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result=parsed.command==='plan-cross-workspace-assets'
        ? await inspectPortableCrossWorkspaceAssetBundle(value.request||value)
        : parsed.command==='apply-cross-workspace-assets'
        ? await applyPortableCrossWorkspaceAssetBundle(value.plan||value)
        : await recoverPortableCrossWorkspaceAssetBundle({...value.request||value,allowCurrentProcess:false});
      writeJson(io,result,parsed.flags.compact!==true);
      return result.status==='ready'?0:2;
    }catch(error){io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1;}
  }
  if (['plan-cross-workspace-standalone','apply-cross-workspace-standalone','recover-cross-workspace-standalone'].includes(parsed.command)) {
    try {
      const requestPath=String(parsed.flags.request || parsed.flags.plan || parsed.positionals[0] || '');
      if(!requestPath)throw new Error('portable.cli.cross-workspace-transfer.request-required');
      const value=JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result=parsed.command==='plan-cross-workspace-standalone'
        ? await inspectPortableCrossWorkspaceStandaloneTransfer(value.request||value)
        : parsed.command==='apply-cross-workspace-standalone'
        ? await applyPortableCrossWorkspaceStandaloneTransfer(value.plan||value)
        : await recoverPortableCrossWorkspaceTransfer({...value.request||value,allowCurrentProcess:false});
      writeJson(io,result,parsed.flags.compact!==true);
      return result.status==='ready'?0:2;
    }catch(error){io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1;}
  }
  if (parsed.command === 'recheck-cross-workspace-continuity') {
    try {
      const requestPath=String(parsed.flags.request || parsed.positionals[0] || '');
      if(!requestPath)throw new Error('portable.cli.cross-workspace-recheck.request-required');
      const value=JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result=await recheckPortableCrossWorkspaceContinuity(value.request||value);
      writeJson(io,result,parsed.flags.compact!==true);
      return result.status==='ready'?0:2;
    }catch(error){io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1;}
  }
  if (parsed.command === 'qualify-historical-evidence-parent') {
    try {
      const requestPath=String(parsed.flags.request || parsed.positionals[0] || '');
      if(!requestPath)throw new Error('portable.cli.historical-parent.request-required');
      const value=JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result=projectPortableAuthoringParent(value.request||value);
      writeJson(io,result,parsed.flags.compact!==true);
      return result.status==='ready'?0:2;
    }catch(error){io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1;}
  }
  if (parsed.command === 'inspect-historical-schema-source') {
    try {
      const requestPath=String(parsed.flags.request || parsed.positionals[0] || '');
      if(!requestPath)throw new Error('portable.cli.historical-schema.inspect-request-required');
      const value=JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result=inspectPortableHistoricalSchemaSource(value.request||value);
      writeJson(io,result,parsed.flags.compact!==true);
      return ['byte-equivalent','historical-distinct','historical-uncompared'].includes(result.status)?0:2;
    }catch(error){io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1;}
  }
  if (parsed.command === 'inspect-cross-workspace-continuity') {
    try {
      const requestPath=String(parsed.flags.request || parsed.positionals[0] || '');
      if(!requestPath)throw new Error('portable.cli.cross-workspace-continuity.request-required');
      const value=JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result=await inspectPortableCrossWorkspaceContinuity(value.request||value);
      writeJson(io,result,parsed.flags.compact!==true);
      return result.executable===true?0:2;
    }catch(error){io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1;}
  }
  if (parsed.command === 'inspect-cross-workspace-git-source') {
    try {
      const requestPath=String(parsed.flags.request || parsed.positionals[0] || '');
      if(!requestPath)throw new Error('portable.cli.git-source.request-required');
      const value=JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result=await inspectNodeCrossWorkspaceGitSource(value.request||value);
      writeJson(io,result,parsed.flags.compact!==true);
      return result.status==='candidate'?0:2;
    }catch(error){io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1;}
  }
  if (parsed.command === 'qualify-cross-workspace-publication') {
    try {
      const requestPath=String(parsed.flags.request || parsed.positionals[0] || '');
      if(!requestPath)throw new Error('portable.cli.cross-workspace-publication.request-required');
      const value=JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result=qualifyCrossWorkspacePublication(value.request||value);
      writeJson(io,result,parsed.flags.compact!==true);
      return result.status==='qualified'?0:2;
    }catch(error){io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1;}
  }
  if (parsed.command === 'inspect-scoped-move-workspace') {
    try {
      const requestPath=String(parsed.flags.request || parsed.positionals[0] || '');
      if(!requestPath)throw new Error('portable.cli.scoped-move.inspect-request-required');
      const value=JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result=await inspectPortableScopedMoveWorkspace(value.request||value);
      writeJson(io,result,parsed.flags.compact!==true);
      return result.status==='ready'?0:2;
    }catch(error){io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1;}
  }
  if (parsed.command === 'inspect-asset-relocation-workspace') {
    try {
      const requestPath = String(parsed.flags.request || parsed.positionals[0] || '');
      if (!requestPath) throw new Error('portable.cli.asset-relocation.inspect-request-required');
      const value = JSON.parse(await readNodeFile(path.resolve(requestPath),'utf8'));
      const result = await inspectPortableAssetRelocationWorkspace(value.request || value);
      writeJson(io,result,parsed.flags.compact !== true);
      return result.status === 'ready' ? 0 : 2;
    }catch(error){ io.error(JSON.stringify({schema:'tiinex.portable.cli.error.v1',command:parsed.command,error:String(error?.message||error)}));return 1; }
  }
  if (parsed.command === 'apply-lineage-maintenance') return runLineageMaintenanceApplyCli(parsed, io);
  if (parsed.command === 'project-git-commit-provenance') return runGitCommitProvenanceCli(parsed, io);
  if (parsed.command === 'recover-lineage-maintenance') return runLineageMaintenanceRecoveryCli(parsed, io);
  if (parsed.command === 'read-content') {
    try {
      const sources = (runtime.contentSources || []).filter((source) => source?.status === 'ready');
      const sectionRead = Object.hasOwn(parsed.flags,'section') || Object.hasOwn(parsed.flags,'expected-sha256');
      if (sectionRead && (parsed.positionals.length || parsed.repeatedFlags.length || Object.keys(parsed.flags).some(k => !['source','path','section','expected-sha256','compact','content-sources','content-roots'].includes(k)) || typeof parsed.flags.source !== 'string' || typeof parsed.flags.path !== 'string' || !/^[a-f0-9]{64}$/.test(parsed.flags['expected-sha256'] || ''))) {
        writeJson(io, {status:'blocked',reasonCode:'section-read-arguments-invalid'}); return 2;
      }
      const result = readCatalogContent(sources, parsed.flags.source, parsed.flags.path, { section: parsed.flags.section, expectedSha256: parsed.flags['expected-sha256'] });
      writeJson(io, projectTargetMethodRead(result,runtime,parsed.flags), parsed.flags.compact !== true);
      return result.status === 'ready' ? 0 : 2;
    } catch (error) {
      io.error(JSON.stringify({ command: parsed.command, error: String(error?.message || error) }, null, 2));
      return 1;
    }
  }
  if (parsed.command === 'plan-scaffold') {
    try {
      const result = await runScaffoldPlanCli(parsed, runtime);
      writeJson(io, result, parsed.flags.compact !== true);
      return result.status === 'ready' ? 0 : 2;
    } catch (error) {
      io.error(JSON.stringify({ schema: 'tiinex.portable.cli.error.v1', command: parsed.command, error: String(error?.message || error) }));
      return 1;
    }
  }
  if (parsed.command === 'catalog') {
    try {
      const result = await runCatalogCli(parsed, runtime);
      if (parsed.flags.json) writeJson(io, result, parsed.flags.compact !== true);
      else io.log(formatCatalogHuman(result));
      return result.status === 'blocked' ? 2 : 0;
    } catch (error) {
      io.error(JSON.stringify({ schema: 'tiinex.portable.cli.error.v1', error: String(error?.message || error), command: parsed.command }, null, 2));
      return 1;
    }
  }
  try {
    // One initialized runtime, independent material scopes and qualification.
    // Do not merge records from distinct roots or turn an execution error
    // into an empty qualified mapping. Legacy single/combined calls unchanged.
    if (Object.hasOwn(parsed.flags, 'independent-roots')) {
      const allowed = new Set(['independent-roots','compact','json','full','phase-timing','content-sources','content-roots','max-files','max-text-bytes']);
      if (parsed.command !== 'project-workspace-package-sources' || parsed.flags['independent-roots'] !== true || !parsed.positionals.length || parsed.repeatedFlags?.length || Object.keys(parsed.flags).some(key=>!allowed.has(key))) throw new Error('portable.cli.independent-roots.invalid');
      const roots = parsed.positionals.map(root=>path.resolve(root));
      if (new Set(roots).size !== roots.length) throw new Error('portable.cli.independent-roots.duplicate');
      const { 'independent-roots': _batch, ...flags } = parsed.flags;
      const results=[];
      for (const root of roots) {
        const started=monotonicNowMs();
        const {input,options}=await commandInput({...parsed,positionals:[root],flags},runtime);
        const result=await runPortableOperation(parsed.command,input,options);
        results.push({root,result,...(flags['phase-timing']?{elapsedMs:elapsedMs(started)}:{})});
      }
      writeJson(io,{schema:'tiinex.portable.independent-workspace-package-sources.v1',status:'ready',roots:results,boundary:'Independent root receipts; no combined authority or mutation. Inspect each qualification and findings.'},flags.compact!==true);
      return 0;
    }
    if (['schemas-status', 'schemas-sync', 'schemas-check'].includes(parsed.command)) {
      const result = await runSchemasCli(parsed);
      writeJson(io, result, parsed.flags.compact !== true);
      return result?.findingSummary?.counts?.error ? 2 : 0;
    }
    if (parsed.command === 'reduction-preflight' && (parsed.flags.view==='retained'||['recovery-carrier','retire-lineage'].some(k=>Object.hasOwn(parsed.flags,k)))) {
      const result=await runCarrierReductionPreflightCli(parsed,runtime);
      writeJson(io,result,parsed.flags.compact!==true);
      return result.status==='blocked'?2:0;
    }
    if (parsed.command === 'maintain') {
      const result = await runCommonMaintainCli(parsed, runtime);
      writeJson(io, result, parsed.flags.compact !== true);
      return result.status === 'blocked' ? 2 : 0;
    }
    if (parsed.command === 'author') {
      const result = await runCommonAuthorCli(parsed, runtime);
      writeJson(io, await withDecisionGuidance(result, parsed, runtime), parsed.flags.compact !== true);
      return result?.findingSummary?.counts?.error ? 2 : 0;
    }
    if (parsed.command === 'qualify-return') {
      const result = await runQualifyReturnCli(parsed, runtime);
      writeJson(io, result, parsed.flags.compact !== true);
      return 0;
    }
    if (parsed.command === 'prepare-return') {
      const result = await runPrepareReturnCli(parsed, runtime);
      writeJson(io, result, parsed.flags.compact !== true);
      return 0;
    }
    if (parsed.command === 'review-deliverable') {
      const result = await runDeliverableContinuityReviewCli(parsed, runtime);
      writeJson(io, await withDecisionGuidance(result, parsed, runtime), parsed.flags.compact !== true);
      return result.status === 'blocked' ? 2 : 0;
    }
    if (parsed.command === 'init-workspace') {
      const result = await runCommonWorkspaceInitCli(parsed, runtime);
      writeJson(io, await withDecisionGuidance(result, parsed, runtime), parsed.flags.compact !== true);
      return result?.findingSummary?.counts?.error ? 2 : 0;
    }
    const timingEnabled = Boolean(parsed.flags['phase-timing']);
    const totalStartedAt = timingEnabled ? monotonicNowMs() : 0;

    const inputStartedAt = timingEnabled ? monotonicNowMs() : 0;
    const { input, options } = await commandInput(parsed, runtime);
    const operationInput = parsed.command === 'project-grounding-readiness'
      ? groundContinuationOperationInput(input, parsed.flags)
      : input;
    const inputPreparationMs = timingEnabled ? elapsedMs(inputStartedAt) : 0;

    const operationStartedAt = timingEnabled ? monotonicNowMs() : 0;
    let result = await runPortableOperation(parsed.command, operationInput, options);
    let commonPathOutput = null;
    if (parsed.command === 'project-grounding-readiness' && parsed.flags['host-result']) {
      const continued = await continueGroundWithHostResult(result, operationInput, options, parsed.flags);
      result = continued.result;
      commonPathOutput = continued.output;
    }
    const operationExecutionMs = timingEnabled ? elapsedMs(operationStartedAt) : 0;

    const materializationStartedAt = timingEnabled ? monotonicNowMs() : 0;
    let output = commonPathOutput || result;
    if (parsed.command === 'manufacture-handoff-package') {
      output = await materializeHandoffManufactureCliOutput(result, parsed.flags, parsed.targetMethod);
    } else if (parsed.command === 'project-grounding-readiness' && (parsed.flags.continue || parsed.flags['materialize-workspace'] || parsed.flags['workspace-output'])) {
      output = await materializeGroundWorkspaceCliOutput(output, operationInput, parsed.flags);
    } else if (parsed.command === 'build-runtime-package' && parsed.flags.output) {
      const receipt = await writePortableRuntimePackageZip(result.bundle, parsed.flags.output);
      output = Object.freeze({ ...result, bundle: undefined, writeReceipt: receipt });
    } else if (parsed.command === 'create-local-draft' && (parsed.flags.output || parsed.flags['qualified-package'] || parsed.flags['result-package'])) {
      output = await materializeCliLocalDraftResult(result, input, parsed.flags);
    } else if ((parsed.command === 'create-local-artifact-set' || parsed.command === 'export-live-lineage') && (parsed.flags['output-dir'] || parsed.flags.bundle)) {
      output = await materializeCliArtifactSetResult(result, parsed.flags, { bundlePrimary: parsed.command === 'export-live-lineage' });
    } else if (parsed.command === 'process-live-turn' && parsed.flags.output && result.status !== 'blocked') {
      const outputPath = path.resolve(String(parsed.flags.output));
      assertPortableOutputPath(path.basename(outputPath),{absolutePath:outputPath});
      const stateBytes = `${JSON.stringify(result.state, null, 2)}\n`;
      await mkdir(path.dirname(outputPath), { recursive: true });
      await writeFile(outputPath, stateBytes, 'utf8');
      output = Object.freeze({ ...result, liveStateOutput: Object.freeze({ path: outputPath, bytes: Buffer.byteLength(stateBytes), artifacts: result.state?.artifacts?.length || 0 }) });
    }
    const outputMaterializationMs = timingEnabled ? elapsedMs(materializationStartedAt) : 0;
    if (timingEnabled) output = withCliPhaseTiming(output, {
      command: parsed.command,
      inputPreparationMs,
      operationExecutionMs,
      outputMaterializationMs,
      measuredElapsedBeforeFinalSerializationMs: elapsedMs(totalStartedAt)
    });
    if (parsed.flags.summary) output = withCliSummaryProjection(output, parsed.command, parsed.flags);
    output = projectCommonCliDefaultOutput(output, parsed, runtime);
    output = await withDecisionGuidance(output, parsed, runtime);
    writeJson(io, output, parsed.flags.compact !== true);
    return result?.findingSummary?.counts?.error ? 2 : 0;
  } catch (error) {
    io.error(JSON.stringify({
      schema: 'tiinex.portable.cli.error.v1',
      error: String(error?.message || error),
      ...(error?.pathPortability ? {status:'blocked',filenamePortability:error.pathPortability,nextAction:error.pathPortability.nextAction}:{}),
      command: parsed.command
    }, null, 2));
    return 1;
  }
}

export function withCliSummaryProjection(result = {}, command = '', flags = {}) {
  const operation = String(command || result.operation || '');
  if (!['inspect', 'audit', 'search-lineage', 'resolve-lineage', 'qualify-cold-start'].includes(operation)) return result;
  if (operation === 'qualify-cold-start') return cliColdStartQualificationSummary(result, flags);
  const findings = Array.isArray(result.findings) ? result.findings : [];
  const actionableFindings = findings.filter((finding) => finding?.severity === 'error' || finding?.severity === 'warning');
  const counts = cliSummaryCounts(result, operation, findings);
  return Object.freeze({
    schema: result.schema,
    operation: result.operation || operation,
    projection: 'bounded-summary',
    status: result.status || (result.findingSummary?.counts?.error ? 'blocked' : 'ready'),
    boundary: result.boundary,
    counts,
    ...(operation === 'search-lineage' ? {
      query: result.query,
      scope: result.scope,
      page: result.page,
      facets: result.facets
    } : {}),
    ...(operation === 'resolve-lineage' ? {
      traversal: cliLineageTraversalSummary(result.traversal),
      lineage: cliLineageGraphSummary(result.lineage)
    } : {}),
    findingSummary: result.findingSummary,
    actionableFindings: Object.freeze(actionableFindings.slice(0, 20)),
    actionableFindingsOmitted: Math.max(0, actionableFindings.length - 20),
    ...(result.cliPhaseTiming ? { cliPhaseTiming: result.cliPhaseTiming } : {})
  });
}


function cliColdStartQualificationSummary(result = {}, flags = {}) {
  const findings = Array.isArray(result.findings) ? result.findings : [];
  const actionableFindings = findings.filter((finding) => finding?.severity === 'error' || finding?.severity === 'warning');
  const requiredContext = Array.isArray(result.continuation?.requiredContext) ? result.continuation.requiredContext : [];
  const requestedRequiredContextSelectors = coldStartRequiredContextSelectors(flags['include-required-context']);
  const selectedRequiredContext = requiredContext.filter((item) => coldStartRequiredContextSelected(item, requestedRequiredContextSelectors));
  const selectedSet = new Set(selectedRequiredContext);
  const orderedRequiredContext = [...selectedRequiredContext, ...requiredContext.filter((item) => !selectedSet.has(item))];
  const requiredContextSummary = orderedRequiredContext.slice(0, 20).map((item) => {
    const contentProjected = selectedSet.has(item) && typeof item?.content === 'string';
    return Object.freeze({
      requirementId: item.requirementId,
      name: item.name,
      material: item.material,
      purpose: item.purpose,
      sourceSchemaId: item.sourceSchemaId || '',
      declaredAvailability: item.declaredAvailability,
      state: item.state,
      referenceTarget: item.referenceTarget,
      kind: item.kind,
      workspaceId: item.workspaceId,
      archivePackagePath: item.archivePackagePath,
      innerPath: item.innerPath,
      packagePath: item.packagePath,
      providerMode: item.providerMode,
      bytes: item.bytes,
      sha256: item.sha256,
      actualBytes: item.actualBytes,
      actualSha256: item.actualSha256,
      contentState: item.contentState,
      provenance: item.provenance,
      contentProjected,
      ...(contentProjected ? { content: item.content } : {})
    });
  });
  const projectedRequiredContextBodies = requiredContextSummary.filter((item) => item.contentProjected).length;
  const availableRequiredContextBodies = requiredContext.filter((item) => typeof item?.content === 'string' && item.content.length > 0).length;
  const unmatchedRequiredContextSelectors = requestedRequiredContextSelectors.filter((selector) => selector !== 'all' && !requiredContext.some((item) => coldStartRequiredContextMatches(item, selector)));
  const qualification = result.qualification || {};
  const grounding = result.grounding || {};
  const continuation = result.continuation || {};
  return Object.freeze({
    schema: result.schema,
    operation: result.operation || 'qualify-cold-start',
    resultSchema: result.resultSchema,
    projection: 'bounded-summary',
    status: result.status,
    ingressKind: result.ingressKind,
    qualification: Object.freeze({
      state: qualification.state,
      preferredPathPassed: qualification.preferredPathPassed,
      recoveryState: qualification.recoveryState,
      recoveryIsPreferredPathEvidence: qualification.recoveryIsPreferredPathEvidence,
      toolingAvailability: qualification.toolingAvailability,
      firstSemanticOperation: qualification.firstSemanticOperation,
      expectedFirstSemanticOperation: qualification.expectedFirstSemanticOperation,
      orientationOperation: qualification.orientationOperation,
      groundingState: qualification.groundingState,
      hostEvidence: qualification.hostEvidence,
      fallback: qualification.fallback
    }),
    metrics: result.metrics,
    grounding: Object.freeze({
      status: grounding.status,
      ingressKind: grounding.ingressKind,
      selectedRoute: cliColdStartRouteSummary(grounding.selectedRoute),
      handoff: cliColdStartHandoffSummary(grounding.handoff),
      role: cliColdStartRoleSummary(grounding.role),
      participation: cliColdStartParticipationSummary(grounding.participation),
      interaction: cliColdStartInteractionSummary(grounding.interaction),
      capabilities: cliColdStartCapabilitiesSummary(grounding.capabilities),
      degradedCapture: grounding.degradedCapture,
      mutationBoundary: grounding.mutationBoundary,
      next: grounding.next,
      findingSummary: grounding.findingSummary
    }),
    continuation: Object.freeze({
      state: continuation.state,
      substantiveWorkMayBegin: continuation.substantiveWorkMayBegin,
      qualificationState: continuation.qualificationState,
      selectedRoute: continuation.selectedRoute,
      transfer: Object.freeze([...(continuation.transfer || [])].slice(0, 20)),
      transferOmitted: Math.max(0, (continuation.transfer || []).length - 20),
      requiredContext: Object.freeze(requiredContextSummary),
      requiredContextOmitted: Math.max(0, requiredContext.length - requiredContextSummary.length),
      requiredContextContentBodiesProjected: projectedRequiredContextBodies,
      requiredContextContentBodiesOmitted: Math.max(0, availableRequiredContextBodies - projectedRequiredContextBodies),
      requestedRequiredContextSelectors: Object.freeze(requestedRequiredContextSelectors),
      unmatchedRequiredContextSelectors: Object.freeze(unmatchedRequiredContextSelectors),
      completionExpectation: continuation.completionExpectation,
      returnPackage: continuation.returnPackage,
      next: continuation.next,
      boundary: continuation.boundary
    }),
    oneShot: result.oneShot,
    findingSummary: result.findingSummary,
    actionableFindings: Object.freeze(actionableFindings.slice(0, 20)),
    actionableFindingsOmitted: Math.max(0, actionableFindings.length - 20),
    projectionBoundary: Object.freeze({
      requiredContextBodiesProjected: projectedRequiredContextBodies > 0,
      fullProjectionAvailable: true,
      interpretation: 'This receipt preserves cold-start qualification state, route/task transfer, required-context identity metadata, completion expectation, and actionable findings while omitting body-scale grounding/context material. Request the full qualification projection or explicitly read the qualified required-context material before relying on omitted body text for substantive reasoning.'
    }),
    ...(result.cliPhaseTiming ? { cliPhaseTiming: result.cliPhaseTiming } : {})
  });
}


function coldStartRequiredContextSelectors(value) {
  if (!value) return Object.freeze([]);
  if (value === true) return Object.freeze(['all']);
  return Object.freeze(String(value).split(',').map((item) => item.trim()).filter(Boolean).map((item) => item.toLowerCase()));
}

function coldStartRequiredContextSelected(item = {}, selectors = []) {
  if (!selectors.length) return false;
  if (selectors.includes('all')) return true;
  return selectors.some((selector) => coldStartRequiredContextMatches(item, selector));
}

function coldStartRequiredContextMatches(item = {}, selector = '') {
  const normalized = String(selector || '').trim().toLowerCase();
  if (!normalized) return false;
  return [item.requirementId, item.name, item.referenceTarget].some((value) => String(value || '').trim().toLowerCase() === normalized);
}

function cliColdStartRouteSummary(route = {}) {
  if (!route || typeof route !== 'object') return route;
  const required = route.requiredClosure || {};
  return Object.freeze({
    id: route.id,
    state: route.state,
    workspaceId: route.workspaceId,
    workspaceRelativeHandoffPath: route.workspaceRelativeHandoffPath,
    packagePath: route.packagePath,
    from: route.from,
    to: route.to,
    pointerPath: route.pointerPath,
    requiredClosure: Object.freeze({
      state: required.state,
      requiredCount: required.requiredCount,
      qualifiedCount: required.qualifiedCount,
      requirementsProjected: false
    })
  });
}

function cliColdStartHandoffSummary(handoff = {}) {
  if (!handoff || typeof handoff !== 'object') return handoff;
  return Object.freeze({
    schemaId: handoff.schemaId,
    purpose: handoff.purpose,
    from: handoff.from,
    fromKind: handoff.fromKind,
    to: handoff.to,
    toKind: handoff.toKind,
    transferCount: (handoff.transfers || []).length,
    transfersProjected: false,
    completionExpectation: handoff.completionExpectation,
    routeId: handoff.routeId,
    workspaceId: handoff.workspaceId,
    workspaceRelativePath: handoff.workspaceRelativePath,
    packagePath: handoff.packagePath
  });
}

function cliColdStartRoleSummary(role = {}) {
  if (!role || typeof role !== 'object') return role;
  return Object.freeze({
    state: role.state,
    endpoint: role.endpoint,
    material: role.material,
    transition: role.transition,
    predecessor: role.predecessor,
    compatibility: role.compatibility,
    exactBoundaryProjected: false,
    authorityBoundaryProjected: false,
    interpretationLimitsProjected: false
  });
}

function cliColdStartParticipationSummary(participation = {}) {
  if (!participation || typeof participation !== 'object') return participation;
  return Object.freeze({
    participantState: participation.participantState,
    currentContribution: participation.currentContribution,
    handoffCapacities: participation.handoffCapacities,
    transportIdentityAssumption: participation.transportIdentityAssumption,
    cardinality: participation.cardinality
  });
}

function cliColdStartInteractionSummary(interaction = {}) {
  if (!interaction || typeof interaction !== 'object') return interaction;
  return Object.freeze({
    handoffPurpose: interaction.handoffPurpose,
    currentPurpose: interaction.currentPurpose,
    purposeState: interaction.purposeState,
    mode: interaction.mode,
    modeState: interaction.modeState,
    executionExpected: interaction.executionExpected,
    nonExecutionMode: interaction.nonExecutionMode,
    continuingDialoguePermitted: interaction.continuingDialoguePermitted,
    oneShotAssumed: interaction.oneShotAssumed
  });
}

function cliColdStartCapabilitiesSummary(capabilities = {}) {
  if (!capabilities || typeof capabilities !== 'object') return capabilities;
  const discovery = capabilities.discovery || {};
  const profile = discovery.profile || {};
  const instance = profile.capabilityInstance || capabilities.instance || {};
  const advertised = profile.capabilities || {};
  return Object.freeze({
    discovery: Object.freeze({
      schema: discovery.schema,
      status: discovery.status,
      tools: Array.isArray(profile.tools) ? profile.tools.length : 0,
      provider: instance.provider,
      host: instance.host,
      session: instance.session,
      materialAccess: advertised.materialAccess,
      execution: advertised.execution,
      mutation: advertised.mutation,
      interaction: advertised.interaction
    }),
    providerNameGrantsCapability: capabilities.providerNameGrantsCapability,
    advertisementIsExerciseEvidence: capabilities.advertisementIsExerciseEvidence
  });
}

function cliSummaryCounts(result = {}, operation = '', findings = []) {
  if (operation === 'inspect') return Object.freeze({
    files: Array.isArray(result.files) ? result.files.length : 0,
    records: Array.isArray(result.records) ? result.records.length : 0,
    assets: Array.isArray(result.assets) ? result.assets.length : 0,
    workspaceEntries: Array.isArray(result.workspaceEntries) ? result.workspaceEntries.length : 0,
    findings: findings.length
  });
  if (operation === 'audit') return Object.freeze({
    audits: Array.isArray(result.audits) ? result.audits.length : 0,
    findings: findings.length
  });
  if (operation === 'search-lineage') return Object.freeze({
    returnedMatches: Array.isArray(result.matches) ? result.matches.length : Number(result.page?.returned || 0),
    totalMatches: Number(result.page?.total || 0),
    eligibleRecords: Number(result.scope?.eligibleRecords || 0),
    findings: findings.length
  });
  return Object.freeze({
    loadedNodes: Number(result.traversal?.stats?.loadedNodes || result.lineage?.stats?.loadedNodes || result.lineage?.stats?.nodes || 0),
    visitedNodes: Number(result.traversal?.stats?.visitedNodes || result.lineage?.stats?.visitedNodes || 0),
    traversedEdges: Number(result.traversal?.stats?.traversedEdges || result.lineage?.stats?.traversedEdges || 0),
    missingEdges: Number(result.traversal?.stats?.missingEdges || result.lineage?.stats?.missingEdges || 0),
    findings: findings.length
  });
}

function cliLineageTraversalSummary(traversal = {}) {
  return Object.freeze({
    boundary: traversal.boundary,
    direction: traversal.direction,
    maxDepth: traversal.maxDepth,
    startIds: Object.freeze([...(traversal.startIds || [])]),
    stats: traversal.stats
  });
}

function cliLineageGraphSummary(lineage = {}) {
  return Object.freeze({
    stats: lineage.stats,
    options: lineage.options
  });
}

function monotonicNowMs() {
  return Number(process.hrtime.bigint()) / 1_000_000;
}

function elapsedMs(startedAt = 0) {
  return Math.max(0, Math.round((monotonicNowMs() - Number(startedAt || 0)) * 1000) / 1000);
}

function withCliPhaseTiming(result = {}, timing = {}) {
  return Object.freeze({
    ...result,
    cliPhaseTiming: Object.freeze({
      schema: 'tiinex.portable.cli.phase-timing.v1',
      command: String(timing.command || ''),
      measuredElapsedBeforeFinalSerializationMs: Number(timing.measuredElapsedBeforeFinalSerializationMs || 0),
      phases: Object.freeze({
        inputPreparationMs: Number(timing.inputPreparationMs || 0),
        operationExecutionMs: Number(timing.operationExecutionMs || 0),
        outputMaterializationMs: Number(timing.outputMaterializationMs || 0)
      }),
      measurementBoundary: 'immediately-before-final-json-serialization',
      unmeasured: Object.freeze({
        finalJsonSerialization: true,
        finalEmission: true
      }),
      boundary: 'Monotonic in-process CLI phase timing through result/output materialization only. The receipt is frozen immediately before final JSON serialization, so final JSON serialization and emission are explicitly unmeasured. It also excludes host review/queue latency, client streaming latency, model compute outside this process, and any work performed before this CLI process starts or after it exits.'
    })
  });
}


function parseArgs(argv=[]) {
  const args=[...argv],first=args.shift()||'';
  if(first==='--help'||first==='-h') return {command:'help',flags:{help:true},positionals:[]};
  let surfaceCommand=first;
  let command='';
  if(first==='schemas') {
    const subcommand=String(args.shift()||'status').trim().toLowerCase();
    command=({status:'schemas-status',sync:'schemas-sync',check:'schemas-check'})[subcommand]||`schemas-${subcommand}`;
    surfaceCommand='schemas';
  } else command=({orient:'orient-handoff-package',ground:'project-grounding-readiness',receive:'qualify-cold-start',validate:'audit-handoff-package-context',handoff:'manufacture-handoff-package',author:'author',compare:'compare-source-frontiers',reconcile:'prove-source-reconciliation','audit-recovery':'audit-recovery-acceptance'})[first]||first;
  const flags={},positionals=[],repeatedFlags=[];
  while(args.length){
    const token=args.shift();if(!token.startsWith('--')){positionals.push(token);continue;}
    const key=token.slice(2),value=!args.length||args[0].startsWith('--')?true:args.shift();
    if(Object.hasOwn(flags,key)){
      if(key==='recovery-carrier'&&['maintain','reduction-preflight'].includes(command)){flags[key]=[...[flags[key]].flat(),value];continue;}
      repeatedFlags.push(key);
    }
    flags[key]=value;
  }
  return {command,flags,positionals,surfaceCommand,repeatedFlags};
}

function writeJson(io, value, pretty = true) { io.log(JSON.stringify(value, null, pretty ? 2 : 0)); }
