import assert from 'node:assert/strict';
import {test} from 'node:test';
import {searchPreview} from '../core/workspace.mjs';
const preview=text=>({resource:{source:'workspace',relativeId:'test.txt'},revision:'revision',text});
test('search is literal, line based, case sensitive and bound to the preview revision',()=>{
 const s=searchPreview(preview('a.b\r\naxb\nA.B\ra.b'),'a.b');assert.deepEqual(s.matches.map(m=>m.line),[1,4]);assert.equal(s.resource.relativeId,'test.txt');assert.equal(s.revision,'revision');
});
test('missing preview, empty query and over-limit query are explicit',()=>{
 assert.equal(searchPreview(null,'a').status,'no-preview');assert.equal(searchPreview(preview('a'),'').status,'empty-query');assert.throws(()=>searchPreview(preview('a'),'x'.repeat(257)),/INVALID_SEARCH/);
});
test('search results bounded; excerpts retain late literal matches',()=>{
 const result=searchPreview(preview(('x'.repeat(900)+'needle\n').repeat(101)),'needle');assert.equal(result.matches.length,100);assert(result.truncated);assert(result.matches.every(m=>m.text.includes('needle')&&m.text.length<=500&&m.excerptTruncated));
});
