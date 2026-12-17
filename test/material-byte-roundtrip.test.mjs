import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createMemoryMaterialStore, materialByteReference, readMaterialBytes } from '../src/public/index.js';
import { materializeArchiveFiles, decodeZipBufferEntries } from '../src/adapters/archive/archive.adapter.js';
import { buildWorkspaceTreeExportBundle } from '../src/export/tree.bundle.js';
import { exportFileMapZipUint8Array, exportTreeZipUint8Array } from '../src/export/package.zip.js';
import { sha256Hex } from '../src/export/package.bytes.js';

const sourceFiles = [
  { path: 'example.workspace.md', data: new Uint8Array([0xef,0xbb,0xbf,...new TextEncoder().encode('# Example\n')]) },
  { path: 'docs/empty.md', data: new Uint8Array() },
  { path: 'docs/bom.md', data: new Uint8Array([0xef,0xbb,0xbf,35,32,65]) },
  { path: 'docs/non-utf8.md', data: new Uint8Array([35,32,255,128]) },
  { path: 'data/empty.txt', data: new Uint8Array() },
  { path: 'data/no-extension', data: new Uint8Array([0,255,128]) },
  { path: 'data/utf8.txt', data: new TextEncoder().encode('Svenska åäö') },
  { path: 'data/non-utf8.txt', data: new Uint8Array([0,255,128]) },
  { path: 'data/image.png', data: new Uint8Array([0,255,128,42]) },
  { path: 'data/large.bin', data: new Uint8Array(600000).fill(13) },
  { path: 'data/nested.zip', data: exportFileMapZipUint8Array([{path:'note.txt',content:'nested'}]) }
];
const golden = exportFileMapZipUint8Array(sourceFiles);
async function intake(bytes=golden, store=createMemoryMaterialStore()) {
  const result = await materializeArchiveFiles([new File([bytes], 'sample.zip')], { materialStore:store });
  assert.equal(result.errors.length,0);
  return { store, result, workspace: {records:result.records, assets:result.assets, workspaceMergedEntries:result.workspaceEntries} };
}
function identity(entries) { return entries.map(x=>[x.path,sha256Hex(x.bytes ?? x.data)]).sort((a,b)=>a[0].localeCompare(b[0])); }

test('ordinary material roundtrip retains exact bytes independently of previews and JSON projection',async()=>{
  const {store,workspace}=await intake();
  const state=JSON.stringify(workspace);
  assert.ok(state.length < 50000, `unexpected state size ${state.length}`);
  const projected=JSON.parse(state);
  for(const a of projected.assets){a.content='different preview';a.dataUrl='data:image/png;base64,AAAA';}
  const bundle=buildWorkspaceTreeExportBundle(projected,{materialReader:store});
  assert.equal(bundle.status,'ready');
  const output=await decodeZipBufferEntries(exportTreeZipUint8Array(bundle));
  assert.deepEqual(identity(output.entries),identity(sourceFiles));
});
test('no store: only independently matching bytes are available; missing material is reported',async()=>{
  const {workspace}=await intake();
  const bundle=buildWorkspaceTreeExportBundle(workspace);
  assert.equal(bundle.status,'degraded');
  assert.ok(bundle.counts.skippedAssets>0);
  assert.ok(bundle.counts.skippedRecords>0);
  const output=await decodeZipBufferEntries(exportTreeZipUint8Array(bundle));
  const expected=new Map(identity(sourceFiles));
  for(const [path,hash] of identity(output.entries)) assert.equal(hash,expected.get(path),path);
});
test('reader scope and byte identity do not leak across stores, and mutable outputs cannot corrupt custody',()=>{
  const store=createMemoryMaterialStore(),other=createMemoryMaterialStore();
  const input=new Uint8Array([1,2,3]);const ref=materialByteReference(input,store);input[0]=42;
  assert.equal(readMaterialBytes(ref,other).state,'unavailable');
  assert.equal(readMaterialBytes(ref,{read:()=>new Uint8Array([4,5,6])}).state,'mismatch');
  const read=readMaterialBytes(ref,store);assert.deepEqual([...read.bytes],[1,2,3]);read.bytes[0]=42;
  assert.deepEqual([...readMaterialBytes(ref,store).bytes],[1,2,3]);store.clear();assert.equal(readMaterialBytes(ref,store).state,'unavailable');
});
test('current edited text is exported rather than silently reverting to its source bytes',async()=>{
  const {store,workspace}=await intake();const record=workspace.records.find(x=>x.path==='docs/bom.md');record.markdown='# Revised';
  const bundle=buildWorkspaceTreeExportBundle(workspace,{materialReader:store});
  const output=await decodeZipBufferEntries(exportTreeZipUint8Array(bundle));
  assert.equal(output.entries.find(x=>x.path===record.path).content,'# Revised');
  assert.deepEqual([...output.entries.find(x=>x.path==='docs/non-utf8.md').bytes],[35,32,255,128]);
});
test('mutating a manufactured raw byte file is detected by existing tree ZIP inspection',async()=>{
  const {store,workspace}=await intake();const bundle=buildWorkspaceTreeExportBundle(workspace,{materialReader:store});
  bundle.files.find(x=>x.path==='data/image.png').data[0]=123;
  assert.throws(()=>exportTreeZipUint8Array(bundle),/bundle.invalid/);
});
test('legacy preview-only binary is not silently serialized as original text; authored empty text remains valid',()=>{
  const bundle=buildWorkspaceTreeExportBundle({assets:[{path:'image.png',size:3,dataUrl:'data:image/png;base64,AAEC'},{path:'empty.txt',size:0,content:''},{path:'text.txt',size:5,content:'hello'}]});
  assert.equal(bundle.counts.skippedAssets,1);assert.equal(bundle.status,'degraded');
  assert.deepEqual(bundle.files.map(x=>x.path),['empty.txt','text.txt']);
});

