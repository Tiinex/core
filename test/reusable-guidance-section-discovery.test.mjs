import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runPortableCli } from '../src/tooling/portable/adapters/cli/cli.run.js';
import { discoverGuidanceSections, readExactBodySection } from '../src/tooling/portable/content/contentSource.sections.js';
import { discoverLocalTiinexContentSource } from '../src/tooling/portable/adapters/node/contentSource.discovery.js';
import { sealC14nV2Self } from '../src/integrity/integrity.c14nV2.js';
import { C14N_V2_VALIDATOR_TARGET } from '../src/integrity/integrity.methodReference.js';
import { currentSchemaTarget } from './helpers/current-schema-targets.mjs';
const digest = value => createHash('sha256').update(value).digest('hex');
const sourceId = '@fixture/section-discovery';
const sourcePath = '.topics/documentation/001-example.trace.md';
const qualified = body => sealC14nV2Self(`# Continuity Context\n\n- Envelope Schema: [tiinex.root.v1](${currentSchemaTarget('tiinex.root.v1')})\n- Current\n  - Current Schema: [tiinex.topic.v1](${currentSchemaTarget('tiinex.topic.v1')})\n  - Created At: 2026-09-24 01:00:00\n  - Authors: Fixture\n  - Summary: Fixture envelope-exclusive-secret.\n  - Status: ready/local\n\n---\n\n# Example guidance\n\n${body}\n\n# Continuity Integrity\n\n- [sha256-base64url-c14n-v2](${C14N_V2_VALIDATOR_TARGET})\n  - Towards: self\n  - Value: \n`).markdown;
async function fixture(t, body) {
  const root = await mkdtemp(path.join(tmpdir(),'tiinex-section-discovery-'));
  t.after(() => rm(root,{recursive:true,force:true}));
  await mkdir(path.join(root,'.topics/documentation'),{recursive:true});
  await writeFile(path.join(root,'package.json'),JSON.stringify({name:sourceId,version:'1.0.0',tiinex:{contentSource:{}}}));
  const text = qualified(body);
  await writeFile(path.join(root,sourcePath),text);
  const contentSource = await discoverLocalTiinexContentSource({root});
  assert.equal(contentSource.status,'ready');
  const runtime = {contentSources:[contentSource],commandInvocation:{executable:process.execPath,entrypoint:'/runtime/tools/tiinex-portable.mjs'}};
  const invoke = async (...args) => {const output=[];const code=await runPortableCli(args,{log:x=>output.push(x),error:x=>output.push(x)},runtime);assert.equal(output.length,1);return {code,output:JSON.parse(output[0])};};
  return {runtime,invoke,text,sha256:digest(text)};
}

test('brief query discovers actual body guidance and projects exact section reads without creating an operation gate',async t=>{
  const f=await fixture(t,'## Review\n\nExisting goal.\n\n### Completion Signal\n\nPreserve the delegated intent during övergång.\n\n## Other\n\nUnrelated.');
  const base=await f.invoke('catalog','--brief','--json'); assert.equal(base.code,0); assert.equal(base.output.guidance,undefined);
  const r=await f.invoke('catalog','--brief','--json','--query','delegated intent'); assert.equal(r.code,0);
  assert.equal(r.output.documentation.entries.length,0); // metadata search unchanged
  assert.equal(r.output.guidance.matching,1); const hit=r.output.guidance.matches[0];
  assert.equal(hit.section,'Completion Signal');assert.equal(hit.matchField,'body');assert.equal(hit.sourceSha256,f.sha256);assert.equal(hit.readMode,'section');
  assert.deepEqual(hit.read.args.slice(1),['read-content','--source',sourceId,'--path',sourcePath,'--expected-sha256',f.sha256,'--section','Completion Signal']);
  const read=await f.invoke(...hit.read.args.slice(1));assert.equal(read.code,0);assert.equal(read.output.projection,'exact-body-section');assert.equal(read.output.excerpt,'### Completion Signal\n\nPreserve the delegated intent during övergång.');assert.equal(read.output.excerptSha256,digest(read.output.excerpt));assert.equal(read.output.content,undefined);
  const whole=await f.invoke('read-content','--source',sourceId,'--path',sourcePath);assert.equal(whole.output.content,f.text);assert.equal(whole.output.excerpt,undefined);
  const excluded=await f.invoke('catalog','--brief','--json','--query','envelope-exclusive-secret');assert.equal(excluded.output.guidance.matching,0);
  const stale=await f.invoke('read-content','--source',sourceId,'--path',sourcePath,'--section','Completion Signal','--expected-sha256','0'.repeat(64));assert.equal(stale.code,2);assert.equal(stale.output.reasonCode,'source-digest-mismatch');assert.equal(stale.output.excerpt,undefined);
  const malformed=await f.invoke('read-content','--source',sourceId,'--path',sourcePath,'--section','Completion Signal');assert.equal(malformed.code,2);assert.equal(malformed.output.reasonCode,'section-read-arguments-invalid');
});

