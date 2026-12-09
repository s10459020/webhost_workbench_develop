// Shared UI-independent workbench: the browser and integration tests consume this module.
import {EvidenceLedger} from './evidence.mjs';
export const observationItems=['runtime','runtime.version','runtime.sapi','runtime.arch','os','workspace.readable','workspace.freeBytes','workspace.quota','memory.limit','execution.seconds','workspace.source','product.textBytes','product.listEntries','product.listScanEntries','host.admin'];
const resource=relativeId=>({source:'workspace',relativeId});
const fatal=new Set(['CONTEXT_CHANGED','CONTRACT_MISMATCH','UNEXPECTED_CONTENT','TRANSPORT_FAILURE','INVALID_RESPONSE','NOT_CONNECTED']);
const scopedOperations=['resources.enumerate','resources.readText'];
// Collect bounded pages without treating a partial result as proof of absence.
export async function collectListing(client,resource,{maxEntries=2000,maxPages=20}={}){
 if(!Number.isSafeInteger(maxEntries)||maxEntries<1||maxEntries>2000||!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>20)throw Error('INVALID_LIMIT');
 let continuation=null,first=null;const entries=[],seen=new Set(),cursors=new Set();
 const prefix=resource.relativeId==='.'?'':resource.relativeId+'/';
 for(let page=0;page<maxPages;page++){
  const result=await client.call('resources.enumerate',{resource,continuation});
  first??=result;
  if(!Array.isArray(result.entries)||result.entries.length>200||typeof result.complete!=='boolean'||result.continuation!==null&&(typeof result.continuation!=='string'||!result.continuation.length||result.continuation.length>256||result.complete||!result.entries.length||cursors.has(result.continuation)))throw Error('INVALID_RESPONSE');
  for(const item of result.entries){const id=item.resource?.relativeId;if(item.resource?.source!==resource.source||typeof id!=='string'||!id.startsWith(prefix)||!id.slice(prefix.length)||id.slice(prefix.length).includes('/')||seen.has(id))throw Error('INVALID_RESPONSE');seen.add(id);entries.push(item);}
  if(entries.length>maxEntries)return {...first,entries:entries.slice(0,maxEntries),complete:false,continuation:null};
  continuation=result.continuation;
  if(continuation===null)return {...first,entries,complete:result.complete,continuation:null};
  if(entries.length===maxEntries)break;
  cursors.add(continuation);
 }
 return {...first,entries,complete:false,continuation:null};
}
export function searchPreview(preview,query){
 if(!preview)return {status:'no-preview',matches:[],truncated:false};
 if(typeof query!=='string'||query.length>256)throw Error('INVALID_SEARCH');
 if(!query.length)return {status:'empty-query',matches:[],truncated:false};
 const matches=[];let truncated=false;
 for(const [i,line] of preview.text.split(/\r\n|\n|\r/).entries()){
  const at=line.indexOf(query);if(at<0)continue;
  if(matches.length===100){truncated=true;break;}
  const start=Math.max(0,at-100);
  matches.push({line:i+1,text:line.slice(start,start+500),excerptTruncated:start>0||line.length>start+500});
 }
 return {status:'searched',resource:preview.resource,revision:preview.revision,matches,truncated};
}
export class Workspace {
 constructor(client){this.client=client;this.reset();}
 reset(){this.identity=null;this.registered=new Set();this.direct=new Set();this.ledger=new EvidenceLedger();this.selected='.';this.listing=null;this.preview=null;this.info=null;this.lastEvidence=null;}
 async connect(){
  this.reset();
  try{
   const b=await this.client.call('instance.describe');
   const c=await this.client.call('operations.describe');
   const info=await this.client.call('environment.observe',{items:observationItems});
   this.identity=b;this.registered=new Set(c.registered.map(x=>x.id));this.info=info;
   this.ledger.activate(b.instance,b.context,b.build,b.provenance);
   this.direct=new Set(['instance.describe','operations.describe','environment.observe']);return b;
  }catch(e){this.reset();throw e;}
 }
 select(path){if(typeof path!=='string')throw Error('INVALID_INPUT');this.selected=path;this.preview=null;this.lastEvidence=null;}
 parent(){const p=this.selected;this.select(p==='.'||!p.includes('/')?'.':p.slice(0,p.lastIndexOf('/'))||'.');return this.selected;}
 key(op,path=this.selected){const b=this.identity;if(!b||typeof path!=='string'||path.length<1||path.length>256)return null;return {instance:b.instance,context:b.context,build:b.build,operation:op,operationVersion:'1',source:'workspace',scope:path,condition:'readonly',provenance:b.provenance};}
 catalog(){return Array.from(this.client.ops.values(),op=>{
  const key=this.key(op.id);return {operation:op.id,registered:this.registered.has(op.id),verification:op.verification,contractResponseObserved:this.direct.has(op.id),scope:scopedOperations.includes(op.id)&&key?key.scope:null,state:scopedOperations.includes(op.id)&&key?this.ledger.state(key):null};
 });}
 async verify(op){
  if(!this.identity)throw Error('NOT_CONNECTED');if(!scopedOperations.includes(op))throw Error('INVALID_INPUT');
  const key=this.key(op);if(!key)throw Error('INVALID_INPUT');this.lastEvidence=null;
  try{
   const ev=await this.client.call('operations.verify',{operation:op,operationVersion:'1',resource:resource(key.scope),condition:'readonly'});
   if(!this.ledger.record(ev))throw Error('INVALID_RESPONSE');this.direct.add('operations.verify');
   this.lastEvidence=ev;const state=this.ledger.state(key);if(op==='resources.readText'&&state!=='available')this.preview=null;return {...ev,state};
  }catch(e){this.ledger.invalidate(key);if(fatal.has(e.message))this.reset();throw e;}
 }
 async run(op){
  if(!this.identity)throw Error('NOT_CONNECTED');const key=this.key(op);if(!key)throw Error('INVALID_INPUT');
  this.preview=null;if(op==='resources.enumerate')this.listing=null;
  const ev=await this.verify(op);
  if(ev.state!=='available')throw Error(ev.reason);
  try{
   const r=resource(key.scope);const v=op==='resources.enumerate'?await collectListing(this.client,r):await this.client.call(op,{resource:r});
   if(op==='resources.enumerate')this.listing={scope:key.scope,...v};else this.preview=v;
   return v;
  }catch(e){this.ledger.invalidate(key);this.lastEvidence=null;if(fatal.has(e.message))this.reset();throw e;}
 }
 search(query){return searchPreview(this.preview,query);}
 filter(query){if(!this.listing)return null;return {...this.listing,entries:this.listing.entries.filter(e=>e.resource.relativeId.includes(query)),listedCount:this.listing.entries.length};}
}
