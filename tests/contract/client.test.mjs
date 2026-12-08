// Node transport test, not browser acceptance. Uses synthetic responses only.
import assert from 'node:assert/strict';
import {Client} from '../../web/core/client.js';
globalThis.document={baseURI:'https://example.invalid/whw/'};
globalThis.location={origin:'https://example.invalid'};
const client=new Client();
const env={runtime:'PHP',runtimeVersion:'8.4',sapi:'cli-server',os:'Linux',workspace:'fixture',source:'runtime',limits:{},unknown:[]};
const cases=[];
async function test(name, fn){await fn();cases.push({name,pass:true});}
function mock(fn){globalThis.fetch=async (url,opt)=>{assert.equal(String(url),'https://example.invalid/whw/api.php');return fn(JSON.parse(opt.body));};}
function response(req,more={},status=200,contentType='application/json'){return new Response(JSON.stringify({version:'1.0',requestId:req.requestId,operation:req.operation,contextId:'ctx',ok:true,data:{backend:'php',build:'1',operations:['fs.read_text'],verifiable:['fs.read_text'],environment:env},...more}),{status,headers:{'content-type':contentType}});}
await test('bootstrap typed response',async()=>{mock(req=>response(req));assert.equal((await client.call('core.bootstrap')).backend,'php');assert.equal(client.context,'ctx');});
await test('missing endpoint',async()=>{mock(()=>new Response('not found',{status:404,headers:{'content-type':'text/html'}}));await assert.rejects(client.call('core.bootstrap'),/ENTRY_MISSING/);});
await test('non-JSON response',async()=>{mock(()=>new Response('<html>',{headers:{'content-type':'text/html'}}));await assert.rejects(client.call('core.bootstrap'),/UNEXPECTED_CONTENT/);});
await test('contract version mismatch',async()=>{mock(req=>response(req,{version:'2.0'}));await assert.rejects(client.call('core.bootstrap'),/CONTRACT_MISMATCH/);});
await test('request identity mismatch',async()=>{mock(req=>response(req,{requestId:'wrong'}));await assert.rejects(client.call('core.bootstrap'),/INVALID_RESPONSE/);});
await test('typed result invalid',async()=>{mock(req=>response(req,{data:{text:3,encoding:'utf-8'}}));await assert.rejects(client.call('fs.read_text',{path:'note.txt'}),/INVALID_RESPONSE/);});
await test('operation error',async()=>{mock(req=>response(req,{ok:false,error:{code:'RESOURCE_NOT_FOUND',message:'not found'}},404));await assert.rejects(client.call('fs.read_text'),/RESOURCE_NOT_FOUND/);});
await test('successful text result',async()=>{mock(req=>response(req,{data:{text:'note',encoding:'utf-8'}}));assert.equal((await client.call('fs.read_text')).text,'note');});
await test('context changed',async()=>{mock(req=>response(req,{contextId:'new',data:{text:'note',encoding:'utf-8'}}));await assert.rejects(client.call('fs.read_text'),/CONTEXT_CHANGED/);});
await test('same-origin restriction',async()=>{assert.throws(()=>new Client('https://other.invalid/api'),/Cross-origin/);});
const proof={operation:'fs.read_text',operationVersion:'1.0',backend:'php',build:'1',support:'supported',adapter:'present',outcome:'pass',contextId:'ctx',condition:'selected',observedAt:'2026-12-08T12:00:00Z',reason:'success'};
await test('selected resource evidence scope must match request',async()=>{mock(req=>response(req,{data:{...proof,scopePath:'other.txt'}}));await assert.rejects(client.call('capability.verify',{operation:'fs.read_text',path:'note.txt'}),/INVALID_RESPONSE/);mock(req=>response(req,{data:{...proof,scopePath:'note.txt'}}));assert.equal((await client.call('capability.verify',{operation:'fs.read_text',path:'note.txt'})).scopePath,'note.txt');});
await test('unscoped evidence cannot satisfy scoped request',async()=>{mock(req=>response(req,{data:proof}));await assert.rejects(client.call('capability.verify',{operation:'fs.read_text',path:'note.txt'}),/INVALID_RESPONSE/);});
console.log(JSON.stringify({tests:cases.length,passed:cases.length,results:cases},null,2));
