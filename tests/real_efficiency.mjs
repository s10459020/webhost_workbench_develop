import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Client} from '../app/client.mjs';
import {Workspace} from '../core/workspace.mjs';
import {TransferWorkbench} from '../core/transfer-workbench.mjs';
import {remoteSnapshot, selectedSnapshot, makePlan, recheckPlan} from '../core/compare.mjs';
const defs=JSON.parse(fs.readFileSync(new URL('../spec/schemas.json',import.meta.url))).$defs;
const catalog=JSON.parse(fs.readFileSync(new URL('../spec/operations.json',import.meta.url)));
const [url,workspace]=process.argv.slice(2);
const c=new Client(new URL('api.php',url),defs,catalog), calls=[];
const original=c.call.bind(c);c.call=async(op,input)=>{calls.push({op,input});return original(op,input);};
const w=new Workspace(c);await w.connect();assert.equal(calls.length,3);
const t=new TransferWorkbench(c);await t.attach(c,{reuseConnected:true});assert(t.allowed);assert.equal(calls.length,3);
const copy=c.cachedCatalog();copy.registered.length=0;assert(c.cachedCatalog().registered.length>0);
const before=calls.length;await c.call('operations.describe');assert.equal(calls.length,before+1); // Tests remain an actual operation.
const files=[{path:'change.bin',bytes:new TextEncoder().encode('updated')},{path:'new.bin',bytes:new Uint8Array([1,2,3])}];
await t.select(files);await t.scan();t.choose(['change.bin','new.bin']);const plan=t.plan;
const pre=calls.length;const scoped=await remoteSnapshot(c,{revisionPaths:plan.changes.map(x=>x.path)});const used=calls.slice(pre);assert.equal(used.filter(x=>x.op==='operations.describe').length,0);assert.equal(used.filter(x=>x.op==='instance.describe').length,2);assert(used.some(x=>x.op==='resources.enumerate'));const fingerprints=used.filter(x=>x.op==='resources.fingerprint').flatMap(x=>x.input.resources.map(r=>r.relativeId));assert.deepEqual(fingerprints,['change.bin']);assert.equal(scoped.entries.find(x=>x.path==='same.txt').revision,null);assert(recheckPlan(plan,t.local,scoped).valid);
// Fresh directory listing must retain case collision detection; unrelated content need not be hashed.
fs.writeFileSync(workspace+'/NEW.BIN','collision');try{assert(!recheckPlan(plan,t.local,await remoteSnapshot(c,{revisionPaths:['change.bin','new.bin']})).valid);}finally{fs.unlinkSync(workspace+'/NEW.BIN');}
const old=fs.readFileSync(workspace+'/change.bin');fs.writeFileSync(workspace+'/change.bin','stale');try{await assert.rejects(t.start(),/STALE_PLAN/);assert.equal(t.jobs.length,0);assert.equal(fs.readFileSync(workspace+'/change.bin','utf8'),'stale');}finally{fs.writeFileSync(workspace+'/change.bin',old);}
await t.scan();t.choose(['change.bin','new.bin']);await t.start();assert(t.jobs.every(j=>j.state==='updated'));for(const j of t.jobs)await t.action(j.receipt,'recover');assert.deepEqual(fs.readFileSync(workspace+'/change.bin'),old);assert(!fs.existsSync(workspace+'/new.bin'));
// Actual stale-context rejection invalidates cache; next bootstrap/catalog must fetch again.
c.instance={...c.instance,context:'obsolete'};await assert.rejects(c.call('operations.describe'),/CONTEXT_CHANGED/);assert.equal(c.cachedCatalog(),null);await c.call('instance.describe');await c.getCatalog();assert(c.cachedCatalog());
const oldEndpoint=c.endpoint;c.endpoint=new URL('http://127.0.0.1:1/api.php');assert.equal(c.cachedCatalog(),null);c.endpoint=oldEndpoint;
console.log(JSON.stringify({actualHTTP:true,reusedCatalog:true,explicitTestsActual:true,scopedFingerprints:fingerprints,caseCollisionRejected:true,staleRejected:true,recovery:true,contextInvalidated:true,endpointIsolation:true}));
