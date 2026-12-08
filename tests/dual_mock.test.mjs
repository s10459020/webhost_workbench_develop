import assert from 'node:assert/strict';
import {test, before, after} from 'node:test';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {Client} from '../app/client.mjs';
import {exerciseWorkspace} from './workspace_cases.mjs';
import {EvidenceLedger} from '../core/evidence.mjs';
const defs=JSON.parse(readFileSync(new URL('../spec/schemas.json',import.meta.url))).$defs;
const catalog=JSON.parse(readFileSync(new URL('../spec/operations.json',import.meta.url)));
const processes=[];let urls, clients, identities;
async function start(profile){
 const p=spawn(process.execPath,[new URL('../development/mock/server.mjs',import.meta.url).pathname,profile,'0'],{stdio:['ignore','pipe','inherit']});processes.push(p);
 let timer;try{return await Promise.race([new Promise((resolve,reject)=>{let out='';p.stdout.on('data',chunk=>{out+=chunk;if(out.includes('\n')){try{resolve(JSON.parse(out.split('\n')[0]).url);}catch(e){reject(e);}}});p.once('error',reject);p.once('exit',code=>reject(Error('Mock exited '+code)));}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Mock startup timeout')),5000);})]);}finally{clearTimeout(timer);}
}
const res=relativeId=>({source:'workspace',relativeId});
const vfy=(c,p,operation='resources.readText')=>c.call('operations.verify',{operation,operationVersion:'1',resource:res(p),condition:'readonly'});
const list=(c,p='.')=>c.call('resources.enumerate',{resource:res(p),continuation:null});
const text=(c,p)=>c.call('resources.readText',{resource:res(p)});
const get=async(url,path)=>{const r=await fetch(new URL(path,url));assert.equal(r.status,200);return r;};
const create=(url,mode='simulated')=>new Client(new URL('api',url),defs,catalog,{expectedProvenance:mode});
before(async()=>{urls=await Promise.all(['alpha','beta'].map(start));clients=urls.map(u=>create(u));identities=await Promise.all(clients.map(c=>c.call('instance.describe')));});
after(async()=>{await Promise.all(processes.map(async p=>{if(p.exitCode===null&&p.signalCode===null){const done=once(p,'exit');p.kill();await done;}}));});
test('two live HTTP simulated instances with distinct identities',()=>{assert.notEqual(urls[0],urls[1]);assert.notEqual(identities[0].context,identities[1].context);assert.notEqual(identities[0].instance,identities[1].instance);assert(identities.every(i=>i.provenance==='simulated'));});
test('same frontend, client, ledger and specs served byte-for-byte',async()=>{for(const [path,file] of [['index.html','app/index.html'],['client.mjs','app/client.mjs'],['main.mjs','app/main.mjs'],['evidence.mjs','core/evidence.mjs'],['workspace.mjs','core/workspace.mjs'],['operations.json','spec/operations.json'],['schemas.json','spec/schemas.json']]){const expected=readFileSync(new URL('../'+file,import.meta.url));const actual=await Promise.all(urls.map(async u=>Buffer.from(await(await get(u,path)).arrayBuffer())));assert.deepEqual(actual[0],expected);assert.deepEqual(actual[1],expected);}});
test('explicit simulated mode and neutral relative endpoint',async()=>{for(const u of urls){assert.deepEqual(await(await get(u,'deployment.json')).json(),{provenance:'simulated',endpoint:'./api'});assert.match(await(await get(u,'main.mjs')).text(),/SIMULATED MODE/);}});
test('both instances return typed environment observations, different values',async()=>{const values=await Promise.all(clients.map(c=>c.call('environment.observe',{items:['os','runtime','workspace.freeBytes','product.listEntries','workspace.quota']})));assert.equal(values[0].observations[0].value,'POSIX-like');assert.equal(values[1].observations[0].value,'Windows-like');assert.equal(values[0].observations[2].kind,'observed');assert.equal(values[1].observations[2].kind,'unknown');assert.equal(values[1].observations[3].value,2);assert(values.every(v=>v.observations[4].kind==='unknown'));});
test('operation catalog reflects registration difference',async()=>{const [a,b]=await Promise.all(clients.map(c=>c.call('operations.describe')));assert.equal(a.registered.length,6);assert.equal(b.registered.length,5);assert(!b.registered.some(o=>o.id==='resources.readText'));});
test('common operation executes with different completeness',async()=>{const [a,b]=await Promise.all(clients.map(c=>list(c)));assert.equal(a.complete,true);assert.equal(b.complete,false);assert.equal(b.entries.length,2);assert.equal(b.continuation,null);});
test('available text vs missing adapter in same client flow',async()=>{const [a,b]=await Promise.all(clients.map(c=>vfy(c,'a.txt')));const ledgers=identities.map(i=>{const l=new EvidenceLedger();l.activate(i.instance,i.context,i.build,i.provenance);return l;});assert(ledgers[0].record(a));assert(ledgers[1].record(b));assert.equal(ledgers[0].state(a.key),'available');assert.equal(ledgers[1].state(b.key),'needs_adapter');assert.equal((await text(clients[0],'a.txt')).text,'alpha <script>literal</script>');await assert.rejects(text(clients[1],'a.txt'),/OPERATION_NOT_IMPLEMENTED/);});
test('partial listing remains available; unrelated absent read does not disable list',async()=>{const e=await vfy(clients[1],'.','resources.enumerate');assert.equal(e.outcome,'pass');assert.equal((await list(clients[1])).complete,false);});
test('multi-resource evidence and missing resource isolation',async()=>{const c=clients[0],i=identities[0],l=new EvidenceLedger();l.activate(i.instance,i.context,i.build,i.provenance);const [a,b,m]=await Promise.all(['a.txt','b.txt','missing'].map(p=>vfy(c,p)));for(const e of [a,b,m])assert(l.record(e));assert.equal(l.state(a.key),'available');assert.equal(l.state(b.key),'available');assert.equal(l.state(m.key),'unknown');assert.equal(l.size,3);l.invalidate(b.key);assert.equal(l.state(a.key),'available');assert.equal(l.state(b.key),'unknown');});
test('same resource identity across two synthetic systems does not share evidence',async()=>{const [a,b]=await Promise.all(clients.map(c=>vfy(c,'a.txt')));const l=new EvidenceLedger();let i=identities[0];l.activate(i.instance,i.context,i.build,i.provenance);assert(l.record(a));assert(!l.record(b));assert.equal(l.state(b.key),'unknown');i=identities[1];l.activate(i.instance,i.context,i.build,i.provenance);assert.equal(l.size,0);assert(l.record(b));assert.equal(l.state(a.key),'unknown');});
test('real mode refuses simulated bootstrap (no automatic fallback)',async()=>{for(const u of urls){const c=new Client(new URL('api',u),defs,catalog);await assert.rejects(c.call('instance.describe'),/INVALID_RESPONSE/);assert.equal(c.instance,null);}});
test('simulated evidence cannot enter active real ledger',async()=>{const e=await vfy(clients[0],'a.txt'),l=new EvidenceLedger();l.activate(e.key.instance,e.key.context,e.key.build,'real');assert(!l.record(e));assert.equal(l.state(e.key),'unknown');});
test('context from other simulated system rejected by HTTP handler',async()=>{const c=create(urls[1]);c.instance=identities[0];await assert.rejects(c.call('operations.describe'),/CONTEXT_CHANGED/);assert.equal(c.instance,null);});
test('restart new context rejects previous session',async()=>{const url=await start('alpha'),c=create(url);const n=await c.call('instance.describe');assert.notEqual(n.context,identities[0].context);c.instance=identities[0];await assert.rejects(c.call('operations.describe'),/CONTEXT_CHANGED/);});
test('ordinary missing resource and invalid scope are explicit',async()=>{await assert.rejects(text(clients[0],'missing'),/RESOURCE_NOT_FOUND/);await assert.rejects(text(clients[0],'../outside'),/ACCESS_RESTRICTED/);await assert.rejects(text(clients[0],'/outside'),/ACCESS_RESTRICTED/);});
test('no arbitrary file route and no actual workspace access',async()=>{for(const u of urls){for(const p of ['history/README.md','development/mock/profiles.json','private/operations.json','api.php'])assert.equal((await fetch(new URL(p,u))).status,404);}});

test('same workbench workflow concurrently handles both live synthetic profiles',async()=>{const outcomes=await Promise.all(urls.map((u,i)=>exerciseWorkspace(create(u),{complete:i===0,readState:i===0?'available':'needs_adapter',provenance:'simulated'})));assert.notEqual(outcomes[0].profile,outcomes[1].profile);});
