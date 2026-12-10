// Real-HTTP whole-workflow T06 harness. Run against an already-started disposable
// transfer profile; it never substitutes mock or chunk-only measurements.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Client} from '../app/client.mjs';
import {TransferWorkbench} from '../core/transfer-workbench.mjs';
import {remoteSnapshot,digest} from '../core/compare.mjs';

const [endpoint,workspace,recovery,variant='new']=process.argv.slice(2);
if(!endpoint||!workspace)throw Error('Usage: node tests/t06_transfer_cost.mjs URL WORKSPACE [RECOVERY] [baseline|new]');
const defs=JSON.parse(fs.readFileSync(new URL('../spec/schemas.json',import.meta.url))).$defs;
const catalog=JSON.parse(fs.readFileSync(new URL('../spec/operations.json',import.meta.url)));
const bytes=(n,seed)=>Uint8Array.from({length:n},(_,i)=>(i*29+seed)%251);
// These are explicitly alternate disposable fixtures. They are not the missing
// Library v02 fixtures and are reported as such by the return evidence.
const fixtures=[
 {name:'small-alternate',path:'sub/t06-small.bin',bytes:bytes(1024,3)},
 {name:'quarter-alternate',path:'sub/t06-quarter.bin',bytes:bytes(16384,7)},
 {name:'full-alternate',path:'sub/t06-full.bin',bytes:bytes(131072,11)},
 {name:'unchanged-alternate',path:'same.txt',bytes:new TextEncoder().encode('same'),unchanged:true}
];
const treeBytes=p=>{if(!p||!fs.existsSync(p))return 0;const s=fs.statSync(p);if(s.isFile())return s.size;if(!s.isDirectory())return 0;return fs.readdirSync(p).reduce((n,x)=>n+treeBytes(path.join(p,x)),0);};
const protectedHashes=()=>Object.fromEntries(['same.txt','remote-only.txt'].map(p=>{const f=path.join(workspace,p);return [p,fs.existsSync(f)?createHash('sha256').update(fs.readFileSync(f)).digest('hex'):null];}));
const originalFetch=globalThis.fetch;
const runTrial=async(fixture,trial)=>{
 const target=path.join(workspace,fixture.path);if(fixture.unchanged){assert(fs.existsSync(target),'FIXTURE_UNAVAILABLE');assert.deepEqual(new Uint8Array(fs.readFileSync(target)),fixture.bytes);}else if(fs.existsSync(target))throw Error('FIXTURE_DIRTY');
 const beforeProtected=protectedHashes(),wire=[];globalThis.fetch=async(input,init)=>{const requestBody=init?.body===undefined?new Uint8Array():init.body instanceof Uint8Array?init.body:new Uint8Array(await new Response(init.body).arrayBuffer());const requestHeaders=Object.fromEntries(new Headers(init?.headers??{}));const started=performance.now();const response=await originalFetch(input,init);const responseBody=new Uint8Array(await response.clone().arrayBuffer());wire.push({requestMedia:requestHeaders['content-type']??null,requestBytes:requestBody.byteLength,responseMedia:response.headers.get('content-type'),responseBytes:responseBody.byteLength,elapsedMs:Number((performance.now()-started).toFixed(3))});return response;};
 try{
  const client=new Client(new URL(endpoint),defs,catalog);const workbench=new TransferWorkbench(client);await workbench.attach(client);await workbench.select([{path:fixture.path,bytes:fixture.bytes}],{complete:true});await workbench.scan();const row=workbench.rows.find(x=>x.path===fixture.path);assert(row,'FIXTURE_UNAVAILABLE');let committed=null;
  if(fixture.unchanged){assert.equal(row.state,'same');}else{assert.equal(row.state,'new');workbench.choose([fixture.path]);await workbench.start();committed=await remoteSnapshot(client);for(const job of workbench.jobs)await workbench.action(job.receipt,'recover');}
  const final=await remoteSnapshot(client);const targetBytes=fs.existsSync(target)?new Uint8Array(fs.readFileSync(target)):null;return {variant,fixture:fixture.name,trial,actualHTTP:true,requests:wire.length,requestBytes:wire.reduce((n,x)=>n+x.requestBytes,0),responseBytes:wire.reduce((n,x)=>n+x.responseBytes,0),wire,committedHash:committed?.entries.find(x=>x.path===fixture.path)?.revision??null,finalHash:targetBytes?await digest(targetBytes):null,finalExists:targetBytes!==null,protectedBefore:beforeProtected,protectedAfter:protectedHashes(),storageBytes:recovery?treeBytes(recovery):null};
 }finally{globalThis.fetch=originalFetch;}
};
const results=[];for(const fixture of fixtures)for(let trial=1;trial<=3;trial++)results.push(await runTrial(fixture,trial));
console.log(JSON.stringify({version:1,variant,fixtureSet:'alternate-not-Library-v02',workflow:'connect-select-scan-plan-commit-recover-final-snapshot',results},null,2));
