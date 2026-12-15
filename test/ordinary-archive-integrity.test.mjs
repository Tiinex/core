import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { decodeZipBufferEntries, fileToArchiveDecodedEntries } from '../src/adapters/archive/archive.adapter.js';
import { exportFileMapZipUint8Array } from '../src/export/package.zip.js';
import { crc32Bytes } from '../src/export/package.bytes.js';
const utf8=s=>new TextEncoder().encode(s);
const fixture=(...rows)=>exportFileMapZipUint8Array(rows.map(([path,text])=>({path,content:text,bytes:utf8(text)})));
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const cd=b=>view(b).getUint32(b.length-6,true);
const dataOffset=b=>30+view(b).getUint16(26,true)+view(b).getUint16(28,true);
function deflated(text,{descriptor=false,declaredSize=utf8(text).length,checksum=crc32Bytes(utf8(text))}={}){
  const data=utf8(text), packed=deflateRawSync(data), name=utf8('deflate.md');
  const head=Buffer.alloc(30+name.length); head.writeUInt32LE(0x04034b50);head.writeUInt16LE(20,4);head.writeUInt16LE(0x800|(descriptor?8:0),6);head.writeUInt16LE(8,8);head.writeUInt16LE(name.length,26);head.set(name,30);
  if(!descriptor){head.writeUInt32LE(checksum,14);head.writeUInt32LE(packed.length,18);head.writeUInt32LE(declaredSize,22);}
  const dd=Buffer.alloc(descriptor?16:0);if(descriptor){dd.writeUInt32LE(0x08074b50);dd.writeUInt32LE(checksum,4);dd.writeUInt32LE(packed.length,8);dd.writeUInt32LE(declaredSize,12);}
  const central=Buffer.alloc(46+name.length);central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(0x800|(descriptor?8:0),8);central.writeUInt16LE(8,10);central.writeUInt32LE(checksum,16);central.writeUInt32LE(packed.length,20);central.writeUInt32LE(declaredSize,24);central.writeUInt16LE(name.length,28);central.set(name,46);
  const e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(1,8);e.writeUInt16LE(1,10);e.writeUInt32LE(central.length,12);e.writeUInt32LE(head.length+packed.length+dd.length,16);
  return Buffer.concat([head,packed,dd,central,e]);
}
test('STORE checks exact payload CRC while preserving verified siblings',async()=>{
 const b=fixture(['ordinary.md','# Good\nvalue: 100'],['sibling.md','# Sibling']);
 const clean=await decodeZipBufferEntries(b);assert.equal(clean.entries[0].content,'# Good\nvalue: 100');b[dataOffset(b)+14]=57;
 const result=await decodeZipBufferEntries(b);assert.deepEqual(result.entries.map(e=>e.path),['sibling.md']);assert.match(result.errors[0].message,/crc-mismatch/);
});
test('DEFLATE validates CRC, actual size and accepts streaming descriptor writers',async()=>{
 const text='Åtgärd 😊 '.repeat(300);for(const descriptor of [false,true]){const r=await decodeZipBufferEntries(deflated(text,{descriptor}));assert.equal(r.entries[0].content,text);assert.equal(r.errors.length,0);}
 for(const opts of [{declaredSize:1},{declaredSize:utf8(text).length+1},{checksum:0}]){const r=await decodeZipBufferEntries(deflated(text,opts));assert.equal(r.entries.length,0);assert.match(r.errors[0].message,/size-mismatch|crc-mismatch/);}
});
test('local name mismatch and central directory corruption do not produce records',async()=>{
 const b=fixture(['ordinary.md','# A']);b[30]=120;const r=await decodeZipBufferEntries(b);assert.equal(r.entries.length,0);assert.match(r.errors[0].message,/local-name-mismatch/);
 const t=fixture(['ordinary.md','# A']);view(t).setUint16(t.length-12,2,true);await assert.rejects(()=>decodeZipBufferEntries(t),/multi-disk|central-entry/);
});
test('ambiguous duplicate normalized paths cannot select an arbitrary member',async()=>{
 const b=fixture(['a.md','# A'],['b.md','# B'],['sibling.md','# S']);const v=view(b);const c=cd(b);const second=c+46+v.getUint16(c+28,true);const local=v.getUint32(second+42,true);b[second+46]=97;b[local+30]=97;
 const r=await decodeZipBufferEntries(b);assert.deepEqual(r.entries.map(e=>e.path),['sibling.md']);assert.equal(r.errors.filter(e=>e.message==='zip.entry-path-ambiguous').length,2);
});
test('structural carrier claim survives failed marker payloads and renamed file',async()=>{
 const b=fixture(['001-tiinex-handoff-package.trace.md','# Package'],['001-1-READ-BEFORE-PROCEEDING.trace.md','# Start'],['001-2-bootstrap.zip','payload']);const v=view(b);let at=cd(b);for(let i=0;i<2;i++){v.setUint16(at+10,99,true);v.setUint16(v.getUint32(at+42,true)+8,99,true);at+=46+v.getUint16(at+28,true);}
 const r=await fileToArchiveDecodedEntries(new File([b],'renamed.zip'));assert.equal(r.diagnostics.handoffCarrierCandidate,true);assert.equal(r.errors.length,2);assert.deepEqual(r.entries.map(e=>e.path),['001-2-bootstrap.zip']);
 assert.equal((await decodeZipBufferEntries(fixture(['ordinary.md','# A']))).diagnostics.handoffCarrierCandidate,false);
});
