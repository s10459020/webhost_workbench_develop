import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Client} from '../app/client.mjs';
import {TransferWorkbench} from '../core/transfer-workbench.mjs';
import {remoteSnapshot} from '../core/compare.mjs';
const defs=JSON.parse(fs.readFileSync(new URL('../spec/schemas.json',import.meta.url))).$defs;
const catalog=JSON.parse(fs.readFileSync(new URL('../spec/operations.json',import.meta.url)));
const client=()=>new Client(new URL('api.php',process.argv[2]),defs,catalog);
let c=client();let journal;let w=new TransferWorkbench(c,{save:r=>{journal=JSON.stringify(r);}});const id=await w.attach(c);assert(w.allowed);
const original=await remoteSnapshot(c);
const files=[{path:'change.bin',bytes:Uint8Array.from({length:18000},(_,i)=>i%251)},{path:'added.bin',bytes:Uint8Array.from({length:9000},(_,i)=>i%223)},{path:'same.txt',bytes:new TextEncoder().encode('same')}];
await w.select(files);await w.scan();assert.equal(w.rows.find(r=>r.path==='same.txt').state,'same');assert.equal(w.rows.find(r=>r.path==='remote-only.txt').state,'unknown');assert.throws(()=>w.choose(['same.txt']),/UNPLANNABLE/);assert.equal(w.choose(['change.bin','added.bin']).plannedBytes,27000);
// Actual response lost after a successful begin. Keep receipt and immutable selected bytes.
const call=c.call.bind(c);let lost=false;c.call=async(...args)=>{const result=await call(...args);if(!lost&&args[0]==='transfers.begin'){lost=true;throw Error('TRANSPORT_FAILURE');}return result;};await assert.rejects(w.start(),/TRANSPORT_FAILURE/);assert(lost);assert.equal(w.jobs.length,2);assert.equal(w.jobs[0].state,'begin_pending');assert.equal(w.jobs[1].state,'not_started');const receipt=w.jobs[0].receipt;
await assert.rejects(w.select(files),/ACTIVE_TRANSFERS/);assert.throws(()=>w.choose(['added.bin']),/ACTIVE_TRANSFERS/);
c=client();await w.attach(c);assert.equal(c.instance.context,id.context);const firstCall=c.call.bind(c);lost=false;c.call=async(...args)=>{const result=await firstCall(...args);if(!lost&&(args[0]==='transfers.chunkBatch'||args[0]==='transfers.chunk')){lost=true;throw Error('TRANSPORT_FAILURE');}return result;};await assert.rejects(w.resume(receipt),/TRANSPORT_FAILURE/);assert(lost);assert.equal(w.jobs[0].state,'receiving');assert.equal(w.jobs[0].received,0);
c=client();w=new TransferWorkbench(c,{save:r=>{journal=JSON.stringify(r);}});w.restore(JSON.parse(journal));await w.attach(c);await assert.rejects(w.resume(receipt),/LOCAL_CONTENT_CHANGED/);await assert.rejects(w.reattachFiles([{path:'change.bin',bytes:new Uint8Array([0])}]),/LOCAL_CONTENT_CHANGED/);await w.reattachFiles(files);await w.action(receipt,'status');assert.equal(w.jobs[0].received,18000);await w.resume(receipt);assert.equal(w.jobs[0].receipt,receipt);assert.equal(w.jobs[0].state,'updated');await w.resume(w.jobs[1].receipt);assert(w.jobs.every(j=>j.state==='updated'));
const updated=await remoteSnapshot(c);for(const j of w.jobs)assert.equal(updated.entries.find(e=>e.path===j.path).revision,j.after);for(const p of ['same.txt','remote-only.txt'])assert.equal(updated.entries.find(e=>e.path===p).revision,original.entries.find(e=>e.path===p).revision);
// A lost commit reply can be observed through status; explicit recovery verifies original hashes.
for(const j of w.jobs)await w.action(j.receipt,'recover');assert(w.jobs.every(j=>j.state==='recovered'));assert.deepEqual((await remoteSnapshot(c)).entries,original.entries);
await w.select(files);await w.scan();w.choose(['added.bin']);const stale=w.plan;w.plan={...stale,identity:{...stale.identity,context:'other-context'}};await assert.rejects(w.start(),/STALE_PLAN/);assert.equal(w.jobs.length,0);
console.log(JSON.stringify({realHTTP:true,sharedWorkbench:true,selectedBytes:27000,lostBeginResponse:true,lostChunkBatchResponse:true,reconciledBeforeResume:true,reconnect:true,reloadedController:true,unchanged:true,recovered:true,stalePlanRejected:true}));
