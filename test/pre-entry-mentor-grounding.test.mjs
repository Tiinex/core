import test from 'node:test';
import assert from 'node:assert/strict';
import { renderHandoffPackageV1Start } from '../src/tooling/portable/handoff/handoffPackageV1.render.js';
import { projectCommonCliDefaultOutput } from '../src/tooling/portable/adapters/cli/cli.common-output.js';

const start = (carrierMode) => renderHandoffPackageV1Start({carrierMode,createdAt:'2026-10-28 13:00:00',bootstrapArtifactPath:'001-2-bootstrap.trace.md',bootstrapArchivePath:'001-2-bootstrap.zip'});
const orient = (workspaces, routes = []) => projectCommonCliDefaultOutput({status:'ready',schema:'tiinex.fixture',workspaces,routes,entrypoint:{projection:{}}},{command:'orient-handoff-package',positionals:['neutral-carrier.zip']},{});

test('pointerless cold Start prioritizes semantic mentor grounding before purpose Entry without requiring every fulltext file', () => {
  const text = start('workspace');
  const baseline = text.indexOf('## Common Pre-Entry Semantic Grounding');
  const selection = text.indexOf('## Guided Entry Selection Interpretation');
  assert.ok(baseline >= 0 && selection > baseline);
  assert.match(text,/before choosing or applying any Session Entry/);
  assert.match(text,/`groundingBaseline` plus relevant `groundingNavigation` inventory and exact `readExactSource` reads/);
  assert.match(text,/do not.*fulltext-scan every Workspace/);
  assert.match(text,/do not manufacture a governing narrative/);
  assert.match(text,/read-only.*independent of Role selection/);
  assert.match(text,/Scratch Workspace is separate from the evidence/i);
  assert.match(text,/first response should give the person useful context/);
  assert.doesNotMatch(text,/assume an Anchor Role|selected Handoff recipient is Sigma/);
});

test('roleless thin and bootstrap-only Start do not invent a source Workspace or require a Role to assist new users', () => {
  const text=start('bootstrap');
  assert.match(text,/There are no carried source Workspaces to inventory; do not claim one/);
  assert.match(text,/roleless new user may be helped to plan an initial Workspace, Role or Process/);
  assert.match(text,/Ask for the required human choice before committing a durable role/);
  assert.doesNotMatch(text,/qualified multi-Workspace source picture/);
  const empty=orient([]);
  assert.equal(empty.status,'ready');
  assert.equal(empty.groundingBaseline,null);
  assert.equal(empty.groundingNavigation.reusableCatalog.command,'catalog');
  assert.equal(empty.groundingNavigation.readExactRuntimeContent.command,'read-content');
  assert.equal(empty.groundingNavigation.readExactSource,undefined);
  assert.equal(empty.groundingNavigation.entryInventory,undefined);
  assert.equal(empty.authority,null);
});

test('formal route keeps exact routed grounding rather than substituting pointerless navigation', () => {
  const text=start('handoff');
  assert.match(text,/preserve the qualified route and recipient grounding sequence/);
  assert.match(text,/exact `ground --route` Required Context/);
  assert.doesNotMatch(text,/Use the Tooling-projected `groundingBaseline`/);
  const routed=orient([{id:'business',title:'Business',bindingState:'verified'}],[{pointerPath:'route.trace.md',state:'qualified'}]);
  assert.equal(routed.nextAction?.command, 'ground');
  assert.equal(routed.sessionScratch, null);
  // Tooling may expose a reference-only baseline on routed receipts; the routed action still wins.
});

test('pointerless orientation projects shared pre-Entry baseline but never declares a chosen role, Entry or complete semantic understanding', () => {
  const out=orient([{id:'native',title:'Native',bindingState:'verified'},{id:'docs',title:'Docs',bindingState:'verified'}]);
  assert.equal(out.groundingBaseline?.kind,'shared-qualified-workspace-baseline');
  assert.match(out.groundingBaseline?.when||'', /before choosing or applying any Session Entry/);
  assert.match(out.nextAction?.firstWorkBoundary||'', /Before choosing or applying a purpose Entry/);
  assert.equal(out.authority,null);
  assert.equal(out.selection,null);
  assert.equal(out.routes.length,0);
  assert.ok(out.groundingNavigation?.entryInventory);
  assert.ok(out.groundingNavigation?.readExactSource);
  assert.equal(out.groundingBaseline?.command,'discover-carrier-frontier'); // projected invocation, not executed data
});


test('route-less Start and orientation compose independently discovered purpose and host without forging Guided Entry or changing formal routes', () => {
  for (const mode of ['bootstrap','workspace','handoff']) {
    const text = start(mode);
    const method = text.indexOf('## Session Method Composition');
    assert.ok(method > text.indexOf('## Common Pre-Entry Semantic Grounding'));
    assert.ok(method < text.indexOf('## Guided Entry Selection Interpretation'));
    assert.match(text,/purpose Entry \(What\).*Target Entry \(Where\)/);
    assert.match(text,/same qualified purpose and Target methods whether operator-selected or independently discovered/);
    assert.match(text,/not a forged transport selection or Role\/Task\/Handoff authority/);
  }
  assert.match(start('handoff'),/Discover an applicable Target independently from the observed host/);
  const work = orient([{id:'native',title:'Native',bindingState:'verified'}]);
  assert.match(work.nextAction.firstWorkBoundary,/Independently qualify a Target/);
  assert.equal(work.selection,null);
  assert.equal(work.authority,null);
  const blank = orient([]);
  assert.match(blank.nextAction.beforeInitialization,/independently qualify the applicable Target/);
});
