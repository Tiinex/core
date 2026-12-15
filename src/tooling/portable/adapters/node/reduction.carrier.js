import { canonicalCarrierFilename } from '../../handoff/carrierTransportFilename.js';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import { readFile, lstat, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { sha256Hex, utf8Bytes } from '../../../../export/package.bytes.js';
import { createRecordFromMarkdown } from '../../../../artifacts/artifact.record.js';
import { parseArtifactMarkdown } from '../../../../artifacts/artifact.parse.js';
import { loadNodePortableZipInputBytes } from '../../input/node.input.js';
import { inspectHandoffPackageV1 } from '../../handoff/handoffPackageV1.inspect.js';
import { handoffWorkspaceProviderForId } from '../../handoff/workspaceByteProvider.js';
import { parseReductionCarrierLocator } from '../../reduction/reduction.sourceContext.js';

// Capture, qualify and bind the actual bytes, never accept a JSON assertion
// that an archive exists. Reuse the same provider as normal carrier recovery.
export async function readReductionRecoveryCarrier({carrier,workspaceId,workspaceRoot}){
  if(typeof carrier!=='string'||typeof workspaceId!=='string'||!parseReductionCarrierLocator(`${canonicalCarrierFilename(path.basename(carrier))}::${workspaceId}::.topics/source.trace.md`))throw Error('portable.reduction.recovery-carrier-coordinate-invalid');
  const absolute=path.resolve(carrier);
  if(await realpath(absolute)!==absolute||!(await lstat(absolute)).isFile())throw Error('portable.reduction.recovery-carrier-not-physical-file');
  if(workspaceRoot){const rel=path.relative(await realpath(workspaceRoot),absolute);if(!rel||rel!=='..'&&!rel.startsWith(`..${path.sep}`)&&!path.isAbsolute(rel))throw Error('portable.reduction.recovery-carrier-outside-workspace-required');}
  const bytes=await readFile(absolute),carrierSha256=sha256Hex(bytes);
  const material=await loadNodePortableZipInputBytes(absolute,bytes,{maxFiles:10000,maxTextBytes:16*1024*1024});
  const inspection=inspectHandoffPackageV1(material);
  if(inspection.status!=='valid'||material.findings.some(f=>f.severity==='error'))throw Error('portable.reduction.recovery-carrier-unqualified');
  const selected=inspection.workspaces.filter(w=>w.workspaceId===workspaceId);
  const provider=handoffWorkspaceProviderForId(inspection.workspaceByteProvider,workspaceId);
  if(selected.length!==1||selected[0].bindingState!=='verified'||selected[0].coverage!=='complete'||provider.state!=='qualified'||provider.materialization?.coverage!=='complete'||selected[0].archive?.entries?.some(e=>e.rawPath!==e.path))throw Error('portable.reduction.recovery-workspace-unqualified');
  const workspace=selected[0], archiveSha256=workspace.archiveSha256;
  if(!/^[a-f0-9]{64}$/.test(archiveSha256||''))throw Error('portable.reduction.recovery-archive-identity-unqualified');
  const members=new Map(),records=[],immutableSources=[];
  for(const entry of provider.entries){
    if(members.has(entry.path)||!(entry.data instanceof Uint8Array)||entry.bytes!==entry.data.byteLength||sha256Hex(entry.data)!==entry.sha256)throw Error(`portable.reduction.recovery-member-unqualified:${entry.path}`);
    members.set(entry.path,entry);
    if(!entry.path.endsWith('.trace.md'))continue;
    const text=Buffer.from(entry.data).toString('utf8');
    if(!Buffer.from(text,'utf8').equals(Buffer.from(entry.data)))throw Error(`portable.reduction.recovery-member-not-lossless-utf8:${entry.path}`);
    const record=createRecordFromMarkdown(text,{path:entry.path,sourceMode:'qualified-carried-reduction-source'});
    if(!record.hasContinuityContext)continue;
    const locator=parseReductionCarrierLocator(`${canonicalCarrierFilename(path.basename(absolute))}::${workspaceId}::${entry.path}`);
    if(!locator)continue; // unsupported path shape, never qualify it implicitly
    const recoveryLocator=Object.freeze({...locator,provider:'handoff-carrier',carrierSha256,archiveSha256,digest:entry.sha256,qualification:'qualified',basis:'exact verified Handoff Package V1 Workspace member bytes'});
    records.push({...record,id:entry.path,recoveryLocator});
    immutableSources.push(recoveryLocator);
  }
  const target=workspace.sourceWorkspaceTargetInnerPath;
  if(!members.has(target))throw Error('portable.reduction.recovery-workspace-target-missing');
  // Bind the actual owning Workspace, not a scratch directory name.
  const manifestDigest=sha256Hex(utf8Bytes(JSON.stringify([...members.values()].sort((a,b)=>a.path.localeCompare(b.path)).map(e=>[e.path,e.bytes,e.sha256]))));
  const identity={carrier:absolute,carrierSha256,workspaceId,archiveSha256,archivePath:workspace.archivePath,workspaceTarget:target,manifestDigest};
  const assertStable=async()=>{
    if(await realpath(absolute)!==absolute||!(await lstat(absolute)).isFile())throw Error('portable.reduction.recovery-carrier-path-drift');
    const digest=createHash('sha256');for await(const chunk of createReadStream(absolute))digest.update(chunk);
    if(digest.digest('hex')!==carrierSha256)throw Error('portable.reduction.recovery-carrier-byte-drift');
  };
  await assertStable();
  return {identity,members,records,immutableSources,assertStable};
}

// A set of independently verified snapshots, not a merged Workspace. A
// Source Context coordinate cannot distinguish two archives with the same
// basename, so reject that ambiguity instead of selecting by argument order.
export function recoveryCarrierPaths(value){
  const list=Array.isArray(value)?value:[value];
  if(!list.length||list.some(p=>typeof p!=='string'||!p.trim()))throw Error('portable.reduction.recovery-carrier-paths-required');
  const paths=list.map(p=>path.resolve(p));
  if(new Set(paths.map(p=>canonicalCarrierFilename(path.basename(p)))).size!==paths.length)throw Error('portable.reduction.recovery-carrier-name-ambiguous');
  return paths.sort((a,b)=>a.localeCompare(b));
}
export async function readReductionRecoveryCarriers({carriers,workspaceId,workspaceRoot}){
  const recoveries=[];
  for(const carrier of recoveryCarrierPaths(carriers))recoveries.push(await readReductionRecoveryCarrier({carrier,workspaceId,workspaceRoot}));
  const byName=new Map(recoveries.map(r=>[canonicalCarrierFilename(path.basename(r.identity.carrier)),r]));
  const forSource=s=>s.workspace===workspaceId?byName.get(s.carrier):undefined;
  const verifies=s=>{
    const r=forSource(s);
    return Boolean(r&&s.integrity?.value===r.members.get(s.path)?.sha256&&r.immutableSources.some(l=>l.locator===s.locator));
  };
  const assertStable=async()=>{for(const r of recoveries)await r.assertStable();};
  return {recoveries,identities:recoveries.map(r=>r.identity),records:recoveries.flatMap(r=>r.records),immutableSources:recoveries.flatMap(r=>r.immutableSources),forSource,verifies,assertStable};
}
