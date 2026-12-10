// Minimal validator for the explicitly used schema vocabulary. Not a general JSON Schema engine.
export function valid(defs,name,value){
 function walk(s,v){
  if(s.$ref){const key=s.$ref.replace('#/$defs/','');return !!defs[key]&&walk(defs[key],v);}
  if(s.enum&&!s.enum.includes(v))return false;
  let type=v===null?'null':Array.isArray(v)?'array':typeof v;
  if(s.type&&![s.type].flat().includes(type))return false;
  if(type==='string'&&((s.minLength??0)>v.length||v.length>(s.maxLength??Infinity)))return false;
  if(type==='array'){if(v.length<(s.minItems??0)||v.length>(s.maxItems??Infinity)||s.uniqueItems&&new Set(v.map(x=>JSON.stringify(x))).size!==v.length)return false;if(s.items&&!v.every(x=>walk(s.items,x)))return false;}
  if(type==='object'){if((s.required??[]).some(k=>!Object.hasOwn(v,k)))return false;for(const k of Object.keys(v)){if(s.properties&&Object.hasOwn(s.properties,k)){if(!walk(s.properties[k],v[k]))return false;}else if(s.additionalProperties===false)return false;}}
  return true;
 }
 return !!defs[name]&&walk(defs[name],value);
}
const BINARY_BATCH_MEDIA='application/vnd.whw.transfer-batch';
function bytesOf(value){return new TextEncoder().encode(value);}
function binaryFrame(metadata,raw,limits){
 const meta=bytesOf(JSON.stringify(metadata));
 if(meta.byteLength>limits.metadataBytes||meta.byteLength>0xffffffff)throw Error('FRAME_METADATA_LIMIT');
 if(!(raw instanceof Uint8Array)||raw.byteLength>limits.rawBytes)throw Error('FRAME_RAW_LIMIT');
 const frame=new Uint8Array(4+meta.byteLength+raw.byteLength);new DataView(frame.buffer).setUint32(0,meta.byteLength,false);frame.set(meta,4);frame.set(raw,4+meta.byteLength);return frame;
}
export class Client{
 #catalogRecord=null;
 constructor(endpoint,defs,catalog,{expectedProvenance="real"}={}){if(!["real","simulated"].includes(expectedProvenance))throw TypeError("Invalid deployment provenance");this.expectedProvenance=expectedProvenance;this.endpoint=endpoint;this.defs=defs;this.ops=new Map(catalog.operations.map(x=>[x.id,x]));this.contract=catalog.generation;this.instance=null;this.seq=0;this.#catalogRecord=null;}
 // Catalog is context-bound metadata, not a capability verification result. Explicit calls still perform HTTP.
 cachedCatalog(){const r=this.#catalogRecord,b=this.instance;return r&&b&&r.endpoint===String(this.endpoint)&&['instance','context','build','provenance'].every(k=>r.identity[k]===b[k])?structuredClone(r.data):null;}
 async getCatalog(){return this.cachedCatalog()??await this.call('operations.describe');}
 negotiate(operation,{media=BINARY_BATCH_MEDIA}={}){
  const c=this.cachedCatalog();if(!c||!Array.isArray(c.transports))return null;
  const t=c.transports.find(x=>x.operation===operation&&x.media===media);if(!t)return null;
  const op=this.ops.get(operation);if(!op||t.version!==op.version||!Number.isSafeInteger(t.metadataBytes)||t.metadataBytes<1||t.metadataBytes>16384||!Number.isSafeInteger(t.rawBytes)||t.rawBytes<0||t.rawBytes>131072||!Number.isSafeInteger(t.batchBytes)||t.batchBytes<1||t.batchBytes>t.rawBytes||!Number.isSafeInteger(t.partBytes)||t.partBytes<1||t.partBytes>8192)return null;
  return structuredClone(t);
 }
 async call(operation,input={},options={}){
  try{return await this.#call(operation,input,options);}catch(e){if(['CONTEXT_CHANGED','CONTRACT_MISMATCH','TRANSPORT_FAILURE','UNEXPECTED_CONTENT','INVALID_RESPONSE','NOT_CONNECTED'].includes(e.message))this.#catalogRecord=null;throw e;}
 }
 async #call(operation,input,{media='application/json',raw=null}={}){
  if(operation==='operations.describe')this.#catalogRecord=null;
  const op=this.ops.get(operation);if(!op||!valid(this.defs,op.input,input))throw Error('INVALID_INPUT');
  if(operation!=='instance.describe'&&!this.instance)throw Error('NOT_CONNECTED');
  const endpoint=String(this.endpoint);const q={contract:this.contract,requestId:'request-'+(++this.seq),operation,operationVersion:op.version,context:operation==='instance.describe'?null:this.instance.context,input};
  let body=JSON.stringify(q),contentType='application/json';
  if(media!=='application/json'){
   const t=this.negotiate(operation,{media});if(!t||t.framing!=='be32-json-raw')throw Error('UNSUPPORTED_MEDIA');
   body=binaryFrame(q,raw,t);contentType=media;
  }else if(raw!==null)throw Error('INVALID_INPUT');
  let r;try{r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':contentType},body,signal:AbortSignal.timeout(5000),redirect:'error'});}catch{throw Error('TRANSPORT_FAILURE');}
  if(endpoint!==String(this.endpoint))throw Error('CONTEXT_CHANGED');
  if(!(r.headers.get('content-type')??'').startsWith('application/json'))throw Error('UNEXPECTED_CONTENT');
  let v;try{v=await r.json();}catch{throw Error('INVALID_RESPONSE');}
  if(!v||typeof v.ok!=='boolean'||!valid(this.defs,v.ok?'success':'failure',v)||v.contract!==this.contract||v.requestId!==q.requestId||v.operation!==q.operation||v.operationVersion!==q.operationVersion)throw Error('INVALID_RESPONSE');
  if(!v.ok){if(r.ok)throw Error('INVALID_RESPONSE');if(v.error.code==='CONTEXT_CHANGED'){this.instance=null;this.#catalogRecord=null;}throw Error(v.error.code);}
  if(!r.ok||!valid(this.defs,op.output,v.data)||!v.context||q.context!==null&&v.context!==q.context)throw Error('INVALID_RESPONSE');
  if(operation==='instance.describe'){if(v.data.context!==v.context||v.data.contract!==this.contract||v.data.provenance!==this.expectedProvenance)throw Error('INVALID_RESPONSE');this.instance=v.data;if(!this.cachedCatalog())this.#catalogRecord=null;}
  if(operation==='operations.describe'){if(this.instance?.context!==q.context)throw Error('CONTEXT_CHANGED');const ids=new Set();for(const item of v.data.registered){const expected=this.ops.get(item.id);if(!expected||ids.has(item.id)||Object.keys(expected).some(k=>expected[k]!==item[k]))throw Error('INVALID_RESPONSE');ids.add(item.id);}for(const t of v.data.transports??[]){if(!this.ops.has(t.operation)||!ids.has(t.operation)||!Number.isSafeInteger(t.metadataBytes)||!Number.isSafeInteger(t.rawBytes)||!Number.isSafeInteger(t.batchBytes)||!Number.isSafeInteger(t.partBytes)||t.metadataBytes<1||t.metadataBytes>16384||t.rawBytes<0||t.rawBytes>131072||t.batchBytes<1||t.batchBytes>t.rawBytes||t.partBytes<1||t.partBytes>8192)throw Error('INVALID_RESPONSE');}this.#catalogRecord={endpoint,identity:{...this.instance},data:structuredClone(v.data)};}
  if(operation==='environment.observe'){const seen=new Set();for(const obs of v.data.observations){if(!input.items.includes(obs.item)||seen.has(obs.item)||obs.context!==q.context)throw Error('INVALID_RESPONSE');seen.add(obs.item);}if(seen.size!==input.items.length)throw Error('INVALID_RESPONSE');}
  if(operation==='operations.verify'){const k=v.data.key,b=this.instance;if(k.instance!==b.instance||k.context!==b.context||k.build!==b.build||k.provenance!==b.provenance||k.operation!==input.operation||k.operationVersion!==input.operationVersion||k.source!==input.resource.source||k.scope!==input.resource.relativeId||k.condition!==input.condition)throw Error('INVALID_RESPONSE');}
  if(operation==='resources.readText'&&(v.data.resource.source!==input.resource.source||v.data.resource.relativeId!==input.resource.relativeId))throw Error('INVALID_RESPONSE');
  if(operation==='resources.fingerprint'){
   const key=r=>JSON.stringify([r.source,r.relativeId]), expected=new Set(input.resources.map(key)),seen=new Set();
   if(expected.size!==input.resources.length||v.data.items.length!==expected.size)throw Error('INVALID_RESPONSE');
   for(const item of v.data.items){const k=key(item.resource);if(!expected.has(k)||seen.has(k))throw Error('INVALID_RESPONSE');seen.add(k);
    if(item.reason==='HASHED'){if(typeof item.revision!=='string'||!/^[0-9a-f]{64}$/.test(item.revision)||!Number.isSafeInteger(item.size)||item.size<0||item.size>1048576)throw Error('INVALID_RESPONSE');}
    else if(item.revision!==null||item.size!==null)throw Error('INVALID_RESPONSE');
   }
  }
  if(operation.startsWith('transfers.')){if(v.data.resource.source!==input.resource.source||v.data.resource.relativeId!==input.resource.relativeId||v.data.receipt!==input.receipt||!Number.isSafeInteger(v.data.received)||!Number.isSafeInteger(v.data.size)||v.data.received<0||v.data.received>v.data.size||v.data.size>1048576||v.data.revision!==null&&!/^[a-f0-9]{64}$/.test(v.data.revision)||operation==='transfers.begin'&&v.data.size!==input.size)throw Error('INVALID_RESPONSE');}
  if(operation==='resources.enumerate'&&(v.data.context!==q.context||v.data.source!==input.resource.source))throw Error('INVALID_RESPONSE');
  return v.data;
 }
}
