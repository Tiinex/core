import { projectPortableEntryCatalog } from '../../entry/entry.catalog.js';
import { readPortableSelectedContent } from '../../content/contentSource.read.js';
import { readExactBodySection } from '../../content/contentSource.sections.js';
import { normalizeExtraExtension } from '../../handoff/carrierTransportFilename.js';
import { projectPortableCliOperation } from './cli.invocation.js';

// A narrow declarative operation setting from an exact, current, qualified
// runtime Target Entry. Not arbitrary command text, host detection, Entry
// occurrence, or authorization. Binding lives in argv, never in the Workspace.
const heading = 'Portable Operation Settings';
const token = (read) => `${read.sourceId}::${read.sourcePath}#sha256=${read.sha256}`;
function setting(read, runtime) {
  const sources = runtime.contentSources || [];
  const catalog = projectPortableEntryCatalog({ contentSources: sources });
  const matches = (catalog.entries || []).filter(e => e.entryKind === 'target' && e.readQualified && e.currentLeaf && e.sourceId === read.sourceId && e.artifactPath === read.sourcePath);
  if (catalog.status !== 'ready' || catalog.findings?.some(f=>f.severity==='error') || matches.length !== 1) throw new Error('portable.target-method.current-qualified-target-required');
  const section = readExactBodySection(read, heading, read.sha256);
  if (section.reason) throw new Error(`portable.target-method.settings.${section.reason}`);
  const lines = section.excerpt.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const extension = lines.filter(x=>x.startsWith('- Handoff Extra Extension: '));
  const label = lines.filter(x=>x.startsWith('- Handoff Extra Extension Link Label: '));
  // No arbitrary arguments, executable text or unrecognized settings.
  if (lines[0] !== `## ${heading}` || lines.length !== 3 || extension.length !== 1 || label.length !== 1) throw new Error('portable.target-method.settings.invalid');
  const extraExtension = normalizeExtraExtension(extension[0].slice('- Handoff Extra Extension: '.length));
  const linkLabel = label[0].slice('- Handoff Extra Extension Link Label: '.length);
  if (!linkLabel || linkLabel.length > 100 || !/^[\p{L}\p{N} .;()_-]+$/u.test(linkLabel)) throw new Error('portable.target-method.settings.invalid-link-label');
  return Object.freeze({ state:'qualified-operation-settings', binding:token(read), sourceId:read.sourceId, sourcePath:read.sourcePath, sha256:read.sha256, canonicalIdentifier:matches[0].canonicalIdentifier,
    handoff:Object.freeze({extraExtension,linkLabel}), boundary:'Explicit selected Target adaptation only; no role, task, route, lineage or mutation authority.' });
}

export function resolveTargetMethod(parsed = {}, runtime = {}) {
  const flags=parsed.flags || {};
  if (flags['target-method'] === undefined) return null;
  if (parsed.repeatedFlags?.includes('target-method') || parsed.repeatedFlags?.includes('extra-extension')) throw new Error('portable.target-method.repeated');
  const binding=flags['target-method'];
  const parts=typeof binding==='string' && binding.length<=2048 ? binding.match(/^([^:]+)::(.+)#sha256=([a-f0-9]{64})$/) : null;
  if (!parts) throw new Error('portable.target-method.binding.invalid');
  const read=readPortableSelectedContent({contentSources:runtime.contentSources || [],sourceId:parts[1],sourcePath:parts[2]});
  if (read.status!=='ready' || read.sha256!==parts[3] || token(read)!==binding) throw new Error('portable.target-method.binding.unavailable-or-stale');
  const method=setting(read,runtime);
  if (flags['extra-extension']!==undefined && normalizeExtraExtension(flags['extra-extension'])!==method.handoff.extraExtension) throw new Error('portable.target-method.extra-extension.conflict');
  return method;
}

export function targetMethodArgs(method, flags = {}, { manufacture = false } = {}) {
  if (!method) return [];
  const args=['--target-method',method.binding];
  if (manufacture) args.push('--extra-extension',method.handoff.extraExtension);
  for(const key of ['content-sources','content-roots']) if(flags[key]!==undefined) args.push('--'+key,String(flags[key]));
  return args;
}

// An exact full Target read is already an existing natural decision point.
// Reading does not select or apply it: the receiver chooses the projected
// bound invocation only when this is the actual applicable host method.
export function projectTargetMethodRead(read, runtime, flags = {}) {
  if (read.status!=='ready' || typeof read.content!=='string' || read.surface!=='.entries' || !read.content.includes(`\n## ${heading}`)) return read;
  const {content,...identity}=read;
  try {
    const method=setting(read,runtime);
    const bound=targetMethodArgs(method,flags), manufacture=targetMethodArgs(method,flags,{manufacture:true});
    const base=['<workspace-dir>','--carrier-mode','workspace','--workspace-id','<qualified-workspace-id>','--workspace-target','<workspace-entrypoint-relative-path>','--output-dir','<output-dir>'];
    const op=(command,args)=>projectPortableCliOperation(runtime,command,args);
    return Object.freeze({...identity, targetMethod:Object.freeze({...method,
      nextOperations:Object.freeze({
        initWorkspace:op('init-workspace',['<new-local-workspace-dir>','--workspace-id','<domain-or-provisional-id>','--title','<domain-or-provisional-title>','--authors','<authors>',...bound]),
        materializeWorkspace:op('materialize-carried-workspace',['<received-carrier>','--workspace','<qualified-workspace-id>','--output','<local-working-directory>',...bound]),
        checkpointIndependent:op('handoff',[...base,'--new-root',...manufacture]),
        checkpointContinue:op('handoff',[...base,'--package-parent','<intended-predecessor-carrier>','--package-parent-workspaces','<qualified-ids-or-all>',...manufacture]),
        qualifyReturn:op('qualify-return',['<continued-workspace-dir>','--result','<actual-bounded-result>',...bound]),
        prepareQualifiedReturn:op('prepare-return',['<continued-workspace-dir>',...bound]),
        bootstrap:op('handoff',['--carrier-mode','bootstrap','--output-dir','<output-dir>',...manufacture])
      }),
      guidance:'If this is the selected applicable Target, use these composed operations instead of the earlier generic orientation templates. The bound initialization/materialization receipts carry the same setting into both checkpoint alternatives. For a routed return use qualifyReturn only when the actual return transition is appropriate; prepareQualifiedReturn requires ordinary return qualification. For any other manufacture intent preserve the exact --target-method binding (and any projected --extra-extension). Read-only use requires neither initialization nor a checkpoint. Do not select a Target merely because it was read.'}),content});
  } catch(error) {
    return Object.freeze({...identity,targetMethod:Object.freeze({state:'unavailable',reason:String(error?.message||error),boundary:'Exact content read remains available; no operation settings were applied.'}),content});
  }
}
