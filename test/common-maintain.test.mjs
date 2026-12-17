import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, symlink } from 'node:fs/promises';
import { runCommonAuthorCli } from '../src/tooling/portable/adapters/cli/cli.common-author.js';
import { runCommonMaintainCli } from '../src/tooling/portable/adapters/cli/cli.maintain.js';
import { discoverWorkspaceArtifactCandidates } from '../src/tooling/portable/adapters/node/workspaceArtifact.discovery.js';
import { inspectPortableLineageIntegrity } from '../src/tooling/portable/lineage/lineage.integrity.plan.js';
import { parseArtifactMarkdown } from '../src/artifacts/artifact.parse.js';
import { sha256Hex } from '../src/export/package.bytes.js';
const runtime={commandInvocation:{executable:process.execPath,entrypoint:'/exact/runtime/tools/tiinex-portable.mjs'}};
const ts='2026-12-10 11:00:00',state='.tiinex/continuation.json';
const body=(title,meaning)=>`# ${title}\n\n## Current Read\n\n${meaning}\n`;
async function fixture(t){
  const base=await mkdtemp(path.join(tmpdir(),'tiinex maintain '));t.after(()=>rm(base,{recursive:true,force:true}));
  const root=path.join(base,'workspace');await mkdir(root);let counter=0;
  const draft=async(text)=>{const p=path.join(base,`draft-${++counter}`);await writeFile(p,text);return p;};
  const create=async(title,meaning,parent)=>{const res=await runCommonAuthorCli({positionals:[root],flags:{body:await draft(body(title,meaning)),schema:'tiinex.topic.v1',directory:'.topics/probes','created-at':ts,...(parent?{parent}:{'no-parent':true})}},runtime);return res.artifact.path;};
  const maintain=flags=>runCommonMaintainCli({positionals:[root],flags},runtime);
  const request=async input=>draft(JSON.stringify(input));
  const read=p=>readFile(path.join(root,p),'utf8');
  const write=(p,text)=>writeFile(path.join(root,p),text);
  const inventory=async()=>{const out={};async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())await walk(p);else out[path.relative(root,p).split(path.sep).join('/')]=sha256Hex(await readFile(p));}}await walk(root);return out};
  const apply=pre=>{const a=pre.apply.invocation.args.slice(2);assert.equal(a.shift(),root);const flags={};while(a.length){const k=a.shift().slice(2);flags[k]=a.length&&!a[0].startsWith('--')?a.shift():true;}return maintain(flags);};
  const assertHealthy=async()=>{const x=await discoverWorkspaceArtifactCandidates({workspaceRoot:root});const records=inspectPortableLineageIntegrity({files:x.files}).artifacts;assert.ok(records.length>0);assert.ok(records.every(a=>a.state==='healthy'),JSON.stringify(records.filter(a=>a.state!=='healthy')));};
  return{root,draft,create,maintain,request,read,write,inventory,apply,assertHealthy};
}
function code(result,c){assert.equal(result.status,'blocked',JSON.stringify(result));assert.ok(result.findings.some(f=>f.code===`portable.maintain.${c}`),JSON.stringify(result.findings));assert.equal(result.written,false);}
test('exact duplicate removal needs no Reduction and clears stale frontier; unrelated bytes unchanged',async t=>{
  const f=await fixture(t),a=await f.create('Same','Stable value.'),b=await f.create('Same','Stable value.');const before=await f.inventory();
  const pre=await f.maintain({remove:b,keep:a,preflight:true});assert.equal(pre.status,'qualified-preflight');assert.equal(pre.changes.length,1);assert.equal(pre.changes[0].sameBody,true);assert.equal(pre.continuation.state,'cleared-removed-frontier');assert.deepEqual(await f.inventory(),before);
  const result=await f.apply(pre);assert.equal(result.status,'qualified');assert.equal(result.summary.removed,1);assert.equal(result.summary.revised,0);const after=await f.inventory();delete before[b];before[state]=after[state];assert.deepEqual(after,before);assert.equal(JSON.parse(await f.read(state)).lastAuthoredPath,undefined);await f.create('Fresh start','Next actual work.');await f.assertHealthy();
});
test('one qualified overlay combines owners, corrects child meaning and Parent, refreshes reviewed grandchild, and updates actual local references',async t=>{
  const f=await fixture(t),a=await f.create('A','Rule A.'),b=await f.create('B','Rule B.'),c=await f.create('Child','Special rule B.',b),g=await f.create('Grandchild','Extra detail.',c),s=await f.create('Referencing owner',`[Old](${path.posix.basename(b)})`);await f.write('README.md',`# Reference\n\n[old](${b})\n`);
  const before=await f.inventory(),oldC=parseArtifactMarkdown(await f.read(c)),oldG=parseArtifactMarkdown(await f.read(g));
  code(await f.maintain({remove:b,keep:a}),'surviving-child-needs-parent-decision');
  const draftA=await f.draft(body('A','Rule A and Rule B.')), draftC=await f.draft(body('Child','Special rule B under combined owner.')), draftS=await f.draft(body('Referencing owner',`[New](${path.posix.basename(a)})`)), draftReadme=await f.draft(`# Reference\n\n[new](${a})\n`);
  const req={remove:[{path:b,keep:a}],revise:[{path:a,body:draftA},{path:c,parent:a,body:draftC},{path:s,body:draftS},{path:'README.md',text:draftReadme}],review:[g]};
  code(await f.maintain({request:await f.request({...req,review:[]})}),'descendant-semantic-review-required');
  code(await f.maintain({request:await f.request({...req,revise:req.revise.slice(0,2)})}),'surviving-local-reference');
  const p=await f.request(req),pre=await f.maintain({request:p,preflight:true});assert.equal(pre.status,'qualified-preflight',JSON.stringify(pre.findings));assert.deepEqual(await f.inventory(),before);
  await f.write('unrelated.txt','new concurrent work');await assert.rejects(()=>f.apply(pre),/plan-drift/);await rm(path.join(f.root,'unrelated.txt'));
  await writeFile(draftA,body('A','Changed after reviewed preflight.'));await assert.rejects(()=>f.apply(pre),/plan-drift/);await writeFile(draftA,body('A','Rule A and Rule B.'));
  const result=await f.apply(pre);assert.equal(result.status,'qualified');assert.equal(result.summary.removed,1);assert.equal(result.summary.revised,5);const after=await f.inventory();assert.equal(after[state],before[state]);assert.equal(after[b],undefined);
  const nc=parseArtifactMarkdown(await f.read(c)),ng=parseArtifactMarkdown(await f.read(g));assert.deepEqual(nc.envelope.current,oldC.envelope.current);assert.equal(nc.envelope.parent.trace,path.posix.basename(a));assert.deepEqual(ng.envelope,oldG.envelope);assert.equal(ng.body.text,oldG.body.text);assert.notEqual(after[g],before[g]);await f.assertHealthy();
});
test('known local links, reference definitions, HTML and quoted literals block removal; immutable external references do not',async t=>{
 const f=await fixture(t),a=await f.create('A','Same.'),b=await f.create('B','Same.');const encoded=b.replace('002','%30%30%32');
 for(const text of [`[link](${encoded}#section)`,`[link]: ${b}\n`, `<a href="${b}">link</a>`, '`'+b+'`']){await f.write('README.md',text);const before=await f.inventory();const result=await f.maintain({remove:b,keep:a,apply:true});assert.equal(result.status,'blocked',JSON.stringify(result));assert.deepEqual(await f.inventory(),before);}
 await f.write('README.md',`[pinned](https://github.com/example/repo/blob/${'a'.repeat(40)}/${b})`);const before=await f.inventory(),pre=await f.maintain({remove:b,keep:a,frontier:a});assert.equal(pre.status,'qualified-preflight',JSON.stringify(pre.findings));await f.apply(pre);assert.equal((await f.inventory())['README.md'],before['README.md']);assert.equal(JSON.parse(await f.read(state)).lastAuthoredPath,a);
});
test('maintenance does not infer a new Parent, delete unqualified files, or accept symlink scope',async t=>{
 const f=await fixture(t),a=await f.create('A','Rule A.');await f.write('README.md','# Ordinary');const before=await f.inventory();await assert.rejects(()=>f.maintain({remove:a}),/retained-owner-or-no-value-reason-required/);code(await f.maintain({remove:'README.md',reason:'No remaining value'}),'removal-not-qualified-local-trace');await assert.rejects(()=>f.maintain({remove:'../escape',reason:'Invalid'}),/invalid-removal-path/);assert.deepEqual(await f.inventory(),before);
 if(process.platform!=='win32'){await symlink(path.join(f.root,'README.md'),path.join(f.root,'alias.md'));await assert.rejects(()=>f.maintain({remove:a,reason:'Obsolete'}),/symlink-reference-scope-unqualified/);await rm(path.join(f.root,'alias.md'));}
 const pre=await f.maintain({remove:a,reason:'Incorrect provisional speculation; no distinct intended value remains'});assert.equal(pre.status,'qualified-preflight');await f.apply(pre);assert.equal(JSON.parse(await f.read(state)).lastAuthoredPath,undefined);
});

