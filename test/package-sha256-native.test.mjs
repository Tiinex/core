import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { sha256Hex } from '../src/export/package.bytes.js';
const digest = value => createHash('sha256').update(value).digest('hex');
test('native SHA-256 preserves portable byte semantics, view offsets and mutable inputs',()=>{
  const vectors=[new Uint8Array(),...Array.from({length:7},(_,i)=>Uint8Array.from({length:[1,55,56,63,64,65,1024*1024][i]},(_,j)=>j%251))];
  for(const v of vectors) assert.equal(sha256Hex(v),digest(v));
  const buffer=Buffer.from([1,2,3,4,5]);const view=new DataView(buffer.buffer,buffer.byteOffset+1,3);
  assert.equal(sha256Hex(view),digest(Buffer.from([2,3,4])));
  assert.equal(sha256Hex('räksmörgås'),digest(Buffer.from('räksmörgås')));
  const old=sha256Hex(buffer);buffer[0]=6;assert.notEqual(sha256Hex(buffer),old);assert.equal(sha256Hex(buffer),digest(buffer));
});
test('portable non-Node fallback produces the same digest at block boundaries',()=>{
  const url=new URL('../src/export/package.bytes.js',import.meta.url).href;
  const expected=[0,1,55,56,63,64,65,65536].map(n=>digest(Uint8Array.from({length:n},(_,i)=>i%251)));
  const p=spawnSync(process.execPath,['--input-type=module','-e',`const out=console.log;globalThis.process=undefined;const {sha256Hex}=await import(${JSON.stringify(url)});out(JSON.stringify([0,1,55,56,63,64,65,65536].map(n=>sha256Hex(Uint8Array.from({length:n},(_,i)=>i%251)))));`],{encoding:'utf8'});
  assert.equal(p.status,0,p.stderr);assert.deepEqual(JSON.parse(p.stdout),expected);
});
