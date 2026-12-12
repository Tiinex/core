import test from 'node:test';
import assert from 'node:assert/strict';
import {searchPortableLineage} from '../src/tooling/portable/lineage/lineage.search.js';
const file=(path,body,summary='Routine')=>({path,kind:'record',content:`# Continuity Context\n\n- Current\n  - Summary: ${summary}\n  - Created At: 2026-03-04 04:03:00\n\n---\n\n# Topic\n\n${body}\n\n---\n\n# Continuity Integrity\n\nMetadataOnly 3-4\n`});
test('range discovery searches meaning rather than date, metadata or split digits',()=>{
 const files=[file('001-3-4-unrelated.trace.md','Version 3 and 4 are separate.'),file('002.trace.md','Line 403–409 is a source coordinate.'),file('003.trace.md','Kassörens tid är 3–4 sekunder.'),file('004.trace.md','Another rule is 3 - 4 seconds.')];
 for(const query of ['3–4','3-4','3 — 4']){
 const r=searchPortableLineage({files,query});assert.equal(r.page.total,2);assert.deepEqual(r.matches.map(x=>x.path).sort(),['003.trace.md','004.trace.md']);assert.ok(r.matches.every(x=>x.snippetField==='body'&&/3\s*[-–]\s*4/.test(x.snippet)));
 }
 assert.equal(searchPortableLineage({files,query:'MetadataOnly'}).page.total,0);
 const ordinary=searchPortableLineage({files,query:'kassorens'});assert.equal(ordinary.page.total,1);assert.match(ordinary.matches[0].snippet,/Kassörens/);
});
test('long detail excerpt includes the found term, not unrelated summary',()=>{
 const r=searchPortableLineage({files:[file('001.trace.md',`${'abc '.repeat(180)}TreasureNeedle ${'def '.repeat(180)}`)],query:'TreasureNeedle',filters:{snippetChars:100}});assert.equal(r.page.total,1);assert.match(r.matches[0].snippet,/TreasureNeedle/);assert.equal(r.matches[0].snippetField,'body');
});
test('unfiltered discovery retains summary and explicit path search remains available',()=>{
 const files=[file('001-3-4-owner.trace.md','Separate facts.', 'Owner summary')];
 const result=searchPortableLineage({files}); assert.equal(result.matches[0].snippet,'Owner summary'); assert.equal(result.matches[0].snippetField,'summary');
 const r=searchPortableLineage({files,query:'3–4',filters:{searchFields:['path']}}); assert.equal(r.page.total,1); assert.equal(r.matches[0].snippetField,'path'); assert.match(r.matches[0].snippet,/3-4/);
});