test('schema-declared local reference without Markdown link cannot be stranded',async t=>{
 const f=await fixture(t),a=await f.create('A','Retained value.'),b=await f.create('B','Retained value.');
 const ref=path.posix.basename(b),evidence=`# Claim Evidence\n\n## Supported Claim Or Question\n\n- Supported Claim Or Question: A local claim source.\n- Evidence Role: illustrates\n- Claim Reference: ${ref}\n\n## Provenance\n\n- Known Source: Local source\n- Preservation Basis: Workspace file\n- Provenance Limits: Single record\n\n## Evidence Material\n\n- source\n  - Material: ${ref}\n  - Material Kind: trace\n  - Description: Preserved source\n\n## Preservation And Fidelity\n\n- Preservation State: retained\n- Fidelity Notes: Original local record\n- Known Losses: none\n\n## Interpretation Limits\n\n- Does Not Prove: Deployment readiness\n- Not Yet Used As: Independent validation\n- Must Not Be Treated As: Independent acceptance\n`;
 const e=await runCommonAuthorCli({positionals:[f.root],flags:{body:await f.draft(evidence),schema:'tiinex.evidence.v1',directory:'.topics/probes','created-at':ts,'no-parent':true}},runtime);assert.equal(e.status,'qualified');const before=await f.inventory();
 code(await f.maintain({remove:b,keep:a}),'surviving-schema-local-reference');assert.deepEqual(await f.inventory(),before);
 const revised=await f.draft(evidence.replaceAll(ref,path.posix.basename(a))),req=await f.request({remove:[{path:b,keep:a}],revise:[{path:e.artifact.path,body:revised}]});const pre=await f.maintain({request:req});assert.equal(pre.status,'qualified-preflight',JSON.stringify(pre.findings));await f.apply(pre);await f.assertHealthy();
});


