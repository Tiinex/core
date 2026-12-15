import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { carrierTransportFilename, canonicalCarrierFilename, isZipTransportPath, normalizeExtraExtension } from '../src/tooling/portable/handoff/carrierTransportFilename.js';
import { projectHandoffCarrierTransportName, projectHandoffCarrierOutputCollision } from '../src/tooling/portable/handoff/carrierProjection.js';
import { projectHandoffCarrierMajorAllocation } from '../src/tooling/portable/handoff/carrierMajorAllocation.js';
import { manufactureHandoffPackageV1Direct } from '../src/tooling/portable/handoff/handoffPackageV1.manufacture.js';
import { finalizeFile } from '../src/export/package.fileMap.js';
import { materializeHandoffManufactureCliOutput } from '../src/tooling/portable/adapters/cli/cli.handoff-manufacture.js';
import { loadNodePortableInput } from '../src/tooling/portable/input/node.input.js';
import { inspectHandoffPackageV1 } from '../src/tooling/portable/handoff/handoffPackageV1.inspect.js';
import { parentHandoffCarrierLineageFromBundle } from '../src/tooling/portable/handoff/carrierLineage.js';
import { fileToArchiveImportEntries } from '../src/adapters/archive/archive.adapter.js';
import { nextBootstrapCarrierFilename } from '../tools/build-bootstrap-carrier.mjs';

const filename='tiinex-001.handoff-package.zip';
const alias=filename+'.docx';
function fixture(){const r=manufactureHandoffPackageV1Direct({carrierMode:'bootstrap',carrierLineage:{dimension:'001',checkpointKind:'progression'},workspaceMaterializations:[],workspaceTargets:[],additionalTransportFiles:[finalizeFile({path:'runtime/tools/tiinex-portable.mjs',mediaType:'text/javascript',content:'export {};\n'})],requirements:{},handoffRoutes:[]});assert.equal(r.status,'ready');return {...r,carrierProjection:r.inspection.carrierProjection};}
const flags = dir=>({'output-dir':dir,'projected-filename':filename,'extra-extension':'docx'});
async function dir(t){const root=await mkdtemp(path.join(tmpdir(),'tiinex-extra-'));t.after(()=>rm(root,{recursive:true,force:true}));return root;}

test('suffix recognition is dynamic and scoped to canonical carrier names',()=>{
 assert.deepEqual(carrierTransportFilename('/tmp/'+alias+'.preview'),{canonicalFilename:filename,extraExtension:'docx.preview',physicalFilename:alias+'.preview'});
 assert.equal(canonicalCarrierFilename('C:\\Downloads\\'+alias),filename);
 for(const name of ['report.docx','ordinary.zip.docx','report.handoff-package.zipx.docx'])assert.equal(isZipTransportPath(name),false);
 assert.equal(isZipTransportPath(alias),true);
 assert.equal(normalizeExtraExtension('.docx'),'docx');
 for(const bad of [true,'','../docx','docx/escape','docx.preview','docx:ads','docx '])assert.throws(()=>normalizeExtraExtension(bad),/extra-extension.invalid/);
});
test('logical continuation, collision and Major allocation strip suffixes without renaming actual input',()=>{
 assert.equal(projectHandoffCarrierTransportName({parentFilename:alias}).filename,'tiinex-001-1.handoff-package.zip');
 assert.equal(projectHandoffCarrierTransportName({parentFilename:alias,mode:'major',existingFilenames:['tiinex-007.handoff-package.zip.any']}).filename,'tiinex-008.handoff-package.zip');
 const alloc=projectHandoffCarrierMajorAllocation({prefix:'tiinex',existingFilenames:['tiinex-007.handoff-package.zip.any','tiinex-007.handoff-package.zip','tiinex-999-report.docx']});
 assert.equal(alloc.nextMajorDimension,'008');assert.equal(alloc.observed.length,1);
 assert.equal(projectHandoffCarrierOutputCollision({filename,existingFilenames:[alias]}).collisionInstance,2);
 assert.equal(nextBootstrapCarrierFilename(['bootstrap-008.handoff-package.zip.any']),'bootstrap-009.handoff-package.zip');
});
test('one manufacture writes exact copy and primary; idempotent and alias-only intake',async t=>{
 const root=await dir(t),r=fixture();
 const first=await materializeHandoffManufactureCliOutput(r,flags(root));
 assert.equal(first.extraOutput.status,'written');assert.equal(first.extraOutput.canonical,false);assert.equal(first.extraOutput.exactByteIdentity,true);
 assert.equal(first.primaryOutput.sha256,first.extraOutput.sha256);assert.equal(first.primaryOutput.bytes,first.extraOutput.bytes);
 assert.equal(first.humanOutput.normalEmissionBoundary.canonicalFilePayloadCount,1);
 assert.ok(first.humanOutput.normalEmissionBoundary.allowed.includes('exact-transport-copy'));
 assert.deepEqual(await readFile(first.primaryOutput.path),await readFile(first.extraOutput.path));
 const second=await materializeHandoffManufactureCliOutput(r,flags(root));assert.equal(second.primaryOutput.status,'already-present-identical');assert.equal(second.extraOutput.status,'already-present-identical');
 const both=await loadNodePortableInput([first.primaryOutput.path,first.extraOutput.path]);assert.equal(inspectHandoffPackageV1(both).status,'valid');assert.equal(both.files.filter(f=>f.path==='001-1-READ-BEFORE-PROCEEDING.trace.md').length,1);
 const bytes=await readFile(first.extraOutput.path);await writeFile(first.extraOutput.path,'divergent');await assert.rejects(loadNodePortableInput([first.primaryOutput.path,first.extraOutput.path]),/carrier-transport-copy.divergent/);await writeFile(first.extraOutput.path,bytes);await rm(first.primaryOutput.path);
 const material=await loadNodePortableInput([first.extraOutput.path]);const inspection=inspectHandoffPackageV1(material);assert.equal(inspection.status,'valid');
 assert.equal(parentHandoffCarrierLineageFromBundle(material,{packageFilename:alias}).packageFilename,filename);
 const f=new File([bytes],alias);const uploaded=await fileToArchiveImportEntries(f);assert.ok(uploaded.entries.some(e=>e.path==='001-1-READ-BEFORE-PROCEEDING.trace.md'));
});
test('companion budget blocks whole operation before any output; preview projects same name',async t=>{
 const root=await dir(t),r=fixture();
 const p=await materializeHandoffManufactureCliOutput(r,{'projected-filename':filename,'extra-extension':'docx'});
 assert.equal(p.humanOutput.extraExtension.filename,alias);assert.equal(p.extraOutput,undefined);
 const suffix='.handoff-package.zip', long='x'.repeat(251-suffix.length)+suffix;
 await assert.rejects(materializeHandoffManufactureCliOutput(r,{...flags(path.join(root,'not-created')),'projected-filename':long}),e=>e.pathPortability.reasonCode==='component-too-long'&&/--package-major/.test(e.message));
 assert.deepEqual(await readdir(root),[]);
});
test('existing divergent companion blocks primary and preserves unrelated bytes',async t=>{
 const root=await dir(t),r=fixture(),existing=Buffer.from('unrelated');await writeFile(path.join(root,alias),existing);
 await assert.rejects(materializeHandoffManufactureCliOutput(r,flags(root)),/output-existing-divergent/);
 assert.deepEqual(await readdir(root),[alias]);assert.deepEqual(await readFile(path.join(root,alias)),existing);
 const fake=await loadNodePortableInput([path.join(root,alias)]);assert.notEqual(inspectHandoffPackageV1(fake).status,'valid');
});
