import {collectListing} from './workspace.mjs';
// Read-only comparison of explicitly selected, bounded resource trees.
// A snapshot is not atomic and is never authorization to write.
const hashPattern=/^[0-9a-f]{64}$/;
const pathOK=p=>typeof p==='string'&&p.length<=256&&p.length>0&&p.split('/').every(x=>/^[A-Za-z0-9_. -]{1,128}$/.test(x)&&x!=='.'&&x!=='..');
const parent=p=>p.includes('/')?p.slice(0,p.lastIndexOf('/')):'.';
const res=relativeId=>({source:'workspace',relativeId});
const fatal=new Set(['CONTEXT_CHANGED','CONTRACT_MISMATCH','TRANSPORT_FAILURE','UNEXPECTED_CONTENT','INVALID_RESPONSE','NOT_CONNECTED']);
const sorted=a=>[...a].sort((x,y)=>x.path<y.path?-1:x.path>y.path?1:0);
const fail=()=>{throw Error('INVALID_SNAPSHOT');};
const fields=['instance','context','build','provenance'];
const identity=b=>Object.fromEntries(fields.map(k=>[k,b[k]]));
const sameIdentity=(a,b)=>fields.every(k=>a[k]===b[k]);
export async function digest(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
export async function selectedSnapshot(files,{selectionId,complete=false}={}){
 if(typeof selectionId!=='string'||!selectionId||selectionId.length>256||typeof complete!=='boolean'||!Array.isArray(files)||files.length>2000)fail();
 const entries=new Map(),dirs=new Set(['.']);let bytes=0;
 for(const f of files){if(!pathOK(f.path)||!(f.bytes instanceof Uint8Array)||entries.has(f.path))fail();bytes+=f.bytes.byteLength;if(bytes>16*1024*1024)throw Error('LOCAL_LIMIT');entries.set(f.path,{path:f.path,kind:'file',revision:await digest(f.bytes),size:f.bytes.byteLength});for(let p=parent(f.path);p!=='.';p=parent(p))dirs.add(p);}
 for(const p of dirs){if(p!=='.'){if(entries.has(p))fail();entries.set(p,{path:p,kind:'directory',revision:null,size:null});}}
 return {side:'local',selectionId,entries:sorted(entries.values()),directories:sorted([...dirs].map(path=>({path,complete}))),bytesRead:bytes,atomic:false};
}
export async function remoteSnapshot(client,{maxEntries=2000,maxDirectories=64,maxBytes=4*1024*1024, preferFingerprint=true,revisionPaths=null}={}){
 for(const [n,max] of [[maxEntries,2000],[maxDirectories,200],[maxBytes,16*1024*1024]])if(!Number.isSafeInteger(n)||n<1||n>max)throw Error('INVALID_LIMIT');
 // Refresh instance identity at both boundaries; only the catalog may be reused within that identity.
 if(revisionPaths!==null&&(!Array.isArray(revisionPaths)||revisionPaths.length>2000||new Set(revisionPaths).size!==revisionPaths.length||revisionPaths.some(p=>!pathOK(p))))throw Error('INVALID_SELECTION');
 const wanted=revisionPaths===null?null:new Set(revisionPaths);
 const b=await client.call('instance.describe'),id=identity(b),catalog=typeof client.getCatalog==='function'?await client.getCatalog():await client.call('operations.describe');
 const available=new Set(catalog.registered.map(x=>x.id)),useFingerprint=preferFingerprint&&available.has('resources.fingerprint'),entries=new Map(),dirs=new Map(),queue=['.'];let bytesRead=0,processed=0;
 if(!available.has('resources.enumerate'))throw Error('LIST_NOT_REGISTERED');
 while(queue.length){const dir=queue.shift();if(++processed>maxDirectories||entries.size>=maxEntries){dirs.set(dir,false);continue;}
  let list;try{list=await collectListing(client,res(dir),{maxEntries:maxEntries-entries.size});}catch(e){if(fatal.has(e.message)||e.message==='LIST_CHANGED')throw e;dirs.set(dir,false);continue;}
  let complete=list.complete&&list.continuation===null;
  const seen=new Set();
  for(const item of list.entries){const p=item.resource.relativeId;if(item.resource.source!=='workspace'||!pathOK(p)||parent(p)!==dir||seen.has(p)||entries.has(p))throw Error('INVALID_RESPONSE');seen.add(p);if(entries.size>=maxEntries){complete=false;continue;}
   const entry={path:p,kind:item.kind,revision:null,size:null};entries.set(p,entry);
   if(item.kind==='directory'){queue.push(p);continue;}
   if(item.kind!=='file')continue;
   if(wanted&&!wanted.has(p)){entry.reason='REVISION_NOT_REQUESTED';continue;}
   if(useFingerprint)continue;
   if(!available.has('resources.readText')){entry.reason='READ_NOT_REGISTERED';continue;}
   // Existing operation returns at most 65536 bytes. Reserve budget before request.
   if(bytesRead+65536>maxBytes){entry.reason='READ_BUDGET';continue;}
   try{const data=await client.call('resources.readText',{resource:res(p)});const bytes=new TextEncoder().encode(data.text);bytesRead+=bytes.length;if(bytes.length>65536||!hashPattern.test(data.revision)||await digest(bytes)!==data.revision)throw Error('INVALID_RESPONSE');entry.revision=data.revision;entry.size=bytes.length;}
   catch(e){if(fatal.has(e.message))throw e;entry.reason=e.message;}
  }
  dirs.set(dir,complete);
 }
 // Explicit catalog selection: no fallback after a failed fingerprint call.
 if(useFingerprint){const files=[...entries.values()].filter(e=>e.kind==='file'&&(!wanted||wanted.has(e.path)));for(let i=0;i<files.length;i+=16){const batch=files.slice(i,i+16);try{const reply=await client.call('resources.fingerprint',{resources:batch.map(e=>res(e.path))});const byPath=new Map(reply.items.map(x=>[x.resource.relativeId,x]));for(const e of batch){const x=byPath.get(e.path);if(!x)throw Error('INVALID_RESPONSE');e.revision=x.revision;e.size=x.size;if(x.reason!=='HASHED')e.reason=x.reason;}}catch(e){if(fatal.has(e.message))throw e;for(const f of batch)f.reason=e.message;}}}
 const after=await client.call('instance.describe');if(!sameIdentity(id,after))throw Error('CONTEXT_CHANGED');
 return {side:'remote',identity:id,entries:sorted(entries.values()),directories:sorted([...dirs].map(([path,complete])=>({path,complete}))),bytesRead,method:useFingerprint?'fingerprint':'text-fallback',atomic:false};
}
function index(s,side){
 if(s?.side!==side||!Array.isArray(s.entries)||!Array.isArray(s.directories)||s.entries.length>2000||s.directories.length>2001||s.atomic!==false)fail();
 if(side==='local'&&(typeof s.selectionId!=='string'||!s.selectionId))fail();if(side==='remote'&&(!s.identity||fields.some(k=>typeof s.identity[k]!=='string'||!s.identity[k])||!['real','simulated'].includes(s.identity.provenance)))fail();
 const entries=new Map(),dirs=new Map();for(const x of s.entries){if(!pathOK(x.path)||entries.has(x.path)||!['file','directory','other'].includes(x.kind)||!(x.revision===null||(x.kind==='file'&&hashPattern.test(x.revision)))||!(x.size===null||(Number.isSafeInteger(x.size)&&x.size>=0)))fail();entries.set(x.path,x);}
 for(const d of s.directories){if((d.path!=='.'&&(!pathOK(d.path)||entries.get(d.path)?.kind!=='directory'))||dirs.has(d.path)||typeof d.complete!=='boolean')fail();dirs.set(d.path,d.complete);}
 if(!dirs.has('.'))fail();for(const p of entries.keys())if(parent(p)!=='.'&&entries.get(parent(p))?.kind!=='directory')fail();return {entries,dirs};
}
// Absence is provable only through an observed complete ancestor directory.
function absent(i,p){let child=p;while(true){const up=parent(child);if(i.entries.has(child))return false;if(i.dirs.get(up)===true)return true;if(up==='.'||i.entries.has(up))return false;child=up;}}
function collisionKeys(l,r){const groups=new Map();for(const p of new Set([...l.entries.keys(),...r.entries.keys()])){const k=p.toLowerCase();if(!groups.has(k))groups.set(k,new Set());groups.get(k).add(p);}return new Set([...groups.values()].filter(x=>x.size>1).flatMap(x=>[...x]));}
export function compare(local,remote){
 const l=index(local,'local'),r=index(remote,'remote'),collisions=collisionKeys(l,r),rows=[];
 for(const p of [...new Set([...l.entries.keys(),...r.entries.keys()])].sort()){
  const a=l.entries.get(p),b=r.entries.get(p);let state,reason;
  if([...collisions].some(c=>p===c||p.startsWith(c+'/'))){state='conflict';reason='CASE_COLLISION';}
  else if(a&&b&&a.kind!==b.kind){state='conflict';reason='KIND_MISMATCH';}
  else if(a?.kind==='other'||b?.kind==='other'){state='unknown';reason='UNSUPPORTED_RESOURCE';}
  else if(a?.kind==='directory'||b?.kind==='directory'){if(a&&b)continue;state='unknown';reason='DIRECTORY_CHANGE_NOT_PLANNED';}
  else if(a&&b){state=!a.revision||!b.revision?'unknown':a.revision===b.revision?'same':'modified';reason=state==='unknown'?'CONTENT_UNVERIFIED':'CONTENT_HASH';}
  else if(a){state=absent(r,p)&&a.revision?'new':'unknown';reason=state==='new'?'PROVEN_ABSENCE':'REMOTE_ABSENCE_UNPROVEN';}
  else{state=absent(l,p)?'remote_only':'unknown';reason=state==='remote_only'?'LOCAL_ABSENCE':'LOCAL_ABSENCE_UNPROVEN';}
  // Never propose a file below an absent, conflicting, or unverified parent directory.
  if(['new','modified'].includes(state)&&parent(p)!=='.'){
   let q=parent(p);while(q!=='.'){if(r.entries.get(q)?.kind!=='directory'||l.entries.get(q)?.kind!=='directory'){state='unknown';reason='PARENT_NOT_VERIFIED';break;}q=parent(q);}
  }
  rows.push({path:p,state,reason,localRevision:a?.revision??null,remoteRevision:b?.revision??null,localSize:a?.size??null});
 }
 return rows;
}
export function makePlan(local,remote,selected){
 const rows=compare(local,remote);if(!Array.isArray(selected)||new Set(selected).size!==selected.length)throw Error('INVALID_SELECTION');
 const changes=selected.map(p=>{const row=rows.find(x=>x.path===p);if(!row||!['new','modified'].includes(row.state)||!row.localRevision||!Number.isSafeInteger(row.localSize))throw Error('UNPLANNABLE_RESOURCE');return {path:p,action:row.state==='new'?'create':'replace',before:row.remoteRevision,after:row.localRevision,bytes:row.localSize};});
 return {kind:'readonly-plan',selectionId:local.selectionId,identity:{...remote.identity},changes:sorted(changes),plannedBytes:changes.reduce((n,x)=>n+x.bytes,0),atomic:false};
}
// Exact comparison of relevant conditions, not a lease or transaction. Future writer must recheck atomically where possible.
export function recheckPlan(plan,local,remote){
 if(plan?.kind!=='readonly-plan'||plan.selectionId!==local.selectionId||!sameIdentity(plan.identity,remote.identity))return {valid:false,reason:'IDENTITY_CHANGED'};
 try{const fresh=makePlan(local,remote,plan.changes.map(x=>x.path));return JSON.stringify(fresh)===JSON.stringify(plan)?{valid:true,reason:'MATCHED_OBSERVATION'}:{valid:false,reason:'PLAN_CHANGED'};}catch{return {valid:false,reason:'PLAN_UNVERIFIABLE'};}
}
