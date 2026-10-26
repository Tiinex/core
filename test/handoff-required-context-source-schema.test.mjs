import assert from 'node:assert/strict';
import { test } from 'node:test';
import { projectRequiredContext } from '../src/tooling/portable/grounding/grounding.readiness.support.js';

test('exact Required Context retains observed source Current Schema separately from purpose', () => {
  const projected = projectRequiredContext([
    {requirementId:'required:process',name:'execution-process',purpose:'supplies required execution procedure',state:'qualified',sourceSchemaId:'tiinex.task.v1',content:'# source'},
    {requirementId:'required:policy',name:'acceptance-policy',purpose:'supplies required review constraints',state:'qualified',sourceSchemaId:'tiinex.policy.v1',content:'# actual policy'},
    {requirementId:'required:unknown',name:'free-text',purpose:'unclear',state:'qualified',content:'non-artifact source'}
  ], ['all']);
  assert.deepEqual(projected.items.map(item => item.sourceSchemaId), ['tiinex.task.v1','tiinex.policy.v1','']);
  assert.deepEqual(projected.items.map(item => item.state), ['qualified','qualified','qualified']);
  assert.equal(projected.items[0].name, 'execution-process');
  assert.equal(projected.items[0].sourceSchemaId, 'tiinex.task.v1');
  assert.equal(projected.bodiesProjected,3);
});
