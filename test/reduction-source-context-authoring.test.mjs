import test from 'node:test';
import assert from 'node:assert/strict';
import { qualifyReductionSourceContext } from '../src/tooling/portable/reduction/reduction.sourceContext.js';
import { readFileSync } from 'node:fs';

const section = (content) => `# Reduction\n\n## Source Context\n\n${content}\n\n## Carry-Forward State\n\n- Retained.\n\n## Loss And Uncertainty\n\n- None beyond listed sources.\n\n## Validation\n\n- Not yet accepted.`;
const pinned = 'https://github.com/Tiinex/business/blob/b32b926678aaf8861bcfb756eb65a8df5e49ea71/.topics/executive/002-fresh-start-executive-grounding.trace.md';
const digest = '_qvqmcRgAqpV_pKo0yn9iPJCPGw9MQiANazqewuWoJU';
const github = `- business\n  - [002-fresh-start-executive-grounding.trace.md](${pinned})\n    - sha256-base64url-c14n-v2: \`${digest}\``;
const carrier = '- carrier-only\n  - Source: `tiinex-036-sigma-to-anchor.handoff-package.zip::business::.topics/work/local.trace.md`\n    - sha256: `' + 'a'.repeat(64) + '`';
const binary = '- core\n  - [demo.png](https://github.com/Tiinex/core/blob/0123456789abcdef0123456789abcdef01234567/.topics/assets/demo.png)\n    - sha256: `' + 'b'.repeat(64) + '`';

test('Sigma-like navigable exact published sources pass', () => assert.deepEqual(qualifyReductionSourceContext(section(github)).findings, []));
test('carrier-only source uses exact path and raw digest without fake Git', () => assert.deepEqual(qualifyReductionSourceContext(section(carrier)).findings, []));
test('external-runtime reduction can reference exact runtime snapshot identity and digest', () => assert.deepEqual(qualifyReductionSourceContext(section('- runtime\n  - Source: `runtime::run-20261012/session-1`\n    - sha256: `'+ 'a'.repeat(64) + '`')).findings, []));
test('VS Code Workspace can identify its extension-vscode Git repo', () => assert.deepEqual(qualifyReductionSourceContext(section('- vscode\n  - [asset.png](https://github.com/Tiinex/extension-vscode/blob/0123456789abcdef0123456789abcdef01234567/.topics/assets/asset.png)\n    - sha256: `' + 'a'.repeat(64) + '`')).findings, []));
test('binary published source must use raw sha256', () => assert.deepEqual(qualifyReductionSourceContext(section(binary)).findings, []));
test('legacy path-only/free prose fails for new authors', () => assert.equal(qualifyReductionSourceContext(section('- Source: working notes')).qualified, false));
test('raw ledger fails for new authors', () => assert.equal(qualifyReductionSourceContext(section('- core\n  - .topics/work/old.trace.md | sha256 abc | 100 bytes')).qualified, false));
test('missing digest fails', () => assert.equal(qualifyReductionSourceContext(section('- business\n  - [002-fresh-start-executive-grounding.trace.md](' + pinned + ')')).qualified, false));
test('unpinned Git fails', () => assert.equal(qualifyReductionSourceContext(section(github.replace('b32b926678aaf8861bcfb756eb65a8df5e49ea71','master'))).qualified, false));
test('cross-Workspace spoof fails', () => assert.equal(qualifyReductionSourceContext(section(github.replace('- business','- core'))).qualified, false));
test('wrong label fails', () => assert.equal(qualifyReductionSourceContext(section(github.replace('[002-fresh','[999-fresh'))).qualified, false));
test('git text trace must declare c14n', () => assert.equal(qualifyReductionSourceContext(section(github.replace('sha256-base64url-c14n-v2: `'+digest+'`','sha256: `'+ 'a'.repeat(64)+'`'))).qualified, false));
test('empty grouping cannot qualify', () => assert.equal(qualifyReductionSourceContext(section('- business')).qualified, false));

test('portable draft stage validation also rejects the old free-form Source Context', async () => {
  const { validatePortableDraft } = await import('../src/tooling/portable/draft/draft.operations.js');
  const out = validatePortableDraft({path:'.topics/reductions/test.trace.md', schemaId:'tiinex.reduction.v1', markdown:section('- Source: old opaque text')});
  assert.ok(out.findings.some(x => x.code === 'portable.draft.reduction-source-context.invalid'));
});

