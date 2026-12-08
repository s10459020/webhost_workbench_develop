import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createServer} from 'node:net';
import {Client} from '../../web/core/client.js';
import {CapabilityState,derive} from '../../web/core/capability.js';
const dir=mkdtempSync(join(tmpdir(),'whw-t03-')),root=join(dir,'fixture'),pkg=join(dir,'pkg');mkdirSync(root);const note='sample UTF-8 測試';writeFileSync(join(root,'note.txt'),note);const sha=createHash('sha256').update(note).digest('hex');
const results=[];let proc,client,ctx;const state=new CapabilityState();
async function test(name,fn){await fn();results.push({name,pass:true});}
async function stop(){if(proc){const p=proc;proc=null;if(p.exitCode===null){p.kill();await new Promise(r=>p.once('exit',r));}}}
async function start({generation='1',probe=true,profile,disable=false}={}){await stop();const sock=createServer();await new Promise(r=>sock.listen(0,'127.0.0.1',r));const port=sock.address().port;await new Promise(r=>sock.close(r));const env={...process.env,WHW_WORKSPACE:root,WHW_CONTEXT_GENERATION:generation};delete env.WHW_PROBE_FILE;delete env.WHW_PROBE_SHA256;delete env.WHW_FILE_OPERATIONS;if(probe){env.WHW_PROBE_FILE='note.txt';env.WHW_PROBE_SHA256=sha;}if(profile!==undefined)env.WHW_FILE_OPERATIONS=profile;proc=spawn('php',[...(disable?['-d','disable_functions=stream_get_contents']:[]),'-S',`127.0.0.1:${port}`,'-t',join(pkg,'public')],{env,stdio:'ignore'});globalThis.location={origin:`http://127.0.0.1:${port}`};globalThis.document={baseURI:location.origin+'/whw/'};client=new Client();for(let i=0;i<100;i++){try{const b=await client.call('core.bootstrap');ctx=client.context;return b;}catch(e){if(i===99)throw e;await new Promise(r=>setTimeout(r,25));}}}
async function verify(op){const e=await client.call('capability.verify',{operation:op});assert.equal(state.accept(e),true);return e;}
try{
 execFileSync('python',[resolve('packaging/build.py'),pkg]);
 let b=await start();state.connect(ctx,b.build);
 await test('initial unknown despite registered handler',()=>assert.equal(state.state('fs.read_text'),'unknown'));
 let evidence;await test('actual PHP read probe passes',async()=>{evidence=await verify('fs.read_text');assert.equal(evidence.outcome,'pass');assert.equal(state.state('fs.read_text'),'available');});
 await test('actual PHP list probe passes independently',async()=>{await verify('fs.list');assert.equal(state.state('fs.list'),'available');});
 await test('actual ordinary missing resource preserves prior evidence',async()=>{try{await client.call('fs.read_text',{path:'missing.txt'});assert.fail('expected rejection');}catch(e){assert.equal(e.message,'RESOURCE_NOT_FOUND');state.failure('fs.read_text',e.message);}assert.equal(state.state('fs.read_text'),'available');});
 await test('actual wrong input preserves prior evidence',async()=>{try{await client.call('fs.read_text',{});assert.fail('expected rejection');}catch(e){assert.equal(e.message,'INVALID_INPUT');state.failure('fs.read_text',e.message);}assert.equal(state.state('fs.read_text'),'available');});
 await test('actual changed sample is inconclusive only for read',async()=>{writeFileSync(join(root,'note.txt'),'changed');const e=await verify('fs.read_text');assert.equal(e.outcome,'inconclusive');assert.equal(state.state('fs.read_text'),'unknown');assert.equal(state.state('fs.list'),'available');writeFileSync(join(root,'note.txt'),note);await verify('fs.read_text');assert.equal(state.state('fs.read_text'),'available');});
 await test('actual absent sample yields unknown not unsupported',async()=>{rmSync(join(root,'note.txt'));await verify('fs.read_text');assert.equal(state.state('fs.read_text'),'unknown');writeFileSync(join(root,'note.txt'),note);await verify('fs.read_text');});
 await test('conflicting real evidence modified for negative model case',()=>assert.equal(derive({...evidence,support:'unsupported'},ctx,b.build),'unknown'));
 await test('ordinary and transient errors isolated',()=>{state.failure('fs.read_text','TEMPORARY_FAILURE');assert.equal(state.state('fs.read_text'),'unknown');assert.equal(state.state('fs.list'),'available');});
 const oldCtx=ctx; b=await start({generation:'2'});
 await test('actual old context rejected after deployment generation change',async()=>{assert.notEqual(ctx,oldCtx);const newCtx=client.context;client.context=oldCtx;await assert.rejects(client.call('env.summary'),/CONTEXT_CHANGED/);client.context=newCtx;});
 await test('context change invalidates and old evidence cannot be reused',()=>{state.connect(ctx,b.build);assert.equal(state.state('fs.list'),'unknown');assert.equal(state.accept(evidence),false);});
 await test('actual verification in new context restores capability',async()=>{await verify('fs.read_text');assert.equal(state.state('fs.read_text'),'available');});
 b=await start({probe:false});state.connect(ctx,b.build);await test('actual unconfigured fixture produces unknown',async()=>{const e=await verify('fs.read_text');assert.equal(e.outcome,'none');assert.equal(state.state('fs.read_text'),'unknown');});
 b=await start({profile:'fs.list'});state.connect(ctx,b.build);await test('actual missing adapter with supported native API',async()=>{const e=await verify('fs.read_text');assert.equal(e.adapter,'absent');assert.equal(e.support,'supported');assert.equal(state.state('fs.read_text'),'needs_adapter');await assert.rejects(client.call('fs.read_text',{path:'note.txt'}),/OPERATION_NOT_IMPLEMENTED/);});
 b=await start({disable:true});state.connect(ctx,b.build);await test('actual disabled PHP native API is unsupported',async()=>{const e=await verify('fs.read_text');assert.equal(e.support,'unsupported');assert.equal(state.state('fs.read_text'),'unavailable');await assert.rejects(client.call('fs.read_text',{path:'note.txt'}),/CAPABILITY_UNSUPPORTED/);await verify('fs.list');assert.equal(state.state('fs.list'),'available');});
 await test('fixture preserved after test-owned mutations restored',()=>assert.equal(readFileSync(join(root,'note.txt'),'utf8'),note));
 console.log(JSON.stringify({tests:results.length,passed:results.length,results,scope:'real PHP HTTP via product Client and CapabilityState; contradiction/transient cases injected; no browser navigation'},null,2));
}finally{await stop();rmSync(dir,{recursive:true,force:true});}