// Operator supplied sample is intentionally not copied into the source repo.
test('real Capture fixture: exact qualified ordinary tree members', {skip:!process.env.TIINEX_CAPTURE_FIXTURE}, async()=>{
  const bytes=await readFile(process.env.TIINEX_CAPTURE_FIXTURE);
  assert.equal(sha256Hex(bytes),'e19d507fe7c1e93b0f53f7aa48edc6d8b9898196a912eba49d09c564b05f0eac');
  const original=await decodeZipBufferEntries(bytes);assert.equal(original.entries.length,340);
  const {store,workspace}=await intake(bytes);
  assert.equal(workspace.records.length,174);assert.equal(workspace.assets.length,165);assert.equal(workspace.workspaceMergedEntries.length,1);
  const bundle=buildWorkspaceTreeExportBundle(workspace,{materialReader:store});assert.equal(bundle.status,'ready');
  const output=await decodeZipBufferEntries(exportTreeZipUint8Array(bundle));
  assert.deepEqual(identity(output.entries),identity(original.entries));
});

test('a custom collector can supply ordinary material without archive intake or a lifecycle pipeline', async()=>{
  const store=createMemoryMaterialStore();
  const map=new Uint8Array([0,5,255,42]);
  const note=new Uint8Array([0xef,0xbb,0xbf,35,32,65]);
  const records=[{path:'session.md',markdown:'# A',rawMaterial:materialByteReference(note,store,'# A')}];
  const assets=[{path:'map',rawMaterial:materialByteReference(map,store)}];
  const bundle=buildWorkspaceTreeExportBundle({records,assets},{materialReader:store});
  assert.equal(bundle.status,'ready');
  assert.deepEqual(identity((await decodeZipBufferEntries(exportTreeZipUint8Array(bundle))).entries),identity([{path:'session.md',data:note},{path:'map',data:map}]));
});


test('Node Buffer inputs are copied into custody, not retained as mutable slice aliases',()=>{
  const store=createMemoryMaterialStore();const input=Buffer.from([1,2,3]);const ref=materialByteReference(input,store);
  input[0]=42;const result=readMaterialBytes(ref,store);assert.equal(result.state,'available');assert.deepEqual([...result.bytes],[1,2,3]);
  result.bytes[0]=99;assert.deepEqual([...readMaterialBytes(ref,store).bytes],[1,2,3]);
});
test('a collector without a declared text baseline does not implicitly grant a preview edit authority',async()=>{
  const store=createMemoryMaterialStore();const original=new Uint8Array([0xef,0xbb,0xbf,35,32,65]);
  const records=[{path:'note.md',markdown:'different display text',rawMaterial:materialByteReference(original,store)}];
  const output=await decodeZipBufferEntries(exportTreeZipUint8Array(buildWorkspaceTreeExportBundle({records},{materialReader:store})));
  assert.deepEqual([...output.entries[0].bytes],[...original]);
  assert.equal(buildWorkspaceTreeExportBundle({records}).status,'degraded');
});