// The actual consumer permalink and declared self digest, independently read
// from the public pinned commit. This is a grammar test, not a byte receipt.
const consumer = '- sim-block-tower\n  - [001-1-authority-and-liveness.decision.trace.md](https://github.com/Tiinusen/sim-block-tower/blob/26a273deea5a67fdd98c7ac30c276f88e58887d8/.topics/specification/architecture/001-1-authority-and-liveness.decision.trace.md)\n    - sha256-base64url-c14n-v2: `WRpzfH9Qs2Qvc23Jc3Gf5Ku6ACE6l1gw9O8ViTgp08A`';
test('published consumer Reduction sources do not depend on the Tiinex organization', () => {
  const result = qualifyReductionSourceContext(section(consumer));
  assert.equal(result.qualified, true, JSON.stringify(result));
  assert.equal(result.sourceCount, 1);
  assert.equal(result.gitSources[0].repository, 'Tiinusen/sim-block-tower');
  assert.equal(result.gitSources[0].workspace, 'sim-block-tower');
  assert.equal(result.gitSources[0].integrity.value, 'WRpzfH9Qs2Qvc23Jc3Gf5Ku6ACE6l1gw9O8ViTgp08A');
  assert.match(result.boundary, /Syntax validation only/);
});
test('owner-general links retain group, path, immutable commit and digest gates', () => {
  for (const invalid of [consumer.replace('- sim-block-tower','- core'), consumer.replace('/blob/26a273deea5a67fdd98c7ac30c276f88e58887d8/', '/blob/master/'), consumer.replace('/.topics/specification/', '/.topics/../'), consumer.replace('/.topics/specification/', '/.topics/%2e%2e/'), consumer.replace('/.topics/specification/', '/.topics//'), consumer.replace('.trace.md)', '.trace.md?raw=1)'), consumer.replace('github.com/', 'github.com.evil.example/'), consumer.replace('Tiinusen/', 'Tiinusen@evil/'), consumer.replace('WRpzfH9Qs2Qvc23Jc3Gf5Ku6ACE6l1gw9O8ViTgp08A','bad'), consumer.replace('[001-1-authority','[001-2-authority')]) {
    assert.equal(qualifyReductionSourceContext(section(invalid)).qualified, false, invalid);
  }
  assert.equal(qualifyReductionSourceContext(section(consumer+'\n'+consumer)).qualified, false);
  assert.equal(qualifyReductionSourceContext(section('- vscode\n  - [asset.png](https://github.com/Other/extension-vscode/blob/0123456789abcdef0123456789abcdef01234567/.topics/assets/asset.png)\n    - sha256: `' + 'a'.repeat(64) + '`')).qualified, false);
});

