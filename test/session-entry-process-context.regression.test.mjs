import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { projectExplicitContextReferences } from '../src/tooling/portable/adapters/node/carrierFrontier.discovery.js';

const nativeRoot = '/mnt/data/anchor045_recovery/other-workspaces/native';
const processPath='native/.topics/.processes/session-grounding-and-continuity/001-session-grounding-and-continuity-process.trace.md';
const roots=[
  'native/.topics/.entries/start-entry.trace.md',
  'native/.topics/.entries/explore-entry.trace.md'
];
function check(path) {
  const text=readFileSync(`${nativeRoot}/${path.replace(/^native\//,'')}`,'utf8');
  return projectExplicitContextReferences({contextPath:path,processPath,
    sourceBytesByPath:new Map([[path,text]]),recordsByPath:new Map([[path,{schemaId:'tiinex.entry.session.v1'}]])});
}
for (const path of roots) test(`valid carried Session Entry ${path} is inspectable, not auto-invoked`,()=>{
  const x=check(path);
  assert.notEqual(x.status,'blocked',JSON.stringify(x));
  assert.equal(x.contextSource,path);
  assert.equal(x.sourceSchemaId,'tiinex.entry.session.v1');
  assert.equal(x.invocation,'not-qualified-from-link');
  assert.equal(x.executionAuthority,'not-granted');
  assert.ok(['no-exact-process-reference-observed','exact-process-reference-observed'].includes(x.status));
});
test('unknown fake Entry schema still blocks, rather than becoming a Process authority',()=>{
  const path=roots[0];const text=readFileSync(`${nativeRoot}/${path.replace(/^native\//,'')}`,'utf8');
  const x=projectExplicitContextReferences({contextPath:path,processPath,
    sourceBytesByPath:new Map([[path,text]]),recordsByPath:new Map([[path,{schemaId:'tiinex.entry.unrecognized.v1'}]])});
  assert.equal(x.status,'blocked');assert.equal(x.reason,'context-source-kind-not-authoritative');
});
test('existing legacy generic Entry schema remains eligible as before',()=>{
  const path=roots[0];const text=readFileSync(`${nativeRoot}/${path.replace(/^native\//,'')}`,'utf8');
  const x=projectExplicitContextReferences({contextPath:path,processPath,
    sourceBytesByPath:new Map([[path,text]]),recordsByPath:new Map([[path,{schemaId:'tiinex.entry.v1'}]])});
  assert.notEqual(x.status,'blocked');assert.equal(x.executionAuthority,'not-granted');
});
