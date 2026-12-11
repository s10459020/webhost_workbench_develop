export const APP_VERSION='r13-preview-01';
export const WORK_SCHEMA='whw.r13.work';
export const PLAN_SCHEMA='whw.r13.plan';
export const RECEIPT_SCHEMA='whw.r13.receipt';
export const LOCAL_PLAN_SCHEMA='whw.r13.local-plan';
export const STATUS_LABELS={same:'一致',modified:'不同',new:'新增',remote_only:'目標獨有',unknown:'未知',unverified:'未驗證',conflict:'衝突',incomparable:'不可比較',closed_unknown:'未知已結案',applied:'已完成',invalidated:'已失效'};

const textEncoder=new TextEncoder();

export function clone(value){return value===undefined?undefined:JSON.parse(JSON.stringify(value));}
export function stable(value){
  if(value===undefined)return 'undefined';
  if(value===null)return 'null';
  if(typeof value==='number'||typeof value==='boolean')return JSON.stringify(value);
  if(typeof value==='string')return JSON.stringify(value);
  if(value instanceof Uint8Array)return `[${[...value].join(',')}]`;
  if(Array.isArray(value))return `[${value.map(stable).join(',')}]`;
  if(typeof value==='object')return `{${Object.keys(value).sort().map(k=>`${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
  return JSON.stringify(String(value));
}
function toBytes(value){
  if(value instanceof Uint8Array)return new Uint8Array(value);
  if(value instanceof ArrayBuffer)return new Uint8Array(value.slice(0));
  if(Array.isArray(value))return new Uint8Array(value);
  return textEncoder.encode(String(value??''));
}
function syntheticDigestBytes(bytes){let h=2166136261;for(const byte of bytes){h^=byte;h=Math.imul(h,16777619);}return `synthetic-${(h>>>0).toString(16).padStart(8,'0')}`;}
function syntheticDigest(value){return syntheticDigestBytes(toBytes(typeof value==='string'?value:stable(value)));}
function hasOriginalBytes(entry){return Boolean(entry&&((entry.content!==undefined&&entry.content!==null)||Array.isArray(entry.bytes)));}
function entryBytes(entry){return entry?.content!==undefined&&entry?.content!==null?toBytes(entry.content):Array.isArray(entry?.bytes)?new Uint8Array(entry.bytes):null;}
function hasValidFullDigest(entry){const bytes=entryBytes(entry);return Boolean(bytes&&entry?.size===bytes.byteLength&&entry?.digest&&entry?.digestAlgorithm&&entry.digest===syntheticDigestBytes(bytes));}
function entryGroup(entries){
  const groups=new Map();
  for(const entry of entries||[]){const path=String(entry?.path??'');const list=groups.get(path)||[];list.push(entry);groups.set(path,list);}
  return groups;
}
function contextFields(identity){return ['instance','context','build','provenance','scope','lineageId','workId','generation'];}
function sameWorkIdentity(a,b){return Boolean(a&&b&&contextFields(a).every(key=>stable(a[key])===stable(b[key])));}
function validateIdentity(identity,errors,prefix='identity'){
  if(!identity||typeof identity!=='object'||Array.isArray(identity)){errors.push(`${prefix}.malformed`);return false;}
  for(const key of ['instance','context','build','provenance','scope','lineageId','workId','stateRevision'])if(typeof identity[key]!=='string'||!identity[key])errors.push(`${prefix}.${key}`);
  if(!Number.isInteger(identity.generation)||identity.generation<1)errors.push(`${prefix}.generation`);
  return errors.length===0;
}
function validatePlanShape(plan,errors,prefix='plan'){
  if(plan===null||plan===undefined)return true;
  if(!plan||typeof plan!=='object'||Array.isArray(plan)){errors.push(`${prefix}.malformed`);return false;}
  if(plan.schema!==PLAN_SCHEMA)errors.push(`${prefix}.schema`);
  if(plan.version!=='1')errors.push(`${prefix}.version`);
  if(!['update','recovery'].includes(plan.kind))errors.push(`${prefix}.kind`);
  for(const key of ['planId','workId','lineageId','scope'])if(typeof plan[key]!=='string'||!plan[key])errors.push(`${prefix}.${key}`);
  if(!Number.isInteger(plan.generation)||plan.generation<1)errors.push(`${prefix}.generation`);
  validateIdentity(plan.identity,errors,`${prefix}.identity`);
  if(!Array.isArray(plan.changes)||plan.changes.length===0)errors.push(`${prefix}.changes`);
  else for(const change of plan.changes){
    if(!change||typeof change.path!=='string'||!change.path)errors.push(`${prefix}.change.path`);
    if(!['create','replace','restore','delete'].includes(change.action))errors.push(`${prefix}.change.action`);
    if(typeof change.after!=='string'&&change.after!==null)errors.push(`${prefix}.change.after`);
    if(typeof change.before!=='string'&&change.before!==null)errors.push(`${prefix}.change.before`);
    if(typeof change.digestAlgorithm!=='string'||!change.digestAlgorithm)errors.push(`${prefix}.change.digestAlgorithm`);
  }
  return errors.length===0;
}
function validateReceiptShape(receipt,errors,prefix='receipt'){
  if(receipt===null||receipt===undefined)return true;
  if(!receipt||typeof receipt!=='object'||Array.isArray(receipt)){errors.push(`${prefix}.malformed`);return false;}
  if(receipt.schema!==RECEIPT_SCHEMA)errors.push(`${prefix}.schema`);
  if(receipt.version!=='1')errors.push(`${prefix}.version`);
  if(typeof receipt.receiptId!=='string'||!receipt.receiptId)errors.push(`${prefix}.receiptId`);
  if(typeof receipt.planId!=='string'||!receipt.planId)errors.push(`${prefix}.planId`);
  if(!['unknown_outcome','applied','already_applied','not_applied_or_conflict','closed_unknown','recovered'].includes(receipt.state))errors.push(`${prefix}.state`);
  validateIdentity(receipt.identity,errors,`${prefix}.identity`);
  validateIdentity(receipt.resultIdentity,errors,`${prefix}.resultIdentity`);
  if(!Array.isArray(receipt.changes))errors.push(`${prefix}.changes`);
  return errors.length===0;
}

export function fixtureEntry(path,content,kind='file',options={}){
  if(kind==='directory')return {path,kind,size:null,digest:null,digestAlgorithm:null,content:null,bytes:null,source:options.source||'synthetic',sourceId:options.sourceId||'fixture'};
  const bytes=toBytes(content);const text=typeof content==='string';
  return {path,kind,size:bytes.byteLength,digest:syntheticDigestBytes(bytes),digestAlgorithm:'synthetic-fnv1a-bytes',content:text?content:null,bytes:text?null:[...bytes],source:options.source||'synthetic',sourceId:options.sourceId||'fixture'};
}
export function identity(instance,context,build='r13-synthetic-1',scope='.',options={}){
  const lineageId=options.lineageId||`lineage-${syntheticDigest(`${instance}|${context}|${build}|${scope}`)}`;
  const workId=options.workId||`work-${syntheticDigest(`${lineageId}|${options.generation||1}`)}`;
  return {instance,context,build,provenance:options.provenance||'simulated',scope,observationEpoch:options.observationEpoch||'preview-epoch-1',observationRevision:options.observationRevision||`${context}-rev-1`,stateRevision:options.stateRevision||`state-${syntheticDigest(`${lineageId}|${options.generation||1}`)}`,lineageId,workId,generation:options.generation||1};
}
function serviceFixture(id,name,kind,state,details,data){return {id,name,kind,source:'synthetic service registry',state,details,data:clone(data)};}
function makeGrowthFixture(){return {dem:{id:'dem-web-edit',title:'Edit the selected web resource',status:'gap',goal:'Modify a verified resource without losing scope.'},operations:[{id:'resources.enumerate',version:'1',state:'registered'},{id:'resources.updateSmall',version:'1',state:'unregistered'},{id:'resources.recoverSmall',version:'1',state:'unregistered'}],adapter:{id:'synthetic-adapter-alpha',state:'unregistered',profile:'loopback fixture only'},test:{id:'ts-r13-synthetic',state:'ready',scope:'synthetic alpha'},release:{id:'rl-r13-preview',state:'draft',identity:'synthetic-release-r13',generation:1},verification:{id:'ev-r13-synthetic',state:'unverified',source:'synthetic alpha',scope:'synthetic alpha'},consumer:{id:'cs-preview-consumer',state:'blocked',known:false,note:'Known consumer is enabled only after independent verification.'}};}
export function makeFixtures(){
  const alpha={id:'alpha',name:'Alpha / POSIX-like',identity:identity('synthetic-alpha','alpha-context'),description:'完整清冊與可用唯讀操作的合成環境。',status:'available',capabilities:{enumerate:'supported',read:'supported',update:'supported',recover:'supported',fingerprint:'supported'},services:[serviceFixture('web','Web service','Web','available','Routes are described only; no URL execution.',{routes:['/','/health'],method:'read-only'}),serviceFixture('table','Data table','Data table','available','Rows are fixture data; no SQL or command input.',{columns:['id','state'],rows:[{id:'alpha-1',state:'ready'},{id:'alpha-2',state:'synthetic'}]})],files:{'index.html':fixtureEntry('index.html','<main>Alpha fixture</main>'),'config.json':fixtureEntry('config.json','{"mode":"alpha","port":8766}'),'notes.txt':fixtureEntry('notes.txt','alpha notes\nkeep this line'),'public/logo.svg':fixtureEntry('public/logo.svg','<svg viewBox="0 0 8 8"><circle cx="4" cy="4" r="3"/></svg>')}};
  const beta={id:'beta',name:'Beta / Windows-like',identity:identity('synthetic-beta','beta-context'),description:'部分清冊、缺少更新能力的合成環境。',status:'limited',capabilities:{enumerate:'partial',read:'supported',update:'unavailable',recover:'unavailable',fingerprint:'unknown'},services:[serviceFixture('web','Web service','Web','limited','Configuration is visible but no remote navigation is performed.',{routes:['/'],method:'read-only'}),serviceFixture('table','Data table','Data table','unknown','Capability is discoverable but not executable.',{columns:['id','state'],rows:[]})],files:{'index.html':fixtureEntry('index.html','<main>Beta fixture</main>'),'config.json':fixtureEntry('config.json','{"mode":"beta","port":8767}'),'notes.txt':fixtureEntry('notes.txt','beta notes\npartial listing')}};
  return {environments:[alpha,beta],growth:makeGrowthFixture()};
}
export function observeEnvironment(env,{reason='refresh'}={}){const next=clone(env);next.identity.observationRevision=`${env.identity.observationRevision}|observe:${reason}:${Number(next.observationCount||0)+1}`;next.observationCount=Number(next.observationCount||0)+1;return next;}
export function listEntries(env,{complete=true}={}){return {source:'synthetic',scope:env.identity.scope,identity:clone(env.identity),capabilities:clone(env.capabilities),complete,completeness:complete?'complete-directory':'partial-listing',entries:Object.values(env.files).map(clone).sort((a,b)=>a.path.localeCompare(b.path))};}
export function makeSyntheticSelection(env){
  const files=Object.values(env.files).filter(x=>x.kind==='file').map(clone);const changed=files.find(x=>x.path==='config.json');
  if(changed){changed.content=changed.content.replace(/876[67]/,'9000');changed.size=textEncoder.encode(changed.content).length;changed.digest=syntheticDigestBytes(textEncoder.encode(changed.content));}
  files.push(fixtureEntry('local-only.txt','local draft from the operator','file',{source:'synthetic-local-selection',sourceId:`selection-${env.id}`}));
  return {source:'synthetic-local-selection',selectionId:`selection-${env.id}-${env.identity.workId}`,workId:env.identity.workId,lineageId:env.identity.lineageId,generation:env.identity.generation,complete:true,completeness:'complete-selection',entries:files};
}
export function compareSnapshots(local,remote){
  const left=entryGroup(local?.entries),right=entryGroup(remote?.entries);const paths=[...new Set([...left.keys(),...right.keys()])].sort();const rows=[];
  for(const path of paths){
    const localEntries=left.get(path)||[],remoteEntries=right.get(path)||[];let state,reason,localEntry=localEntries[0]||null,remoteEntry=remoteEntries[0]||null;
    if(localEntries.length>1||remoteEntries.length>1){state='conflict';reason='DUPLICATE_PATH_PRESERVED';}
    else if(localEntry&&remoteEntry&&localEntry.kind!==remoteEntry.kind){state='conflict';reason='KIND_MISMATCH';}
    else if(localEntry&&remoteEntry&&(!localEntry.digest||!remoteEntry.digest||!hasValidFullDigest(localEntry)||!hasValidFullDigest(remoteEntry))){state='unknown';reason='CONTENT_UNVERIFIED';}
    else if(localEntry&&remoteEntry&&localEntry.digestAlgorithm!==remoteEntry.digestAlgorithm){state='incomparable';reason='DIGEST_ALGORITHM_MISMATCH';}
    else if(localEntry&&remoteEntry){state=localEntry.digest===remoteEntry.digest?'same':'modified';reason='CONTENT_DIGEST';}
    else if(localEntry&&!remoteEntry){state=remote?.complete===true?'new':'unknown';reason=state==='new'?'REMOTE_ABSENCE_KNOWN':'REMOTE_LISTING_INCOMPLETE';}
    else {state=remote?.complete===true&&local?.complete===true?'remote_only':'unknown';reason=state==='remote_only'?'TARGET_ONLY':'INCOMPLETE_LISTING_ABSENCE';}
    rows.push({path,state,reason,local:localEntry?clone(localEntry):null,remote:remoteEntry?clone(remoteEntry):null,localEntries:clone(localEntries),remoteEntries:clone(remoteEntries),sourceIdentity:{local:local?.selectionId||local?.source||null,remote:remote?.identity?.instance||remote?.source||null}});
  }
  return rows;
}
export function buildPlan(local,remote,selected){
  if(!local||!remote||remote.complete!==true)throw Error('TARGET_LISTING_INCOMPLETE');
  if(remote.capabilities?.update&&remote.capabilities.update!=='supported')throw Error('CAPABILITY_UNAVAILABLE:update');
  if(!Array.isArray(selected))throw Error('INVALID_SELECTION');const unique=[...new Set(selected)];if(unique.length!==selected.length)throw Error('DUPLICATE_SELECTION');
  const rows=compareSnapshots(local,remote),changes=[];for(const path of unique){const row=rows.find(x=>x.path===path);if(!row||!['new','modified'].includes(row.state))throw Error(`UNPLANNABLE:${path}`);if(!row.local||!hasOriginalBytes(row.local))throw Error(`ORIGINAL_CONTENT_REQUIRED:${path}`);changes.push({path,action:row.state==='new'?'create':'replace',before:row.remote?.digest??null,after:row.local.digest,digestAlgorithm:row.local.digestAlgorithm,size:row.local.size,entry:clone(row.local),originalContentAvailable:true});}
  if(!changes.length)throw Error('EMPTY_PLAN');const id=remote.identity;const plan={schema:PLAN_SCHEMA,version:'1',kind:'update',planId:'pending',workId:local.workId||id.workId,lineageId:local.lineageId||id.lineageId,generation:local.generation||id.generation,scope:id.scope,identity:clone(id),selectionId:local.selectionId,changes,executionClaim:false,authorization:false};
  return {...plan,planId:`plan-${syntheticDigest(stable({...plan,planId:undefined}))}`};
}
function assertExecutablePlan(env,plan){
  const errors=[];validatePlanShape(plan,errors);if(errors.length)throw Error(`INVALID_PLAN:${errors.join(',')}`);if(!sameWorkIdentity(env.identity,plan.identity))throw Error('STALE_PLAN');if(env.identity.observationRevision!==plan.identity.observationRevision)throw Error('STALE_PLAN');if(plan.kind==='update'&&env.capabilities.update!=='supported')throw Error('CAPABILITY_UNAVAILABLE:update');if(plan.kind==='recovery'&&env.capabilities.recover!=='supported')throw Error('CAPABILITY_UNAVAILABLE:recover');for(const change of plan.changes){if(change.action==='delete')continue;if(change.originalContentAvailable===false||!hasOriginalBytes(change.entry)||!hasValidFullDigest(change.entry))throw Error(`ORIGINAL_CONTENT_REQUIRED:${change.path}`);}
}
export function executePlan(env,plan,{loseResponse=false}={}){
  assertExecutablePlan(env,plan);const next=clone(env),before=[];
  for(const change of plan.changes){const current=next.files[change.path];if((current?.digest??null)!==change.before)throw Error(`BEFORE_MISMATCH:${change.path}`);before.push({path:change.path,entry:current?clone(current):null});if(change.action==='delete')delete next.files[change.path];else next.files[change.path]=clone(change.entry);}
  next.identity.observationRevision=`${env.identity.observationRevision}|apply:${plan.planId}`;next.identity.stateRevision=`state-${syntheticDigest(stable({previous:env.identity.stateRevision,planId:plan.planId,files:next.files}))}`;
  const receipt={schema:RECEIPT_SCHEMA,version:'1',receiptId:`receipt-${syntheticDigest(plan.planId)}`,planId:plan.planId,kind:plan.kind,identity:clone(plan.identity),resultIdentity:clone(next.identity),workId:plan.workId,lineageId:plan.lineageId,generation:plan.generation,changes:plan.changes.map((x,i)=>({...x,beforeEntry:before[i].entry})),state:loseResponse?'unknown_outcome':'applied',responseObserved:!loseResponse,obligation:loseResponse?'unknown':'none'};
  return {environment:next,receipt};
}
export function reconcileReceipt(env,receipt){
  const errors=[];if(!validateReceiptShape(receipt,errors))return {state:'blocked',reason:'INVALID_RECEIPT',errors};if(!sameWorkIdentity(env.identity,receipt.resultIdentity))return {state:'blocked',reason:'WORK_IDENTITY_MISMATCH'};if(env.identity.stateRevision!==receipt.resultIdentity.stateRevision)return {state:'blocked',reason:'HISTORICAL_STATE_MISMATCH'};const matches=receipt.changes.every(x=>(env.files[x.path]?.digest??null)===x.after);return matches?{state:'already_applied',reason:'CURRENT_DIGEST_MATCH'}:{state:'not_applied_or_conflict',reason:'CURRENT_DIGEST_MISMATCH'};
}
export function buildRecoveryPlan(env,receipt){
  if(!receipt||receipt.state!=='unknown_outcome')throw Error('RECOVERY_REQUIRES_UNKNOWN');const check=reconcileReceipt(env,receipt);if(check.state!=='already_applied')throw Error(`RECOVERY_NOT_SAFE:${check.reason}`);const changes=receipt.changes.map(change=>({path:change.path,action:change.beforeEntry?'restore':'delete',before:change.after,after:change.beforeEntry?.digest??null,digestAlgorithm:change.beforeEntry?.digestAlgorithm||change.digestAlgorithm,size:change.beforeEntry?.size??0,entry:change.beforeEntry?clone(change.beforeEntry):null,originalContentAvailable:change.beforeEntry?hasOriginalBytes(change.beforeEntry):true}));const preview=clone(env);for(const change of changes){if(change.action==='delete')delete preview.files[change.path];else preview.files[change.path]=clone(change.entry);}const plan={schema:PLAN_SCHEMA,version:'1',kind:'recovery',planId:'pending',sourceReceiptId:receipt.receiptId,workId:receipt.workId,lineageId:receipt.lineageId,generation:receipt.generation,scope:receipt.identity.scope,identity:clone(receipt.resultIdentity),changes,files:preview.files,executionClaim:false,authorization:false};return {...plan,planId:`recovery-${syntheticDigest(stable({...plan,planId:undefined}))}`};
}
export function recoverReceipt(env,receipt){return buildRecoveryPlan(env,receipt);}
export function closeUnknownReceipt(receipt,reason='operator-confirmed-unknown'){if(!receipt||receipt.state!=='unknown_outcome')throw Error('UNKNOWN_OBLIGATION_REQUIRED');return {...clone(receipt),state:'closed_unknown',obligation:'closed',closure:{reason,at:'operator-confirmed'}};}
export function validateImport(payload,currentIdentity=null){
  const errors=[];if(!payload||typeof payload!=='object'||Array.isArray(payload)){return {ok:false,errors:['MALFORMED']};}
  if(payload.schema==='whw.r13.workspace'&&payload.version==='1'&&payload.identity&&typeof payload.identity==='object'&&!payload.plan&&!payload.receipt){const legacyMismatch=currentIdentity&&contextFields(payload.identity).some(key=>stable(payload.identity[key])!==stable(currentIdentity[key]));return legacyMismatch?{ok:false,legacy:true,errors:['IDENTITY_MISMATCH']}:{ok:true,legacy:true,errors:[]};}
  if(payload.schema!==WORK_SCHEMA)errors.push('SCHEMA');if(payload.version!=='1')errors.push('VERSION');if(!['native','standalone'].includes(payload.mode))errors.push('MODE');if(typeof payload.scope!=='string'||!payload.scope)errors.push('SCOPE');validateIdentity(payload.identity,errors);if(payload.lineageId!==payload.identity?.lineageId)errors.push('LINEAGE');if(payload.workId!==payload.identity?.workId)errors.push('WORK_ID');if(!Number.isInteger(payload.generation)||payload.generation<1)errors.push('GENERATION');if(payload.identity&&payload.generation!==payload.identity.generation)errors.push('GENERATION_IDENTITY');validatePlanShape(payload.plan,errors);validateReceiptShape(payload.receipt,errors);if(payload.plan&&payload.plan.identity&&!sameWorkIdentity(payload.plan.identity,payload.identity))errors.push('PLAN_IDENTITY');if(payload.plan&&(payload.plan.workId!==payload.workId||payload.plan.lineageId!==payload.lineageId||payload.plan.generation!==payload.generation||payload.plan.scope!==payload.scope))errors.push('PLAN_WORK_BINDING');if(payload.receipt&&payload.receipt.identity&&!sameWorkIdentity(payload.receipt.identity,payload.identity))errors.push('RECEIPT_IDENTITY');if(payload.receipt&&(payload.receipt.workId!==payload.workId||payload.receipt.lineageId!==payload.lineageId||payload.receipt.generation!==payload.generation||payload.receipt.identity?.scope!==payload.scope))errors.push('RECEIPT_WORK_BINDING');if(payload.plan&&payload.plan.scope!==payload.scope)errors.push('PLAN_SCOPE');if(payload.receipt&&payload.plan&&payload.receipt.planId!==payload.plan.planId)errors.push('RECEIPT_PLAN');if(currentIdentity&&!sameWorkIdentity(payload.identity,currentIdentity))errors.push('CURRENT_IDENTITY_MISMATCH');return {ok:errors.length===0,errors};
}
export function redactPlanForWork(plan){if(!plan)return null;const out=clone(plan);out.originalContentAvailable=false;out.changes=out.changes.map(change=>({...change,originalContentAvailable:false,entry:change.entry?{path:change.entry.path,kind:change.entry.kind,size:change.entry.size,digest:change.entry.digest,digestAlgorithm:change.entry.digestAlgorithm,source:change.entry.source,sourceId:change.entry.sourceId}:null}));return out;}
export function redactReceiptForWork(receipt){if(!receipt)return null;const out=clone(receipt);out.changes=out.changes.map(change=>({...change,beforeEntry:change.beforeEntry?{path:change.beforeEntry.path,kind:change.beforeEntry.kind,size:change.beforeEntry.size,digest:change.beforeEntry.digest,digestAlgorithm:change.beforeEntry.digestAlgorithm,source:change.beforeEntry.source,sourceId:change.beforeEntry.sourceId}:null}));return out;}
export function makeWorkExport({mode='native',identity:workIdentity,plan=null,receipt=null}){const id=clone(workIdentity||plan?.identity||receipt?.identity);if(!id)throw Error('WORK_IDENTITY_REQUIRED');return {schema:WORK_SCHEMA,version:'1',appVersion:APP_VERSION,mode,scope:id.scope,identity:id,lineageId:id.lineageId,workId:id.workId,generation:id.generation,plan:redactPlanForWork(plan),receipt:redactReceiptForWork(receipt),authorization:false,connection:null,executionClaim:false};}
export function buildLocalPlan(baseline,current,selected=[],drafts={}){
  if(!baseline||!current||!Array.isArray(selected))throw Error('LOCAL_SELECTION_REQUIRED');const unique=[...new Set(selected)];if(unique.length!==selected.length)throw Error('DUPLICATE_SELECTION');const rows=compareSnapshots(current,{...baseline,complete:baseline.complete===true});const changes=[];for(const path of unique){const row=rows.find(x=>x.path===path);if(!row||!['new','modified'].includes(row.state))throw Error(`UNPLANNABLE_LOCAL:${path}`);if(!row.local||!hasOriginalBytes(row.local))throw Error(`LOCAL_CONTENT_REQUIRED:${path}`);changes.push({path,action:row.state==='new'?'create':'replace',before:row.remote?.digest??null,after:row.local.digest,digestAlgorithm:row.local.digestAlgorithm,size:row.local.size,draft:drafts[`${current.selectionId}:${path}`]??null,entry:clone(row.local),executionClaim:false});}if(!changes.length)throw Error('EMPTY_LOCAL_PLAN');return {schema:LOCAL_PLAN_SCHEMA,version:'1',source:'true-local',scope:'local-device',baselineSelectionId:baseline.selectionId,currentSelectionId:current.selectionId,baselineComplete:baseline.complete===true,currentComplete:current.complete===true,changes,executionClaim:false,authorization:false,planId:`local-${syntheticDigest(stable({baseline:baseline.selectionId,current:current.selectionId,changes}))}`};
}
export function buildServicePlan(env,serviceIds=['web','table']){if(!env||env.identity.provenance!=='simulated')throw Error('SYNTHETIC_ONLY');if(!Array.isArray(serviceIds)||!serviceIds.length)throw Error('SERVICE_SELECTION_REQUIRED');const targets=serviceIds.map(id=>env.services.find(service=>service.id===id)).filter(Boolean);if(targets.length!==serviceIds.length)throw Error('SERVICE_NOT_FOUND');if(targets.some(service=>service.state==='unknown'||service.state==='limited'))throw Error('SERVICE_CAPABILITY_UNAVAILABLE');return {schema:'whw.r13.service-plan',version:'1',kind:'service',workId:env.identity.workId,lineageId:env.identity.lineageId,generation:env.identity.generation,identity:clone(env.identity),targets:targets.map(service=>({serviceId:service.id,kind:service.kind,source:service.source,status:'pending'})),executionClaim:false,authorization:false,planId:`service-${syntheticDigest(stable({identity:env.identity,serviceIds}))}`};}
export function executeServicePlan(env,plan,{outcomes={}}={}){if(!plan||plan.schema!=='whw.r13.service-plan'||!sameWorkIdentity(env.identity,plan.identity))throw Error('STALE_SERVICE_PLAN');const receipts=plan.targets.map(target=>({serviceId:target.serviceId,kind:target.kind,state:outcomes[target.serviceId]||'applied',responseObserved:(outcomes[target.serviceId]||'applied')!=='unknown',reason:(outcomes[target.serviceId]||'applied')==='unknown'?'UNKNOWN_RESPONSE':'SYNTHETIC_APPLIED'}));const state=receipts.every(x=>x.state==='applied')?'applied':receipts.some(x=>x.state==='applied')?'partial':'unknown';return {state,receipts,obligations:receipts.filter(x=>x.state==='unknown')};}
export function publishCapability(growth){const next=clone(growth);next.operations=next.operations.map(operation=>({...operation,state:'registered'}));next.adapter={...next.adapter,state:'released'};next.test={...next.test,state:'ready'};next.release={...next.release,state:'published',generation:Number(next.release.generation||1)+1,verificationId:null};next.verification={...next.verification,state:'unverified',result:null};next.consumer={...next.consumer,state:'blocked',known:false,note:'Release exists but requires independent verification before consumption.'};return next;}
export function verifyCapability(growth){if(growth?.release?.state!=='published')throw Error('RELEASE_REQUIRED');const next=clone(growth);next.test={...next.test,state:'passed'};next.verification={...next.verification,state:'passed',result:'independent synthetic replay passed'};next.release={...next.release,verificationId:next.verification.id};next.consumer={...next.consumer,state:'known',known:true,note:'Uses the independently verified synthetic release.'};return next;}
export function invalidateCapability(growth,reason='fixture changed'){const next=clone(growth);next.verification={...next.verification,state:'invalidated',reason};next.release={...next.release,state:'retained-invalid',active:false};next.consumer={...next.consumer,state:'blocked',known:false,note:'Consumer is blocked until a new independent verification.'};return next;}