test('exact no-change maintenance advises retaining current material; a frontier-only change is still real work',async t=>{
 const f=await fixture(t),a=await f.create('Owner','Existing knowledge.'),b=await f.create('Current frontier','Existing work.');
 const d=await f.draft(body('Owner','Existing knowledge.')),before=await f.inventory();
 const p=await f.maintain({request:await f.request({revise:[{path:a,body:d}]})});
 assert.equal(p.status,'qualified-preflight');assert.deepEqual(p.changes,[]);assert.equal(p.written,false);assert.match(p.nextAction,/No apply or new carrier is needed/);assert.deepEqual(await f.inventory(),before);
 const result=await f.apply(p);assert.equal(result.written,false);assert.match(result.nextAction,/No apply or new carrier is needed/);assert.deepEqual(await f.inventory(),before);
 const q=await f.maintain({request:await f.request({revise:[{path:a,body:d}],frontier:a})});assert.equal(q.status,'qualified-preflight');assert.equal(q.continuation.state,'explicit-frontier');assert.equal(q.continuation.before,b);assert.equal(q.continuation.after,a);assert.doesNotMatch(q.nextAction,/No apply or new carrier is needed/);
 const update=await f.apply(q);assert.equal(update.written,true);assert.equal(JSON.parse(await f.read(state)).lastAuthoredPath,a);const after=await f.inventory();assert.deepEqual({...after,[state]:before[state]},before);
});

