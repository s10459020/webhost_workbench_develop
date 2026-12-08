import assert from 'node:assert/strict';
import {Workspace,observationItems} from '../core/workspace.mjs';
// Exactly the same workbench sequence for actual PHP and both synthetic profiles.
export async function exerciseWorkspace(client,{complete,readState,provenance}){
 const w=new Workspace(client);const b=await w.connect();
 assert.equal(b.provenance,provenance);assert.equal(w.info.observations.length,observationItems.length);
 assert.equal(w.catalog().find(o=>o.operation==='resources.readText').registered,readState!=='needs_adapter');
 assert.equal((await w.verify('resources.enumerate')).state,'available');assert.equal(w.listing,null);
 const rootKey=w.key('resources.enumerate');await w.run('resources.enumerate');assert.equal(w.listing.complete,complete);
 assert(w.filter('a.txt').entries.some(e=>e.resource.relativeId==='a.txt'));
 assert.equal(w.filter('no-match').entries.length,0);assert.equal(w.filter('no-match').complete,complete);
 w.select('a.txt');assert.equal(w.catalog().find(o=>o.operation==='resources.enumerate').state,'unknown');
 const aKey=w.key('resources.readText');const a=await w.verify('resources.readText');assert.equal(a.state,readState);
 assert.equal(w.catalog().find(o=>o.operation==='resources.readText').state,readState);
 if(readState==='available'){
  await w.run('resources.readText');assert.equal(w.preview.resource.relativeId,'a.txt');assert.equal(w.search('<script>').matches.length,1);assert.equal(w.search('not present').matches.length,0);assert.equal(w.search('<SCRIPT>').matches.length,0);
  w.select('b.txt');assert.equal(w.preview,null);assert.equal(w.search('beta').status,'no-preview');
  await w.run('resources.readText');assert.equal(w.search('beta').matches.length,1);assert.equal(w.ledger.state(aKey),'available');
 }else{await assert.rejects(w.run('resources.readText'));assert.equal(w.preview,null);assert.equal(w.search('alpha').status,'no-preview');}
 // Failed read/test of one scope never disables unrelated directory evidence.
 assert.equal(w.ledger.state(rootKey),'available');assert.equal(w.listing.scope,'.');
 w.select('missing');assert.equal((await w.verify('resources.enumerate')).state,'unknown');assert.equal(w.ledger.state(rootKey),'available');
 await assert.rejects(w.run('resources.enumerate'));assert.equal(w.listing,null);
 w.select('nested/item.txt');assert.equal(w.parent(),'nested');await w.run('resources.enumerate');assert.equal(w.listing.scope,'nested');assert.equal(w.parent(),'.');await w.run('resources.enumerate');
 w.select('');assert.equal(w.catalog().find(o=>o.operation==='resources.readText').state,null);await assert.rejects(w.run('resources.readText'),/INVALID_INPUT/);
 // Stale context is an actual HTTP rejection, not synthetic injected evidence.
 w.select('.');client.instance={...client.instance,context:'obsolete-context'};
 await assert.rejects(w.run('resources.enumerate'),/CONTEXT_CHANGED/);assert.equal(w.identity,null);assert.equal(w.ledger.size,0);assert.equal(w.preview,null);assert.equal(w.listing,null);
 await w.connect();assert.equal(w.ledger.size,0);assert.equal(w.selected,'.');await w.run('resources.enumerate');assert.equal(w.listing.complete,complete);
 return {profile:b.instance,provenance,complete,readState};
}