test('duplicate and oversized headings project guarded full reads; missing and stale sections never truncate or substitute',async t=>{
 const f=await fixture(t,`## Duplicate\n\nneedle one\n\n## Duplicate\n\nneedle two\n\n## Huge\n\nneedle ${'ö'.repeat(6200)}`);
 const r=await f.invoke('catalog','--brief','--json','--query','needle');assert.equal(r.output.guidance.matching,3);
 for(const hit of r.output.guidance.matches){assert.equal(hit.readMode,'full-source');assert.ok(!hit.read.args.includes('--section'));assert.ok(hit.read.args.includes(f.sha256));}
 for(const [section,reason] of [['Duplicate','section-missing-or-ambiguous'],['Huge','section-too-large-read-exact-source'],['Absent','section-missing-or-ambiguous']]){
  const v=await f.invoke('read-content','--source',sourceId,'--path',sourcePath,'--expected-sha256',f.sha256,'--section',section);assert.equal(v.code,2);assert.equal(v.output.reasonCode,reason);assert.equal(v.output.excerpt,undefined);
 }
 const bad=f.text.replace('needle one','needle tampered');assert.equal(readExactBodySection({content:bad,sha256:digest(bad)},'Duplicate',digest(bad)).reason,'artifact-self-integrity-or-envelope-unverified');
 const ambiguous=discoverGuidanceSections({contentSources:[...f.runtime.contentSources,...f.runtime.contentSources],candidates:[{sourceId,sourcePath}],query:'needle'});assert.equal(ambiguous.unavailable,1);assert.equal(ambiguous.matching,0);
});

test('query limits are explicit and result bounds preserve counts without duplicate ancestor hits',async t=>{
 const f=await fixture(t,Array.from({length:15},(_,i)=>`## Section ${i}\n\nneedle`).join('\n\n'));
 const r=await f.invoke('catalog','--brief','--json','--query','needle');assert.equal(r.output.guidance.matching,15);assert.equal(r.output.guidance.shown,12);assert.equal(r.output.guidance.omitted,3);
 const broad=await f.invoke('catalog','--brief','--json','--query','x'.repeat(257));assert.equal(broad.output.guidance.state,'not-searched');
});


test('focused guidance reuses the same matches and narrows only to explicit reusable source scope',async t=>{
 const f=await fixture(t,'## Review\n\nKeep the delegated goal.');
 const full=await f.invoke('catalog','--brief','--json','--query','delegated goal');
 const focused=await f.invoke('catalog','--view','guidance','--query','delegated goal','--source',sourceId,'--path',sourcePath,'--json');assert.equal(focused.code,0);assert.deepEqual(focused.output.guidance.matches,full.output.guidance.matches);assert.equal(focused.output.sources,undefined);assert.equal(focused.output.guidance.inspected,1);
 for(const args of [['--path',sourcePath],['--source','@missing'],['--source',sourceId,'--path','missing.trace.md']]) {const r=await f.invoke('catalog','--view','guidance','--query','delegated goal','--json',...args);assert.equal(r.code,2);assert.equal(r.output.guidance,undefined);}
});
