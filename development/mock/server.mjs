// Development-only synthetic HTTP instances; never operate on actual workspace files.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {valid} from '../../app/client.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url));
const catalog=JSON.parse(read('../../spec/operations.json'));
const defs=JSON.parse(read('../../spec/schemas.json')).$defs;
const profiles=JSON.parse(read('./profiles.json'));
const ops=new Map(catalog.operations.map(x=>[x.id,x]));
const profileName=process.argv[2];const profile=profiles[profileName];
const port=Number(process.argv[3]??0);
if(!Object.hasOwn(profiles,profileName)||!Number.isInteger(port)||port<0||port>65535)throw Error('Expected alpha|beta and loopback port');
const identity={instance:'mock-'+profileName,context:randomUUID(),build:'mock-v01-'+profileName,contract:catalog.generation,provenance:'simulated'};
const registered=catalog.operations.filter(x=>x.effect!=='write'&&(x.id!=='resources.readText'||profile.textMode!=='absent')&&(x.id!=='resources.fingerprint'||profileName==='alpha'));
const transports=(catalog.transports??[]).filter(x=>registered.some(o=>o.id===x.operation));
const fail=(code,status)=>{throw Object.assign(Error(code),{code,status});};
const now=()=>new Date().toISOString();
const hash=t=>createHash('sha256').update(t).digest('hex');
function scope(r){
 if(r.source!=='workspace')fail('INVALID_INPUT',400);
 if(r.relativeId!=='.'&&!r.relativeId.split('/').every(p=>/^[A-Za-z0-9_. -]{1,128}$/.test(p)&&p!=='.'&&p!=='..'))fail('ACCESS_RESTRICTED',403);
 return r.relativeId;
}
function list(input){
 const p=scope(input.resource);
 const prefix=p==='.'?'':p+'/';const children=new Map();
 for(const f of Object.keys(profile.files))if(f.startsWith(prefix)){const suffix=f.slice(prefix.length);const [first,...rest]=suffix.split('/');children.set(prefix+first,rest.length?'directory':'file');}
 if(p!=='.'&&!children.size)fail('RESOURCE_NOT_FOUND',404);
 const entries=[...children].sort(([a],[b])=>a.localeCompare(b)).map(([relativeId,kind])=>({resource:{source:'workspace',relativeId},kind,revision:null}));
 const paged=profileName==='alpha'&&p==='nested',limit=paged?1:profile.listLimit;
 const stamp=hash(JSON.stringify([identity.context,p,entries]));let offset=0;
 if(input.continuation!==null){if(!paged||typeof input.continuation!=='string'||!/^([a-f0-9]{64}):([0-9]{1,4})$/.test(input.continuation))fail('INVALID_INPUT',400);const [key,n]=input.continuation.split(':');if(key!==stamp)fail('LIST_CHANGED',409);offset=Number(n);if(offset<1||offset>=entries.length)fail('INVALID_INPUT',400);}
 const page=entries.slice(offset,offset+limit),more=offset+page.length<entries.length;
 return {source:'workspace',context:identity.context,complete:!more,entries:page,continuation:paged&&more?stamp+':'+(offset+page.length):null};
}
function readText(input){
 const p=scope(input.resource);
 if(profile.textMode==='absent')fail('OPERATION_NOT_IMPLEMENTED',501);
 if(profile.textMode==='unsupported')fail('CAPABILITY_UNSUPPORTED',422);
 if(!Object.hasOwn(profile.files,p))fail('RESOURCE_NOT_FOUND',404);
 const text=profile.files[p];if(Buffer.byteLength(text)>profile.textLimit)fail('RESOURCE_LIMIT',413);
 return {resource:input.resource,revision:hash(text),text};
}
function fingerprint(r){const p=scope(r);if(!Object.hasOwn(profile.files,p))fail('RESOURCE_NOT_FOUND',404);const t=profile.files[p];return {resource:r,revision:hash(t),size:Buffer.byteLength(t),reason:'HASHED'};}
function fingerprints(input){if(new Set(input.resources.map(r=>JSON.stringify([r.source,r.relativeId]))).size!==input.resources.length)fail('INVALID_INPUT',400);return {items:input.resources.map(r=>{try{return fingerprint(r);}catch(e){return {resource:r,revision:null,size:null,reason:e.code??'TEMPORARY_FAILURE'};}})};}
function verify(input){
 scope(input.resource);if(input.condition!=='readonly'||input.operationVersion!=='1')fail('INVALID_INPUT',400);
 let support='unknown',implementation='absent',outcome='none',reason='Synthetic operation not defined';
 if(ops.has(input.operation)){
  support='supported';implementation=registered.some(o=>o.id===input.operation)?'present':'absent';reason='Synthetic direct-contract operation; no recursive verification';
  if(['resources.enumerate','resources.readText','resources.fingerprint'].includes(input.operation)){
   if(input.operation==='resources.readText'&&profile.textMode==='unsupported'){support='unsupported';reason='Synthetic native operation unavailable';}
   else if(implementation==='absent')reason='Synthetic adapter not registered';
   else try{input.operation==='resources.enumerate'?list({resource:input.resource,continuation:null}):input.operation==='resources.fingerprint'?fingerprint(input.resource):readText({resource:input.resource});outcome='pass';reason='Synthetic scoped response';}catch(e){outcome='inconclusive';reason=e.code??'TEMPORARY_FAILURE';}
  }
 }
 return {key:{instance:identity.instance,context:identity.context,build:identity.build,operation:input.operation,operationVersion:input.operationVersion,source:input.resource.source,scope:input.resource.relativeId,condition:input.condition,provenance:'simulated'},support,implementation,outcome,observedAt:now(),reason};
}
function dispatch(op,input){
 if(!ops.has(op))fail('OPERATION_NOT_IMPLEMENTED',501);
 if(!registered.some(x=>x.id===op))fail('OPERATION_NOT_IMPLEMENTED',501);
 switch(op){
 case 'instance.describe':return identity;
 case 'operations.describe':return {registered,transports};
 case 'environment.observe':return {observations:input.items.map(item=>{const constants={'product.textBytes':profile.textLimit,'product.listEntries':profile.listLimit,'workspace.source':'workspace'};const known=Object.hasOwn(profile.observations,item),configured=Object.hasOwn(constants,item);return {item,kind:known?'observed':configured?'configured':'unknown',source:'synthetic-fixture:'+profileName,context:identity.context,observedAt:now(),value:known?profile.observations[item]:configured?constants[item]:null,reason:known?'Simulated observation; not measured on a real host':configured?'Simulated configured limit':'Synthetic profile has no observation'};})};
 case 'operations.verify':return verify(input);
 case 'resources.enumerate':return list(input);
 case 'resources.fingerprint':return fingerprints(input);
 case 'resources.readText':return readText(input);
 default:fail('OPERATION_NOT_IMPLEMENTED',501);
 }
}
const staticFiles=new Map(Object.entries({'/whw/':['text/html','../../app/index.html'],'/whw/index.html':['text/html','../../app/index.html'],'/whw/main.mjs':['text/javascript','../../app/main.mjs'],'/whw/client.mjs':['text/javascript','../../app/client.mjs'],'/whw/evidence.mjs':['text/javascript','../../core/evidence.mjs'],'/whw/workspace.mjs':['text/javascript','../../core/workspace.mjs'],'/whw/compare.mjs':['text/javascript','../../core/compare.mjs'],'/whw/transfer-workbench.mjs':['text/javascript','../../core/transfer-workbench.mjs'],'/whw/schemas.json':['application/json','../../spec/schemas.json'],'/whw/operations.json':['application/json','../../spec/operations.json']}));
const staticBytes=new Map([...staticFiles].map(([url,[type,p]])=>[url,[type,read(p)]]));
// The route table is fixed. The fixture is data, never a path or remote URL supplied by a caller.
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const send=(status,type,data)=>{res.writeHead(status,{'Content-Type':type});res.end(data);};
 const host='127.0.0.1:'+server.address().port;
 if(req.headers.host!==host||req.headers.origin&&req.headers.origin!=='http://'+host)return send(403,'text/plain','Restricted loopback origin');
 if(req.method==='GET'){
  if(req.url==='/whw/deployment.json')return send(200,'application/json',JSON.stringify({provenance:'simulated',endpoint:'./api'}));
  if(staticBytes.has(req.url)){const [type,bytes]=staticBytes.get(req.url);return send(200,type,bytes);}
  return send(404,'text/plain','Not found');
 }
 if(req.url!=='/whw/api'||req.method!=='POST')return send(404,'text/plain','Not found');
 let q=null;
 const envelope=()=>({contract:identity.contract,requestId:typeof q?.requestId==='string'?q.requestId:null,operation:typeof q?.operation==='string'?q.operation:null,operationVersion:'1',context:identity.context});
 try{
  if((req.headers['content-type']??'').split(';')[0]!=='application/json')fail('INVALID_INPUT',400);
  const parts=[];let bytes=0;for await(const part of req){bytes+=part.length;if(bytes>16384)fail('RESOURCE_LIMIT',413);parts.push(part);}
  try{q=JSON.parse(Buffer.concat(parts));}catch{fail('INVALID_INPUT',400);}
  if(!valid(defs,'request',q))fail('INVALID_INPUT',400);
  if(q.contract!==identity.contract||q.operationVersion!=='1')fail('CONTRACT_MISMATCH',409);
  if(q.operation==='instance.describe'?q.context!==null:q.context!==identity.context)fail('CONTEXT_CHANGED',409);
  const op=ops.get(q.operation);if(!op)fail('OPERATION_NOT_IMPLEMENTED',501);if(!valid(defs,op.input,q.input))fail('INVALID_INPUT',400);
  const data=dispatch(q.operation,q.input);if(!valid(defs,op.output,data))fail('INTERNAL_ERROR',500);
  send(200,'application/json',JSON.stringify({...envelope(),ok:true,data}));
 }catch(e){send(e.status??500,'application/json',JSON.stringify({...envelope(),ok:false,error:{code:e.code??'INTERNAL_ERROR',message:e.code??'Synthetic handler error'}}));}
});
server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({url:'http://127.0.0.1:'+server.address().port+'/whw/',profile:profileName,provenance:'simulated'})));
