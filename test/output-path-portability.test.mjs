import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp, mkdir, writeFile, readdir, rm } from 'node:fs/promises';
import { inspectPortableOutputPath as inspect, assertPortableOutputPath as qualify } from '../src/workspaces/path.portability.js';
import { projectHandoffCarrierTransportName, projectHandoffCarrierOutputCollision } from '../src/tooling/portable/handoff/carrierProjection.js';
import { projectPortableAssetRelocation } from '../src/tooling/portable/lineage/asset.relocation.projection.js';
import { stableFingerprintBytes, sha256Hex } from '../src/export/package.bytes.js';
import { exportFileMapZipUint8Array } from '../src/export/package.zip.js';
import { createDeterministicStoredZip } from '../src/tooling/portable/output/deterministic.zip.js';
import { runCommonAuthorCli } from '../src/tooling/portable/adapters/cli/cli.common-author.js';

test('portable component policy counts complete names, UTF-8 bytes and UTF-16 units',()=>{
 for(const n of [254,255]) assert.equal(inspect('a'.repeat(n)).state,'near-limit');
 assert.equal(inspect('a'.repeat(256)).state,'blocked');
 assert.equal(inspect('é'.repeat(127)+'a').longestComponent.utf8Bytes,255);
 assert.equal(inspect('é'.repeat(128)).reasonCode,'component-too-long');
 assert.equal(inspect('😀'.repeat(64)).longestComponent.utf16Units,128);
 assert.equal(inspect('😀'.repeat(64)).state,'blocked');
 assert.equal(inspect('a'.repeat(256)+'/x').state,'blocked');
 assert.equal(inspect('a'.repeat(220)+'/x').state,'near-limit');
});
test('actual known destination has independent full-path budget; unknown root does not imply guarantee',()=>{
 const p='C:\\'+ 'd'.repeat(120)+'\\'+'a'.repeat(135);
 assert.equal(p.length,259);assert.equal(inspect('a'.repeat(135),{absolutePath:p}).state,'near-limit');
 assert.equal(inspect('a'.repeat(136),{absolutePath:p+'a'}).reasonCode,'destination-path-too-long');
 assert.equal(inspect('a'.repeat(255)).remainingLegacyWindowsRootUnits,3);
 assert.throws(()=>qualify('a'.repeat(256)),e=>e.pathPortability.state==='blocked'&&/No write performed/.test(e.message));
});
test('carrier continuation and collision suffix cannot cross limit; Major remains a separate projection',()=>{
 const suffix='.handoff-package.zip';const parent='tiinex-001'+'-1'.repeat(113)+suffix;
 assert.equal(parent.length,256); // historical observation may already be unportable
 const block=projectHandoffCarrierTransportName({parentFilename:parent});assert.equal(block.status,'blocked');assert.match(block.nextAction,/--package-major/);
 const major=projectHandoffCarrierTransportName({parentFilename:parent,mode:'major'});assert.equal(major.status,'ready');assert.equal(major.filename,'tiinex-002'+suffix);
 const boundary='x'.repeat(255-suffix.length)+suffix;assert.equal(projectHandoffCarrierOutputCollision({filename:boundary}).status,'ready');
 const collision=projectHandoffCarrierOutputCollision({filename:boundary,existingFilenames:[boundary]});assert.equal(collision.status,'blocked');assert.equal(collision.filenamePortability.reasonCode,'component-too-long');
});
test('same numeric dimension with different asset slugs is an all-or-nothing projection',()=>{
 const bytes=Buffer.from('binary\0'); const asset=p=>({path:p,fingerprint:stableFingerprintBytes(bytes),sha256:sha256Hex(bytes),referencedBy:[]});
 const base={workspaceId:'fixture',representationCoverage:'complete',referenceCoverage:'complete',targetDirectory:'.topics/work',lineageDimension:'001'+'-1'.repeat(92),targetDirectoryEntries:[]};
 const small=asset('.topics/tmp/short.png'),large=asset('.topics/tmp/'+'x'.repeat(96)+'.png');
 assert.equal(projectPortableAssetRelocation({...base,assets:[small]}).status,'ready');
 const combined=projectPortableAssetRelocation({...base,assets:[small,large]});assert.equal(combined.status,'blocked');assert.equal(combined.executable,false);
});
test('both ZIP serializers qualify final member paths, not only archive filename',()=>{
 for(const create of [name=>exportFileMapZipUint8Array([{path:name,data:new Uint8Array([1])}]),name=>createDeterministicStoredZip([{name,data:Buffer.from([1])}])]){
  assert.ok(create('a'.repeat(255)).length>0);
  assert.throws(()=>create('é'.repeat(128)),e=>e.pathPortability.reasonCode==='component-too-long');
  assert.throws(()=>create('d'.repeat(256)+'/short'),e=>e.pathPortability.reasonCode==='component-too-long');
 }
});
test('author blocks long generated child, proposes local Major retaining actual Parent, no write before requalification',async t=>{
 const base=await mkdtemp(path.join(tmpdir(),'tiinex-path-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const root=path.join(base,'ws');await mkdir(root);const body=path.join(base,'body.md');const dir='.topics/probes';
 const runtime={commandInvocation:{executable:process.execPath,entrypoint:'/runtime/tools/tiinex-portable.mjs'}};
 const invoke=async(title,flags)=>{await writeFile(body,`# ${title}\n\nActual content.\n`);return runCommonAuthorCli({positionals:[root],flags:{body,schema:'tiinex.topic.v1',summary:`Summary ${title}`,why:'Evidence',authors:'Fixture',status:'draft/local','created-at':'2026-12-14 12:00:00',...flags}},runtime)};
 // Use a parent that is writable on the actual host, then make its child exceed the available budget.
 const baseUnits=path.join(root,dir,'001-p.trace.md').length;
 const steps=process.platform==='win32'?Math.min(110,Math.floor((244-baseUnits)/2)):110;
 if(steps<12)return t.skip('Host temporary root leaves too little room for this actual write fixture');
 const parent=dir+'/001'+'-1'.repeat(steps)+'-p.trace.md';const p=await invoke('Parent',{path:parent,'no-parent':true});assert.equal(p.status,'qualified');
 const before=await readdir(path.join(root,dir));const title='A substantial child slug with sufficient length to exceed the filename budget';
 const blocked=await invoke(title,{directory:dir,parent,preflight:true});assert.equal(blocked.status,'blocked');assert.equal(blocked.artifact.written,false);assert.equal(blocked.majorCandidate.parentPath,parent);assert.match(blocked.majorCandidate.path,/\/002-/);assert.deepEqual(await readdir(path.join(root,dir)),before);
 const good=await invoke(title,{path:blocked.majorCandidate.path,parent,preflight:true});assert.equal(good.status,'qualified-preflight');assert.equal(good.artifact.parentPath,parent);
 const result=await invoke(title,{path:blocked.majorCandidate.path,parent});assert.equal(result.status,'qualified');assert.equal(result.artifact.parentPath,parent);
 const direct=await invoke('Invalid',{path:dir+'/'+'x'.repeat(250)+'.trace.md','no-parent':true,'keep-invalid':true});assert.equal(direct.status,'blocked');assert.equal(direct.artifact.written,false);
});

test('artifact-set local output is not partially written when a later artifact name is invalid',async t=>{
 const {writePortableArtifactSet}=await import('../src/tooling/portable/output/node.artifact-set.js');
 const base=await mkdtemp(path.join(tmpdir(),'tiinex-path-batch-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const result={status:'created-clean',artifacts:[{draft:{path:'.topics/001-short.trace.md',markdown:'# Short'}},{draft:{path:'.topics/'+'x'.repeat(250)+'.trace.md',markdown:'# Long'}}]};
 await assert.rejects(()=>writePortableArtifactSet(result,path.join(base,'out')),e=>e.pathPortability.reasonCode==='component-too-long');
 assert.deepEqual(await readdir(base),[]);
});
test('actual carrier writer refuses a projected too-long filename before creating destination',async t=>{
 const {materializeHandoffManufactureCliOutput}=await import('../src/tooling/portable/adapters/cli/cli.handoff-manufacture.js');
 const base=await mkdtemp(path.join(tmpdir(),'tiinex-path-carrier-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const result={status:'ready',carrierProjection:{status:'ready',mode:'workspace',lineage:{prefix:'tiinex',dimension:'001'+'-1'.repeat(114)},routes:[]}};
 await assert.rejects(()=>materializeHandoffManufactureCliOutput(result,{'output-dir':path.join(base,'out')}),e=>e.pathPortability.reasonCode==='component-too-long'&&/--package-major/.test(e.message));
 assert.deepEqual(await readdir(base),[]);
});
