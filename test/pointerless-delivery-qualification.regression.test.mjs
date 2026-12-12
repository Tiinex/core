import test from 'node:test';
import assert from 'node:assert/strict';
import { projectWorkspaceCarrierHumanOutput, projectBootstrapCarrierHumanOutput } from '../src/tooling/portable/handoff/carrierProjection.js';
import { summarizeHandoffManufactureCliOutput } from '../src/tooling/portable/adapters/cli/cli.handoff-manufacture.js';
import { projectCommonCliDefaultOutput } from '../src/tooling/portable/adapters/cli/cli.common-output.js';

const workspace=(status='ready')=> projectWorkspaceCarrierHumanOutput({ projection:{status,mode:'workspace',routes:[],lineage:{prefix:'tiinex',dimension:'044-1'}} });
const bootstrap=()=>projectBootstrapCarrierHumanOutput({ projection:{status:'ready',mode:'bootstrap',routes:[],workspaces:[],lineage:{prefix:'tiinex',dimension:'044-1'}} });
const summarize=(human,preflight='qualified',status='written',sha256='a'.repeat(64),bytes=123)=>projectCommonCliDefaultOutput(summarizeHandoffManufactureCliOutput({schema:'tiinex.portable.operation.result.v1',operation:'manufacture-handoff-package',status:'ready',verification:{preflight,packageInspection:'valid',roundtrip:'passed'},carrierProjection:{status:'ready',mode:'workspace',routes:[],lineage:{prefix:'tiinex',dimension:'044-1'}},inspection:{workspaces:[]}}, {status,path:'/tmp/tiinex-044-1.handoff-package.zip',bytes,sha256},human,null),{command:'manufacture-handoff-package',surfaceCommand:'handoff',flags:{}},{});

test('workspace pointerless projection declares one canonical payload, never zero',()=>{
 const human=workspace();assert.equal(human.status,'ready');assert.equal(human.normalEmissionBoundary.canonicalFilePayloadCount,1);assert.deepEqual(human.normalEmissionBoundary.allowed,['package-file','generic-start-transport-text']);
 const rec=summarize(human); assert.equal(rec.transport.delivery.state,'qualified-awaiting-host-surface');assert.equal(rec.transport.delivery.hostSurface.claimDeliveredAllowed,false);
 assert.equal(rec.transport.routingText,human.normalInlineRouting.content);assert.match(rec.transport.routingText,/^Handoff package attached\./);assert.doesNotMatch(rec.transport.routingText,/Continue from/);
});
test('bootstrap-only projection declares exactly one ZIP, no route',()=>{
 const human=bootstrap();assert.equal(human.status,'ready');assert.equal(human.normalEmissionBoundary.canonicalFilePayloadCount,1);assert.deepEqual(human.normalEmissionBoundary.allowed,['package-file','generic-start-transport-text']);
 const rec=summarize(human);assert.equal(rec.transport.routingText,human.normalInlineRouting.content);assert.match(rec.transport.routingText,/Start:/);assert.doesNotMatch(rec.transport.routingText,/Continue from/);
});
test('genuinely unqualified preflight stays blocked, even after count correction',()=>{
 const rec=summarize(workspace(),'blocked');assert.equal(rec.transport.delivery.state,'blocked-unqualified-for-host-surface');assert.equal(rec.transport.delivery.hostSurface.claimDeliveredAllowed,false);
});
test('blocked projection does not claim ready or expose normal routing',()=>{assert.equal(workspace('blocked').status,'blocked');assert.equal(summarize(workspace('blocked')).transport.routingText,'');});

test('identical qualified existing transport is eligible for host surfacing with its pinned digest',()=>{
 const rec=summarize(workspace(),'qualified','already-present-identical');
 assert.equal(rec.transport.primary.sha256,'a'.repeat(64));assert.equal(rec.transport.delivery.state,'qualified-awaiting-host-surface');
});

 test('ready manufacture without exact byte identity cannot authorize host surfacing',()=>{
 for(const [hash,size] of [['',123],['a'.repeat(64),0],['a'.repeat(64),'123']]){
 const rec=summarize(workspace(),'qualified','written',hash,size); assert.equal(rec.transport.delivery.state,'blocked-unqualified-for-host-surface');assert.equal(rec.transport.delivery.exactPackageBytesQualified,false);
 }
 });
