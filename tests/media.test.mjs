import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {Client} from '../app/client.mjs';
import {TransferWorkbench} from '../core/transfer-workbench.mjs';

const defs=JSON.parse(readFileSync(new URL('../spec/schemas.json',import.meta.url))).$defs;
const catalog=JSON.parse(readFileSync(new URL('../spec/operations.json',import.meta.url)));
const media='application/vnd.whw.transfer-batch';
const identity={instance:'fixture',context:'context',build:'build',contract:catalog.generation,provenance:'real'};
const response=(q,data)=>new Response(JSON.stringify({contract:catalog.generation,requestId:q.requestId,operation:q.operation,operationVersion:q.operationVersion,context:identity.context,ok:true,data}),{status:200,headers:{'Content-Type':'application/json'}});

test('catalog negotiation selects bounded binary batch and preserves legacy media',async()=>{
 const oldFetch=globalThis.fetch;const seen=[];
 globalThis.fetch=async(_url,init)=>{
  const type=init.headers['Content-Type'];const wire=init.body instanceof Uint8Array?init.body:new Uint8Array(await new Response(init.body).arrayBuffer());let q,raw=new Uint8Array();
  if(type===media){const n=new DataView(wire.buffer,wire.byteOffset,4).getUint32(0,false);assert(n<=2048);q=JSON.parse(new TextDecoder().decode(wire.slice(4,4+n)));raw=wire.slice(4+n);seen.push({type,q,raw,wire});}
  else{q=JSON.parse(new TextDecoder().decode(wire));seen.push({type,q,raw,wire});}
  if(q.operation==='instance.describe')return response(q,identity);
  if(q.operation==='operations.describe')return response(q,{registered:catalog.operations,transports:catalog.transports});
  assert.equal(q.operation,'transfers.chunkBatch');return response(q,{resource:q.input.resource,receipt:q.input.receipt,state:'receiving',received:raw.byteLength,size:q.input.size,revision:null});
 };
 try{
  const c=new Client(new URL('http://127.0.0.1/api.php'),defs,catalog);await c.call('instance.describe');await c.call('operations.describe');
  assert.deepEqual(c.negotiate('transfers.chunkBatch'),catalog.transports[1]);assert.deepEqual(c.negotiate('transfers.chunk',{media:'application/json'}),catalog.transports[0]);
  const raw=new Uint8Array(8192);const input={resource:{source:'workspace',relativeId:'new.bin'},receipt:'a'.repeat(32),before:null,after:'b'.repeat(64),size:8192,offset:0,parts:[{offset:0,size:8192,sha256:'c'.repeat(64)}]};
  const result=await c.call('transfers.chunkBatch',input,{media,raw});assert.equal(result.received,8192);assert.equal(seen.at(-1).type,media);assert.deepEqual(seen.at(-1).q.input,input);assert.equal(new DataView(seen.at(-1).wire.buffer,seen.at(-1).wire.byteOffset,4).getUint32(0,false),new TextEncoder().encode(JSON.stringify(seen.at(-1).q)).byteLength);
  await assert.rejects(c.call('transfers.chunkBatch',input,{media,raw:new Uint8Array(131073)}),/FRAME_RAW_LIMIT/);
 }finally{globalThis.fetch=oldFetch;}
});

test('TransferWorkbench uses negotiated binary transport only when the real catalog advertises it',async()=>{
  const c=new Client(new URL('http://127.0.0.1/api.php'),defs,catalog);c.instance=identity;
 c.negotiate=c.negotiate.bind(c);
 c.cachedCatalog=()=>({registered:catalog.operations,transports:catalog.transports});
 c.call=async()=>{throw Error('unexpected HTTP');};
 const w=new TransferWorkbench(c);await w.attach(c,{reuseConnected:true});assert.equal(w.allowed,true);assert.equal(w.transport.media,media);assert.equal(w.transport.batchBytes,65536);assert.equal(w.transport.rawBytes,131072);
 const calls=[];const failing={instance:identity,cachedCatalog:()=>({registered:catalog.operations,transports:catalog.transports}),negotiate:()=>catalog.transports[1],call:async(...args)=>{calls.push(args[0]);throw Error('TRANSPORT_FAILURE');}};const w2=new TransferWorkbench(failing);await w2.attach(failing,{reuseConnected:true});const bytes=new Uint8Array(8192);await assert.rejects(w2.sendBatch({path:'new.bin',before:null,after:'a'.repeat(64),bytes:8192,receipt:'d'.repeat(32),received:0},{path:'new.bin',bytes}),/TRANSPORT_FAILURE/);assert.deepEqual(calls,['transfers.chunkBatch']);
});
