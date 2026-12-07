import test from 'node:test';
import assert from 'node:assert/strict';
import {renderHandoffPackageV1Start} from '../src/tooling/portable/handoff/handoffPackageV1.render.js';
const render = carrierMode => renderHandoffPackageV1Start({carrierMode,createdAt:'2026-10-28 14:25:00',bootstrapArtifactPath:'001-2-bootstrap.trace.md',bootstrapArchivePath:'001-2-bootstrap.zip'});
test('pointerless Start preserves pre-Entry evidence and carries it into later mentor guidance',()=>{
 const s=render('workspace');
 assert.ok(s.indexOf('## Common Pre-Entry Semantic Grounding')<s.indexOf('## Grounding-to-Guidance Continuity'));
 assert.ok(s.indexOf('## Grounding-to-Guidance Continuity')<s.indexOf('## Guided Entry Selection Interpretation'));
 assert.match(s,/The schema-typed inventory is not an inventory of all carried files/);
 assert.match(s,/identify synthesis as derived/);
 assert.match(s,/reuse the \*\*qualified semantic picture already established\*\*/);
 assert.match(s,/do not claim that a later discovery was known at cold start/);
 assert.match(s,/rather than restarting from a generic Tiinex tutorial/);
 assert.match(s,/where the active host actually supports one-action conversational controls/);
 assert.match(s,/If the capability or applicable Target is unqualified/);
 assert.match(s,/do not imply a control commits a Handoff, assigns a Role/);
});
test('bootstrap-only does not hallucinate a rich Workspace context or pre-assign roles',()=>{
 const s=render('bootstrap');
 assert.match(s,/instead of inventing an existing Workspace map/);
 assert.doesNotMatch(s,/reuse the \*\*qualified semantic picture already established\*\*/);
 assert.match(s,/before any durable commitment/);
});
test('formal handoff retains routed Required Context precedence',()=>{
 const s=render('handoff');
 assert.match(s,/re-use|reuse the grounded Required Context/);
 assert.match(s,/may not displace the Handoff or expand recipient authority/);
 assert.doesNotMatch(s,/rather than restarting from a generic Tiinex tutorial/);
});
