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
const {collectListing}=await import('../core/workspace.mjs');
const resource={source:'workspace',relativeId:'dir'};
const item=name=>({resource:{source:'workspace',relativeId:'dir/'+name},kind:'file',revision:null});
function fake(pages){let i=0;return {call:async()=>pages[i++]};}
const page=(names,complete,continuation)=>({source:'workspace',context:'c',entries:names.map(item),complete,continuation});
test('collect bounded pages; terminal complete requires all pages',async()=>{const p=[page(['a'],false,'cursor1'),page(['b'],true,null)];const v=await collectListing(fake(p),resource);assert.equal(v.complete,true);assert.deepEqual(v.entries.map(x=>x.resource.relativeId),['dir/a','dir/b']);assert.equal((await collectListing(fake(p),resource,{maxEntries:1})).complete,false);assert.equal((await collectListing(fake(p),resource,{maxPages:1})).complete,false);assert.equal((await collectListing(fake([p[0],page(['b'],false,null)]),resource)).complete,false);});
test('reject repeated cursor, duplicate entry, off-scope and false complete',async()=>{for(const pages of [[page(['a'],false,'x'),page(['b'],false,'x')],[page(['a'],false,'x'),page(['a'],true,null)],[{...page([],true,null),entries:[{...item('a'),resource:{source:'workspace',relativeId:'elsewhere'}}]}],[page(['a'],true,'x')],[page([],false,'x')]])await assert.rejects(collectListing(fake(pages),resource),/INVALID_RESPONSE/);});
test('directory change never yields an accumulated complete result',async()=>{let count=0;await assert.rejects(collectListing({call:async()=>{if(count++===0)return page(['a'],false,'x');throw Error('LIST_CHANGED');}},resource),/LIST_CHANGED/);});
