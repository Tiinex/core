import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { runCommonAuthorCli } from '../src/tooling/portable/adapters/cli/cli.common-author.js';
import { discoverWorkspaceArtifactCandidates } from '../src/tooling/portable/adapters/node/workspaceArtifact.discovery.js';
import { inspectPortableLineageIntegrity } from '../src/tooling/portable/lineage/lineage.integrity.plan.js';
import { parseArtifactMarkdown } from '../src/artifacts/artifact.parse.js';
import { canonicalC14nV2SelfState, sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { sha256Hex } from '../src/export/package.bytes.js';
const runtime={commandInvocation:{executable:process.execPath,entrypoint:'/exact/runtime/tools/tiinex-portable.mjs'}};
const ts='2026-12-08 12:00:00';
async function fixture(t){
  const base=await mkdtemp(path.join(tmpdir(),'tiinex body revision '));t.after(()=>rm(base,{recursive:true,force:true}));
  const root=path.join(base,'workspace');await mkdir(root);const body=path.join(base,'body.md');const reviewPath=path.join(base,'review.json');
  const invoke=flags=>runCommonAuthorCli({positionals:[root],flags:{body,...flags}},runtime);
  const call=async(text,flags)=>{await writeFile(body,text);return invoke(flags)};
  const create=(title,extra={})=>call(`# ${title}\n\n## Current Read\n\nOriginal meaning.\n`,{schema:'tiinex.topic.v1',directory:'.topics/probes','created-at':ts,summary:`Distinct summary for ${title}`,why:'Evidence-based record',authors:'Fixture author',status:'draft/local',...extra});
  const read=p=>readFile(path.join(root,p),'utf8');
  const inventory=async()=>{const out={};async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())await walk(p);else out[path.relative(root,p)]=sha256Hex(await readFile(p));}}await walk(root);return out};
  const apply=(pre,field='apply',review)=>{const a=pre.revisionContinuation[field].invocation.args.slice(2);assert.equal(a.shift(),root);const flags={};while(a.length){const k=a.shift().slice(2);flags[k]=a.length&&!a[0].startsWith('--')?a.shift():true}if(review)flags['revision-review']=review;return invoke(flags)};
  return{root,body,reviewPath,invoke,call,create,read,inventory,apply};
}
const revised='# Improved title\n\n## Current Read\n\nClarified meaning and current source.\n';
test('short exact body revision retains metadata, Parent witness, working continuation and binds apply to exact before/after hashes',async t=>{
  const f=await fixture(t);const a=await f.create('Parent',{'no-parent':true});const b=await f.create('Child',{parent:a.artifact.path});const other=await f.create('Working frontier',{'no-parent':true});
  const old=await f.read(b.artifact.path);const before=await f.inventory();const flags={path:b.artifact.path,overwrite:true,preflight:true};
  const pre=await f.call(revised,flags);assert.equal(pre.status,'qualified-preflight');assert.equal(pre.bodyRevision.localWriteReady,true);assert.equal(pre.revisionContinuation.state,'exact-body-revision-proposed');assert.equal(pre.artifact.schemaId,'tiinex.topic.v1');assert.equal(pre.artifact.parentPath,a.artifact.path);assert.deepEqual(await f.inventory(),before);
  await writeFile(f.body,revised+'\nChanged after review.');await assert.rejects(()=>f.apply(pre),/candidate-drift/);assert.deepEqual(await f.inventory(),before);
  await writeFile(f.body,revised);const result=await f.apply(pre);assert.equal(result.status,'qualified');assert.equal(result.bodyRevision.continuationState,'preserved');const now=await f.read(b.artifact.path);const after=await f.inventory();
  assert.deepEqual(parseArtifactMarkdown(now).envelope,parseArtifactMarkdown(old).envelope);assert.equal(parseArtifactMarkdown(now).title,'Improved title');assert.equal(now.split('\n---\n')[0],old.split('\n---\n')[0]);assert.equal(canonicalC14nV2SelfState(now).state,'verified');
  assert.equal(after[b.artifact.path],pre.revisionImpact.afterSha256);assert.deepEqual({...after,[b.artifact.path]:before[b.artifact.path]},before);assert.equal(JSON.parse(await f.read('.tiinex/continuation.json')).lastAuthoredPath,other.artifact.path);
  await assert.rejects(()=>f.apply(pre),/preimage-drift/);assert.deepEqual(await f.inventory(),after);
  const same=await f.call(revised,flags);assert.equal(same.revisionImpact.state,'no-byte-change');assert.equal(same.bodyRevision.localWriteReady,true);assert.match(same.nextAction,/No apply or new carrier is needed/);const sameResult=await f.apply(same);assert.equal(sameResult.artifact.written,false);assert.equal(sameResult.artifact.predecessor.disposition,'unchanged');assert.match(sameResult.nextAction,/retained without an artifact write/);assert.deepEqual(await f.inventory(),after);
});
test('body revision of Parent projects incomplete copyable review input, refuses missing or fabricated approval, and commits only reviewed descendant closure',async t=>{
  const f=await fixture(t);const a=await f.create('Owner',{'no-parent':true});const b=await f.create('Dependent',{parent:a.artifact.path});const c=await f.create('Other',{'no-parent':true});const before=await f.inventory();const flags={path:a.artifact.path,overwrite:true};
  const pre=await f.call(revised,{...flags,preflight:true});assert.equal(pre.bodyRevision.localWriteReady,false);assert.equal(pre.revisionContinuation.state,'explicit-semantic-review-required');const template=pre.revisionContinuation.reviewTemplate;assert.equal(template.planSha256,pre.revisionImpact.closureReview.planSha256);assert.deepEqual(template.groups,[{paths:[b.artifact.path],semanticDisposition:null,semanticAuthority:null,reason:null}]);assert.deepEqual(await f.inventory(),before);
  await assert.rejects(()=>f.call(revised,flags),/body-revision.review-required/);await writeFile(f.reviewPath,JSON.stringify(template));await assert.rejects(()=>f.apply(pre,'applyReviewed',f.reviewPath),/stale-or-incomplete-explicit-approval/);assert.deepEqual(await f.inventory(),before);
  for(const g of template.groups)Object.assign(g,{semanticDisposition:'qualified-semantic-decision',semanticAuthority:'Synthetic fixture owner review',reason:'The actual dependent meaning was reviewed and remains applicable.'});await writeFile(f.reviewPath,JSON.stringify(template));
  const childBefore=await f.read(b.artifact.path);const result=await f.apply(pre,'applyReviewed',f.reviewPath);assert.equal(result.revisionReview.state,'committed-reviewed-local-closure');const childAfter=await f.read(b.artifact.path);assert.equal(childBefore.split('\n# Continuity Integrity')[0],childAfter.split('\n# Continuity Integrity')[0]);assert.equal((await f.inventory())['.tiinex/continuation.json'],before['.tiinex/continuation.json']);assert.equal((await f.inventory())[c.artifact.path],before[c.artifact.path]);const material=await discoverWorkspaceArtifactCandidates({workspaceRoot:f.root});assert.ok(inspectPortableLineageIntegrity({files:material.files}).artifacts.every(a=>a.state==='healthy'));
});
test('body revision cannot become new creation, change metadata or schema, or refresh an unhealthy/unknown local closure',async t=>{
  const f=await fixture(t);const a=await f.create('Owner',{'no-parent':true});const flags={path:a.artifact.path,overwrite:true,preflight:true};const before=await f.inventory();
  for(const bad of [{path:'.topics/probes/999-missing.trace.md',overwrite:true},{directory:'.topics/probes',overwrite:true},{...flags,title:'Invented'},{...flags,authors:'Invented'},{...flags,'no-parent':true},{...flags,'expected-before-sha256':'bad'},{...flags,schema:''}])await assert.rejects(()=>f.call(revised,bad));
  await assert.rejects(()=>f.call(revised+'\n# Continuity Integrity\n\nFake\n',flags),/body-only-required/);assert.deepEqual(await f.inventory(),before);
  const unknown=path.join(f.root,'.topics/probes/999-unknown.trace.md');await writeFile(unknown,'Unrecognized local trace');const pre=await f.call(revised,flags);assert.equal(pre.bodyRevision.localWriteReady,false);assert.equal(pre.revisionContinuation.state,'inspect-before-revision');const snapshot=await f.inventory();await assert.rejects(()=>f.call(revised,{...flags,preflight:false}),/review-required/);assert.deepEqual(await f.inventory(),snapshot);await rm(unknown);
  // An exact but differently pinned schema must not be silently promoted by the shortcut.
  const original=await f.read(a.artifact.path);const oldRef=parseArtifactMarkdown(original).envelope.current.schema.target;const changed=sealC14nV2Self(original.replace(oldRef,oldRef.replace(/\/blob\/[a-f0-9]{40}\//,'/blob/'+ '0'.repeat(40)+'/'))).markdown;assert.notEqual(changed,original);await writeFile(path.join(f.root,a.artifact.path),changed);const changedBefore=await f.inventory();await assert.rejects(()=>f.call(revised,flags),/schema-reference-change/);assert.deepEqual(await f.inventory(),changedBefore);
});
test('new local dependent after leaf preflight blocks the bound apply; no continuation or bytes lost',async t=>{
  const f=await fixture(t);const a=await f.create('Owner',{'no-parent':true});const pre=await f.call(revised,{path:a.artifact.path,overwrite:true,preflight:true});assert.equal(pre.bodyRevision.localWriteReady,true);await f.create('New dependent',{parent:a.artifact.path});await writeFile(f.body,revised);const before=await f.inventory();await assert.rejects(()=>f.apply(pre),/review-required/);assert.deepEqual(await f.inventory(),before);
});

test('body revision surfaces ordinary referring owners without converting them into Parent approval',async t=>{
  const f=await fixture(t);const owner=await f.create('Owner',{'no-parent':true});const ref=await f.create('Referring root',{'no-parent':true});const child=await f.create('Formal child',{parent:ref.artifact.path});
  const relative=path.posix.basename(owner.artifact.path);
  const d=await f.call(`# Referring root\n\nSee [owner](${relative}#conditions) and [again](${relative}).\n`,{path:ref.artifact.path,overwrite:true,preflight:true});
  // Use existing explicit review for the actual formal child, not for the link.
  const review=d.revisionContinuation.reviewTemplate;
  for(const g of review.groups)Object.assign(g,{semanticDisposition:'qualified-semantic-decision',semanticAuthority:'Fixture review',reason:'The actual child meaning remains applicable.'});
  await writeFile(f.reviewPath,JSON.stringify(review));await f.apply(d,'applyReviewed',f.reviewPath);
  const pre=await f.call(revised,{path:owner.artifact.path,overwrite:true,preflight:true});
  assert.equal(pre.bodyRevision.localWriteReady,true);assert.equal(pre.revisionImpact.descendantCount,0);
  assert.equal(pre.revisionImpact.bodyReferences.candidateCount,1);assert.deepEqual(pre.revisionImpact.bodyReferences.candidates.map(c=>c.path),[ref.artifact.path]);
  assert.equal(pre.revisionImpact.bodyReferences.candidates[0].targets[0].target,owner.artifact.path);
  assert.match(pre.revisionImpact.bodyReferences.boundary,/not Parent closure, mandatory review/);
  const before=await f.inventory();await f.apply(pre);const after=await f.inventory();assert.equal(after[ref.artifact.path],before[ref.artifact.path]);assert.equal(after[child.artifact.path],before[child.artifact.path]);
});
