import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32 } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { crc32Bytes } from '../src/export/package.bytes.js';
import { exportFileMapZipUint8Array } from '../src/export/package.zip.js';
import { inspectStoredWorkspaceArchiveBytes } from '../src/tooling/portable/handoff/workspaceByteProvider.archive.js';

test('native ZIP CRC is exact for slices, empty data, large bytes and mutation', () => {
  assert.equal(crc32Bytes('123456789'),0xcbf43926);
  assert.equal(crc32Bytes(new Uint8Array()),0);
  for (const n of [1, 15, 4096, 1000000]) {
    const bytes=Uint8Array.from({length:n+2},(_,i)=>i%251);
    const slice=bytes.subarray(1,-1);
    assert.equal(crc32Bytes(slice),crc32(slice));
    const before=crc32Bytes(slice); slice[0]^=255;
    assert.notEqual(crc32Bytes(slice),before);
    assert.equal(crc32Bytes(slice),crc32(slice));
  }
});
test('browser fallback has identical CRC values and ZIP output; corrupt ZIP still rejected', () => {
  const bytesUrl=new URL('../src/export/package.bytes.js',import.meta.url).href;
  const zipUrl=new URL('../src/export/package.zip.js',import.meta.url).href;
  const code=`const out=console.log;globalThis.process=undefined;const {crc32Bytes}=await import(${JSON.stringify(bytesUrl)});const {exportFileMapZipUint8Array}=await import(${JSON.stringify(zipUrl)});const files=[{path:'test.bin',data:Uint8Array.from({length:65536},(_,i)=>i%251)}];out(JSON.stringify({values:[0,1,16,65536].map(n=>crc32Bytes(Uint8Array.from({length:n},(_,i)=>i%251))),zip:Buffer.from(exportFileMapZipUint8Array(files)).toString('base64')}));`;
  const p=spawnSync(process.execPath,['--input-type=module','-e',code],{encoding:'utf8'});
  assert.equal(p.status,0,p.stderr); const actual=JSON.parse(p.stdout);
  assert.deepEqual(actual.values,[0,1,16,65536].map(n=>crc32(Uint8Array.from({length:n},(_,i)=>i%251))));
  const files=[{path:'test.bin',data:Uint8Array.from({length:65536},(_,i)=>i%251)}];
  const zip=exportFileMapZipUint8Array(files);
  assert.equal(Buffer.from(zip).toString('base64'),actual.zip);
  const normalize=path=>({state:'qualified',path});
  assert.equal(inspectStoredWorkspaceArchiveBytes(zip,normalize).state,'qualified');
  zip[40]^=255;
  const invalid=inspectStoredWorkspaceArchiveBytes(zip,normalize);
  assert.equal(invalid.state,'invalid');
  assert.ok(invalid.findings.some(f=>f.code.endsWith('.crc-mismatch')));
});