test('common author preflight and apply accept a real non-Tiinex permalink, without asserting source qualification', async t => {
  const { mkdtemp, mkdir, writeFile, readFile, readdir, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const path = await import('node:path');
  const { runCommonAuthorCli } = await import('../src/tooling/portable/adapters/cli/cli.common-author.js');
  const { createRecordFromMarkdown } = await import('../src/artifacts/artifact.record.js');
  const { projectReductionComposition } = await import('../src/tooling/portable/reduction/reduction.composition.js');
  const { qualifyReductionGitSourceBinding, locatorFromValue, sha256Text } = await import('../src/tooling/portable/reduction/reduction.shared.js');
  const { validatedC14nV2PrimarySelfDigest } = await import('../src/integrity/integrity.c14nV2.js');
  const { snapshotMatchesScope, proveParentClosure } = await import('../src/tooling/portable/reduction/reduction.eligibility.helpers.js');
  const root = await mkdtemp(path.join(tmpdir(), 'tiinex-reduction-owner-'));
  t.after(() => rm(root, {recursive:true,force:true}));
  const workspace = path.join(root,'workspace'); await mkdir(workspace);
  const body = path.join(root,'body.md');
  const parentPath = '.topics/work/001-source.trace.md';
  const reductionPath = '.topics/work/001-1-reduction.trace.md';
  const flags = { workspace, authors:'Test', 'created-at':'2026-12-06 12:00:00', body };
  await writeFile(body, '# Source\n\n## Objective\n\nPreserve bounded source.\n\n## Done Criteria\n\nExact recovery.\n\n## Scope\n\nFixture only.\n\n## Dependencies\n\nNone.');
  assert.equal((await runCommonAuthorCli({flags:{...flags, schema:'tiinex.task.v1',path:parentPath,'no-parent':true}})).status,'qualified');
  const parent = await readFile(path.join(workspace,parentPath),'utf8');
  const stateBefore = await readFile(path.join(workspace,'.tiinex/continuation.json'));
  const reductionFlags = {...flags,schema:'tiinex.reduction.v1',path:reductionPath,parent:parentPath};
  await writeFile(body, section(consumer));
  const preflight = await runCommonAuthorCli({flags:{...reductionFlags,preflight:true}});
  assert.equal(preflight.status,'qualified-preflight',JSON.stringify(preflight.findings));
  assert.equal(preflight.artifact.written,false);
  assert.deepEqual(await readdir(path.join(workspace,'.topics/work')),['001-source.trace.md']);
  assert.deepEqual(await readFile(path.join(workspace,'.tiinex/continuation.json')),stateBefore);
  assert.equal((await runCommonAuthorCli({flags:reductionFlags})).status,'qualified');
  const externalMd = await readFile(path.join(workspace,reductionPath),'utf8');
  assert.ok(externalMd.includes(consumer));
  const parentRecord = createRecordFromMarkdown(parent,{path:parentPath});
  const external = projectReductionComposition({reduction:reductionPath},{records:[parentRecord,createRecordFromMarkdown(externalMd,{path:reductionPath})]});
  assert.equal(external.state,'unresolved');
  assert.equal(external.boundary.destructiveApplyAuthorized,false);
  // A synthetic, independently bound proof lets us check the recovery path
  // without claiming that the fixture itself was published on GitHub.
  const repository='ExampleOwner/fixture-workspace', commit='a'.repeat(40), group='fixture-workspace';
  const permalink=`https://github.com/${repository}/blob/${commit}/${parentPath}`;
  const self = validatedC14nV2PrimarySelfDigest(parent); assert.equal(self.state,'verified');
  const sourceBody=section(`- ${group}\n  - [001-source.trace.md](${permalink})\n    - sha256-base64url-c14n-v2: \`${self.value}\``);
  await writeFile(body,sourceBody);
  assert.equal((await runCommonAuthorCli({flags:{...reductionFlags,overwrite:true}})).status,'qualified');
  const reduction = createRecordFromMarkdown(await readFile(path.join(workspace,reductionPath),'utf8'),{path:reductionPath});
  const declaration=qualifyReductionSourceContext(sourceBody).gitSources[0];
  const proof={repository,commit,workspace:group,path:parentPath,permalink,digest:sha256Text(parent),qualification:'qualified',basis:'synthetic exact-byte test evidence'};
  const project=(proofs)=>projectReductionComposition({reduction:reductionPath,immutableSources:proofs},{records:[parentRecord,reduction]});
  assert.equal(qualifyReductionGitSourceBinding(declaration,locatorFromValue(proof),parentRecord).qualified,true);
  assert.equal(project([proof]).state,'qualified');
  for(const variant of [{...proof,repository:'DifferentOwner/fixture-workspace'},{...proof,workspace:'other-workspace'},{...proof,commit:'b'.repeat(40)},{...proof,digest:'b'.repeat(64)},{...proof,path:'.topics/other/001-source.trace.md'}]) {
    assert.equal(qualifyReductionGitSourceBinding(declaration,locatorFromValue(variant),parentRecord).qualified,false);
    assert.equal(project([variant]).state,'unresolved',JSON.stringify(variant));
  }
  assert.equal(qualifyReductionGitSourceBinding({...declaration,integrity:{...declaration.integrity,value:'a'.repeat(43)}},locatorFromValue(proof),parentRecord).reason,'source-declared-integrity-mismatch');
  assert.equal(project([]).state,'unresolved');
  assert.equal(snapshotMatchesScope({repository,workspace:group},{repository,workspace:group}),true);
  assert.equal(snapshotMatchesScope({repository,workspace:'wrong'},{repository,workspace:group}),false);
  assert.equal(snapshotMatchesScope({repository:'Other/fixture-workspace',workspace:group},{repository,workspace:group}),false);
  assert.equal(proveParentClosure({leaf:parentRecord,boundaryPath:'.topics/absent.trace.md',graph:{parentsByChild:new Map()},disappearingPaths:new Set([parentPath]),records:[parentRecord],sourceLocators:[proof],endpointProofs:[],snapshots:[{repository,workspace:group,commit,qualified:true}]}).qualified,false);
});

test('destructive eligibility remains distinct and rejects conflicting repository or Workspace evidence', async t => {
  const { mkdtemp, mkdir, writeFile, readFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const path = await import('node:path');
  const { runCommonAuthorCli } = await import('../src/tooling/portable/adapters/cli/cli.common-author.js');
  const { createRecordFromMarkdown } = await import('../src/artifacts/artifact.record.js');
  const { projectReductionDestructiveEligibility } = await import('../src/tooling/portable/reduction/reduction.eligibility.js');
  const { sha256Text } = await import('../src/tooling/portable/reduction/reduction.shared.js');
  const { validatedC14nV2PrimarySelfDigest } = await import('../src/integrity/integrity.c14nV2.js');
  const dir=await mkdtemp(path.join(tmpdir(),'tiinex-reduction-eligibility-owner-')); t.after(()=>rm(dir,{recursive:true,force:true}));
  const workspace=path.join(dir,'workspace');await mkdir(workspace); const body=path.join(dir,'body.md');
  const parentPath='.topics/work/001-source.trace.md', leafPath='.topics/work/001-1-leaf.trace.md', reductionPath='.topics/work/001-2-reduction.trace.md';
  const flags={workspace,body,authors:'Test','created-at':'2026-12-06 12:00:00'};
  const author=async(schema,file,parent,md)=>{await writeFile(body,md);const r=await runCommonAuthorCli({flags:{...flags,schema,path:file,...(parent?{parent}:{'no-parent':true})}});assert.equal(r.status,'qualified',JSON.stringify(r.findings));return createRecordFromMarkdown(await readFile(path.join(workspace,file),'utf8'),{path:file});};
  const task='# Source\n\n## Objective\n\nPreserve source.\n\n## Done Criteria\n\nQualified source.\n\n## Scope\n\nFixture.\n\n## Dependencies\n\nNone.';
  const parent=await author('tiinex.task.v1',parentPath,'',task);
  const leaf=await author('tiinex.task.v1',leafPath,parentPath,task.replace('# Source','# Leaf'));
  const repository='ExampleOwner/fixture-workspace',group='fixture-workspace',commit='a'.repeat(40);
  const url=record=>`https://github.com/${repository}/blob/${commit}/${record.path}`;
  const declaration=`- ${group}\n  - [001-1-leaf.trace.md](${url(leaf)})\n    - sha256-base64url-c14n-v2: \`${validatedC14nV2PrimarySelfDigest(leaf.markdown).value}\``;
  const reduction=await author('tiinex.reduction.v1',reductionPath,parentPath,section(declaration).replace('- Retained.',`- Retained.\n\n### Reduced Leaves / Expansion Boundary\n\n- **Leaf**\n  - Leaf: [leaf](${url(leaf)})\n  - Collapse To: [parent](${url(parent)})\n  - Disposition: retained\n  - Why: Synthetic closure test.`));
  const locator=record=>({repository,workspace:group,commit,path:record.path,permalink:url(record),digest:sha256Text(record.markdown),qualification:'qualified',basis:'synthetic exact-byte evidence'});
  const input={reduction:reductionPath,candidateSet:[{path:leafPath,repository,workspace:group,expectedDigest:sha256Text(leaf.markdown)}],immutableSources:[locator(parent),locator(leaf)],snapshots:[{repository,workspace:group,commit,qualification:'qualified'}],currentnessFacts:[{target:leafPath,state:'closed',currentness:'current',qualification:'qualified',basis:'synthetic closed obligation'}]};
  const material={records:[parent,leaf,reduction]};
  const out=projectReductionDestructiveEligibility(input,material);
  assert.equal(out.state,'eligible',JSON.stringify({blockers:out.blockers,missing:out.missingEvidence,ambiguities:out.ambiguities}));
  for(const snapshot of [{...input.snapshots[0],repository:'WrongOwner/fixture-workspace'},{...input.snapshots[0],workspace:'wrong-workspace'}]) assert.notEqual(projectReductionDestructiveEligibility({...input,snapshots:[snapshot]},material).state,'eligible');
  assert.notEqual(projectReductionDestructiveEligibility({...input,candidateSet:[{...input.candidateSet[0],repository:'WrongOwner/fixture-workspace'}]},material).state,'eligible');
  assert.notEqual(projectReductionDestructiveEligibility({...input,immutableSources:[locator(parent),{...locator(leaf),digest:'b'.repeat(64)}]},material).state,'eligible');
  assert.notEqual(projectReductionDestructiveEligibility(input,{records:[leaf,reduction]}).state,'eligible');
  const {sealC14nV2Self}=await import('../src/integrity/integrity.c14nV2.js');
  const wrongDigest=sealC14nV2Self(reduction.markdown.replace(validatedC14nV2PrimarySelfDigest(leaf.markdown).value,'b'.repeat(43)));
  assert.equal(wrongDigest.state,'sealed');
  const contradicted=projectReductionDestructiveEligibility(input,{records:[parent,leaf,createRecordFromMarkdown(wrongDigest.markdown,{path:reductionPath})]});
  assert.notEqual(contradicted.state,'eligible');
  assert.ok(contradicted.missingEvidence.some(item=>item.code==='source-declared-integrity-mismatch'));
});