test('maintenance surfaces existing ordinary link candidates on actual body changes, not on identical revisions',async t=>{
 const f=await fixture(t),a=await f.create('Owner','Existing knowledge.'),b=await f.create('Other','Independent.');
 await f.write('README.md',`[owner](${a}#condition)\n[duplicate](${a})\n[pinned](https://example.invalid/${b})`);
 const d=await f.draft(body('Owner','Revised meaning.')),before=await f.inventory();const pre=await f.maintain({request:await f.request({revise:[{path:a,body:d}]})});
 assert.equal(pre.status,'qualified-preflight');assert.equal(pre.bodyReferences.candidateCount,1);assert.equal(pre.bodyReferences.candidates[0].path,'README.md');assert.equal(pre.bodyReferences.candidates[0].targets.length,1);assert.deepEqual(await f.inventory(),before);
 await f.apply(pre);const after=await f.inventory();assert.equal(after['README.md'],before['README.md']);assert.equal(after[b],before[b]);
 const same=await f.maintain({request:await f.request({revise:[{path:a,body:d}]})});assert.equal(same.bodyReferences,undefined);assert.deepEqual(same.changes,[]);
});


test('incomplete trace-shaped fixtures outside .topics remain ordinary reference material; owned malformed traces still block',async t=>{
 const f=await fixture(t),a=await f.create('A','Retained value.'),b=await f.create('B','Retired duplicate.');
 const fixturePath='test/fixtures/incomplete.fixture.trace.md';await mkdir(path.join(f.root,'test/fixtures'),{recursive:true});
 const incomplete='# Continuity Context\n\n- Current\n  - Current Schema: tiinex.annotation.v1\n\n---\n\n## Example\n';
 await f.write(fixturePath,incomplete);const before=await f.inventory();
 const pre=await f.maintain({remove:b,keep:a});assert.equal(pre.status,'qualified-preflight',JSON.stringify(pre.findings));assert.deepEqual(await f.inventory(),before);
 await f.write(fixturePath,incomplete+'\n[Still referenced](../../'+b+')\n');code(await f.maintain({remove:b,keep:a}),'surviving-local-reference');
 await f.write(fixturePath,incomplete);const owned='.topics/probes/broken.trace.md';await f.write(owned,incomplete);code(await f.maintain({remove:b,keep:a}),'unrecognized-trace');await rm(path.join(f.root,owned));
 const fresh=await f.maintain({remove:b,keep:a});assert.equal(fresh.status,'qualified-preflight');await f.apply(fresh);assert.equal(await f.read(fixturePath),incomplete);assert.equal((await f.inventory())[fixturePath],before[fixturePath]);
});

test('reference inventory handles escaped source literals without overlapping backtracking', async()=>{
  const {projectResolvableNonMarkdownReferences: scan}=await import('../src/tooling/portable/adapters/node/asset.relocation.inspect.js');
  const source='"'+'\\'.repeat(100)+'\n"../asset.png"';
  assert.ok(scan(source,'src/probe.js').has('asset.png'));
});