// Composition trial: the material API is read-only with respect to the host
// workspace; a Node host can use the existing exact, recoverable local change
// transaction for a selected collection. This is not a new placement contract
// or a claim that arbitrary browser collectors already use this transaction.
test('custom collection can coexist with a populated local project using existing scoped commit mechanics',async t=>{
  const {mkdtemp,mkdir,writeFile,readFile,rm}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');const path=await import('node:path');
  const {readAuthorSnapshot,commitQualifiedLocalChanges}=await import('../src/tooling/portable/adapters/node/author.transaction.js');
  const root=await mkdtemp(path.join(tmpdir(),'tiinex-collector-coexist-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const protectedFiles=new Map([
    ['.git/HEAD',Buffer.from('ref: refs/heads/master\n')],['.git/index',Buffer.from([0,44,255])],
    ['src/main.js',Buffer.from('// uncommitted user work\r\n')],['README.md',Buffer.from('existing project')],
    ['.topics/.workspaces/project.workspace.md',Buffer.from('# Existing workspace\n')],
    ['.topics/work/notes.md',Buffer.from('human-authored work')],
    ['.topics/conversations/001-existing.md',Buffer.from('prior observation')],
    ['.topics/conversations/001-existing.bin',Buffer.from([5,4,0,255])]
  ]);
  for(const [rel,bytes] of protectedFiles){await mkdir(path.dirname(path.join(root,rel)),{recursive:true});await writeFile(path.join(root,rel),bytes);}
  const verify=async()=>{for(const [rel,bytes] of protectedFiles)assert.deepEqual(await readFile(path.join(root,rel)),bytes,rel);};
  const store=createMemoryMaterialStore();const material=Buffer.from([1,0,2,255]);
  const bundle=buildWorkspaceTreeExportBundle({assets:[{path:'.topics/conversations/002-new.bin',rawMaterial:materialByteReference(material,store)}]},{materialReader:store});
  const selected=bundle.files[0];assert.equal(bundle.status,'ready');await verify();
  const snapshot=await readAuthorSnapshot(root,selected.path);assert.equal(snapshot.bytes,null);
  // Simulate a user creating this exact path after a collection plan was made.
  await assert.rejects(()=>commitQualifiedLocalChanges({workspaceRoot:root,snapshots:[snapshot],changes:[{snapshot,bytes:Buffer.from(selected.data)}],onPhase:async phase=>{if(phase==='prepared')await writeFile(path.join(root,selected.path),'concurrent human work');}}),/input-drift/);
  assert.equal(await readFile(path.join(root,selected.path),'utf8'),'concurrent human work');await verify();
  // A distinct explicitly selected path can be published, without replacement.
  const dest='.topics/conversations/003-new.bin';const fresh=await readAuthorSnapshot(root,dest);assert.equal(fresh.bytes,null);
  await commitQualifiedLocalChanges({workspaceRoot:root,snapshots:[fresh],changes:[{snapshot:fresh,bytes:Buffer.from(selected.data)}]});
  assert.deepEqual(await readFile(path.join(root,dest)),material);await verify();
  assert.equal(await readFile(path.join(root,selected.path),'utf8'),'concurrent human work');
});

test('literal archive and collector paths preserve whitespace and #; portability renames are explicit',async()=>{
 const paths=[' leading.txt','dir/ leading.txt','dir/trailing.txt ','dir/notes #1.md'];
 const bytes=Uint8Array.of(35,32,65);
 const source=exportFileMapZipUint8Array(paths.map(path=>({path,data:bytes})));
 const {store,workspace}=await intake(source);
 const bundle=buildWorkspaceTreeExportBundle(workspace,{materialReader:store});
 assert.equal(bundle.status,'ready',JSON.stringify(bundle.findings));
 assert.deepEqual((await decodeZipBufferEntries(exportTreeZipUint8Array(bundle))).entries.map(e=>e.path).sort(),paths.sort());
 const rawMaterial=materialByteReference(bytes,store);
 const transformed=buildWorkspaceTreeExportBundle({assets:[{path:'dir/a:b.txt',rawMaterial}]},{materialReader:store});
 assert.equal(transformed.status,'degraded');assert.equal(transformed.files[0].path,'dir/a_b.txt');
 assert.equal(transformed.findings[0].originalPath,'dir/a:b.txt');
 for(const path of ['../outside.txt','/absolute.txt','C:drive.txt'])assert.equal(buildWorkspaceTreeExportBundle({assets:[{path,rawMaterial}]},{materialReader:store}).status,'blocked');
});

test('collision allocation reserves real names before allocating generated names',async()=>{
 const store=createMemoryMaterialStore();const paths=['a.bin','a.bin','a.duplicate-1.bin','a.bin','a.duplicate-2.bin'];
 const assets=paths.map((path,i)=>({path,rawMaterial:materialByteReference(Uint8Array.of(i),store)}));
 const bundle=buildWorkspaceTreeExportBundle({assets},{materialReader:store});
 assert.equal(bundle.status,'degraded');
 assert.deepEqual(bundle.files.map(f=>f.path),['a.bin','a.duplicate-3.bin','a.duplicate-1.bin','a.duplicate-4.bin','a.duplicate-2.bin']);
 const entries=(await decodeZipBufferEntries(exportTreeZipUint8Array(bundle))).entries;
 assert.equal(entries.length,5);assert.deepEqual(entries.map(e=>e.bytes[0]),[0,1,2,3,4]);
});
