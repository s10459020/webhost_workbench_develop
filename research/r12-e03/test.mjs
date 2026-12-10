import {Knowledge} from './knowledge.mjs';
import assert from 'node:assert/strict';
const id={endpoint:'local',instance:'A',context:'C',build:'B',provenance:'real'};
const policy={runtime:'context',catalog:'context',freeBytes:'fresh',quota:'fresh',revision:'resource',manifest:'resource'};
const results=[];
async function check(name,fn){try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:String(e)})}}
function fixture(){let calls=0;const k=new Knowledge(async item=>{calls++;return {kind:item==='quota'?'unknown':'observed',value:item}},policy);k.activate(id);return {k,calls:()=>calls}}
await check('context reuse',async()=>{const f=fixture();await f.k.get('runtime');await f.k.get('runtime');assert.equal(f.calls(),1)});
await check('concurrent dedup',async()=>{const f=fixture();await Promise.all(Array.from({length:20},()=>f.k.get('catalog')));assert.equal(f.calls(),1)});
await check('phase isolation',async()=>{const f=fixture();await f.k.get('freeBytes',{phase:'plan'});await f.k.get('freeBytes',{phase:'commit'});assert.equal(f.calls(),2)});
await check('unknown not reused as fact',async()=>{const f=fixture();assert.equal((await f.k.get('quota',{phase:'plan'})).kind,'unknown');await f.k.get('quota',{phase:'plan'});assert.equal(f.calls(),2)});
await check('resource and epoch isolation',async()=>{const f=fixture();for(const [resource,epoch] of [['a','1'],['b','1'],['a','2'],['a','2']])await f.k.get('revision',{resource,epoch});assert.equal(f.calls(),3)});
await check('identity isolation',async()=>{const f=fixture();await f.k.get('runtime');f.k.activate({...id,provenance:'simulated'});await f.k.get('runtime');assert.equal(f.calls(),2)});
await check('explicit invalidation',async()=>{const f=fixture();await f.k.get('runtime');f.k.invalidate('runtime');await f.k.get('runtime');assert.equal(f.calls(),2)});
await check('uncertain mutation gate',async()=>{const f=fixture();f.k.markUncertain('a');await assert.rejects(f.k.get('revision',{resource:'a',epoch:'1'}),/RECONCILIATION_REQUIRED/);f.k.reconcile('a');await f.k.get('revision',{resource:'a',epoch:'2'});assert.equal(f.calls(),1)});
await check('inflight invalidation',async()=>{let resolve;const k=new Knowledge(()=>new Promise(r=>resolve=r),policy);k.activate(id);const p=k.get('runtime');await Promise.resolve();k.invalidate('runtime');resolve({kind:'observed',value:'old'});await assert.rejects(p,/STALE_OBSERVATION/)});
await check('inflight context change',async()=>{let resolve;const k=new Knowledge(()=>new Promise(r=>resolve=r),policy);k.activate(id);const p=k.get('runtime');await Promise.resolve();k.activate({...id,context:'D'});resolve({kind:'observed',value:'old'});await assert.rejects(p,/STALE_OBSERVATION/)});
await check('scope required',async()=>{const f=fixture();await assert.rejects(f.k.get('revision'),/SCOPE_REQUIRED/)});
console.log(JSON.stringify(results,null,2));if(results.some(r=>!r.pass))process.exitCode=1;
