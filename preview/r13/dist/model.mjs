export const APP_VERSION='r13-preview-01';
export const STATUS_LABELS={same:'一致',modified:'不同',new:'新增',remote_only:'目標獨有',unknown:'未知',unverified:'未驗證',conflict:'衝突',incomparable:'不可比較'};

export function clone(value){return JSON.parse(JSON.stringify(value));}
export function stable(value){
  if(Array.isArray(value))return `[${value.map(stable).join(',')}]`;
  if(value&&typeof value==='object')return `{${Object.keys(value).sort().map(k=>`${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
  return JSON.stringify(value);
}
function syntheticDigest(value){let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return `synthetic-${(h>>>0).toString(16).padStart(8,'0')}`;}
export function fixtureEntry(path,content,kind='file'){
  if(kind==='directory')return {path,kind,size:null,digest:null,content:null};
  return {path,kind,size:new TextEncoder().encode(content).length,digest:syntheticDigest(content),content};
}
export function identity(instance,context,build='r13-synthetic-1',scope='.'){
  return {instance,context,build,provenance:'simulated',scope,observationEpoch:'preview-epoch-1',observationRevision:`${context}-rev-1`};
}
export function makeFixtures(){
  const alpha={id:'alpha',name:'Alpha / POSIX-like',identity:identity('synthetic-alpha','alpha-context'),description:'完整清冊與可用唯讀操作的合成環境。',status:'available',capabilities:{enumerate:'supported',read:'supported',update:'supported',recover:'supported',fingerprint:'supported'},services:[{id:'web',name:'Web service',kind:'Web',source:'synthetic service registry',state:'available',details:'Routes are described only; no URL execution.'},{id:'table',name:'Data table',kind:'Data table',source:'synthetic service registry',state:'available',details:'Rows are fixture data; no SQL or command input.'}],files:{'index.html':fixtureEntry('index.html','<main>Alpha fixture</main>'),'config.json':fixtureEntry('config.json','{"mode":"alpha","port":8766}'),'notes.txt':fixtureEntry('notes.txt','alpha notes\nkeep this line'),'public/logo.svg':fixtureEntry('public/logo.svg','<svg viewBox="0 0 8 8"><circle cx="4" cy="4" r="3"/></svg>')}};
  const beta={id:'beta',name:'Beta / Windows-like',identity:identity('synthetic-beta','beta-context'),description:'部分清冊、缺少更新能力的合成環境。',status:'limited',capabilities:{enumerate:'partial',read:'supported',update:'unavailable',recover:'unavailable',fingerprint:'unknown'},services:[{id:'web',name:'Web service',kind:'Web',source:'synthetic service registry',state:'limited',details:'Configuration is visible but no remote navigation is performed.'},{id:'table',name:'Data table',kind:'Data table',source:'synthetic service registry',state:'unknown',details:'Capability is discoverable but not executable.'}],files:{'index.html':fixtureEntry('index.html','<main>Beta fixture</main>'),'config.json':fixtureEntry('config.json','{"mode":"beta","port":8767}'),'notes.txt':fixtureEntry('notes.txt','beta notes\npartial listing')}};
  return {environments:[alpha,beta],growth:{dem:{id:'dem-web-edit',title:'Edit the selected web resource',status:'gap',goal:'Modify a verified resource without losing scope.'},operations:[{id:'resources.enumerate',version:'1',state:'registered'},{id:'resources.updateSmall',version:'1',state:'unregistered'},{id:'resources.recoverSmall',version:'1',state:'unregistered'}],adapter:{id:'synthetic-adapter-alpha',state:'unregistered',profile:'loopback fixture only'},test:{id:'ts-r13-synthetic',state:'ready',scope:'synthetic alpha'},release:{id:'rl-r13-preview',state:'draft',identity:'synthetic-release-r13'},consumer:{id:'cs-preview-consumer',state:'ready',note:'Uses a known synthetic result; no authorization.'}}};
}
export function listEntries(env,{complete=true}={}){return {source:'synthetic',scope:env.identity.scope,identity:clone(env.identity),complete,entries:Object.values(env.files).map(clone).sort((a,b)=>a.path.localeCompare(b.path))};}
export function makeSyntheticSelection(env){
  const files=Object.values(env.files).filter(x=>x.kind==='file').map(clone);
  const changed=files.find(x=>x.path==='config.json');if(changed){changed.content=changed.content.replace(/876[67]/,'9000');changed.size=new TextEncoder().encode(changed.content).length;changed.digest=syntheticDigest(changed.content);}
  files.push(fixtureEntry('local-only.txt','local draft from the operator'));
  return {source:'synthetic-local-selection',selectionId:`selection-${env.id}`,complete:true,entries:files};
}
export function compareSnapshots(local,remote){
  const left=new Map((local?.entries||[]).map(x=>[x.path,x]));const right=new Map((remote?.entries||[]).map(x=>[x.path,x]));const rows=[];
  for(const path of [...new Set([...left.keys(),...right.keys()])].sort()){
    const a=left.get(path),b=right.get(path);let state,reason;
    if(a&&b&&a.kind!==b.kind){state='conflict';reason='KIND_MISMATCH';}
    else if(a&&b&&a.digest&&b.digest){state=a.digest===b.digest?'same':'modified';reason='CONTENT_DIGEST';}
    else if(a&&b){state='unknown';reason='CONTENT_UNVERIFIED';}
    else if(a&&!b){state=remote?.complete===true?'new':'unknown';reason=state==='new'?'REMOTE_ABSENCE_KNOWN':'REMOTE_LISTING_INCOMPLETE';}
    else {state=remote?.complete===true?'remote_only':'unknown';reason=state==='remote_only'?'TARGET_ONLY':'TARGET_LISTING_INCOMPLETE';}
    rows.push({path,state,reason,local:a?clone(a):null,remote:b?clone(b):null});
  }
  return rows;
}
export function buildPlan(local,remote,selected){
  if(!local||!remote||remote.complete!==true)throw Error('TARGET_LISTING_INCOMPLETE');
  const unique=[...new Set(selected||[])];if(unique.length!==selected.length)throw Error('DUPLICATE_SELECTION');
  const rows=compareSnapshots(local,remote);const changes=[];
  for(const path of unique){const row=rows.find(x=>x.path===path);if(!row||!['new','modified'].includes(row.state))throw Error(`UNPLANNABLE:${path}`);changes.push({path,action:row.state==='new'?'create':'replace',before:row.remote?.digest??null,after:row.local.digest,size:row.local.size,entry:clone(row.local)});}
  if(!changes.length)throw Error('EMPTY_PLAN');
  const plan={schema:'whw.r13.plan',version:'1',identity:clone(remote.identity),selectionId:local.selectionId,changes,executionClaim:false,authorization:false};
  return {...plan,planId:`plan-${syntheticDigest(stable(plan))}`};
}
export function stalePlan(plan,remote){return !plan||!remote||stable(plan.identity)!==stable(remote.identity);}
export function executePlan(env,plan,{loseResponse=false}={}){
  if(stalePlan(plan,{identity:env.identity}))throw Error('STALE_PLAN');
  const next=clone(env);const before=[];
  for(const change of plan.changes){const current=next.files[change.path];if((current?.digest??null)!==change.before)throw Error(`BEFORE_MISMATCH:${change.path}`);before.push({path:change.path,entry:current?clone(current):null});next.files[change.path]=clone(change.entry);}
  const receipt={schema:'whw.r13.receipt',version:'1',receiptId:`receipt-${syntheticDigest(plan.planId)}`,planId:plan.planId,identity:clone(plan.identity),changes:plan.changes.map((x,i)=>({...x,beforeEntry:before[i].entry})),state:loseResponse?'unknown_outcome':'applied',responseObserved:!loseResponse};
  return {environment:next,receipt};
}
export function reconcileReceipt(env,receipt){
  if(!receipt||stable(receipt.identity)!==stable(env.identity))return {state:'blocked',reason:'CONTEXT_MISMATCH'};
  const matches=receipt.changes.every(x=>(env.files[x.path]?.digest??null)===x.after);
  return matches?{state:'already_applied',reason:'CURRENT_DIGEST_MATCH'}:{state:'not_applied_or_conflict',reason:'CURRENT_DIGEST_MISMATCH'};
}
export function recoverReceipt(env,receipt){
  const check=reconcileReceipt(env,receipt);if(check.state!=='already_applied')throw Error('RECOVERY_NOT_SAFE');
  const next=clone(env);for(const change of receipt.changes){if(change.beforeEntry)next.files[change.path]=clone(change.beforeEntry);else delete next.files[change.path];}
  return next;
}
export function validateImport(payload,currentIdentity){
  const errors=[];if(!payload||payload.schema!=='whw.r13.workspace')errors.push('SCHEMA');if(payload?.version!=='1')errors.push('VERSION');if(!payload?.identity)errors.push('IDENTITY');if(currentIdentity&&payload?.identity&&stable(payload.identity)!==stable(currentIdentity))errors.push('IDENTITY_MISMATCH');return {ok:errors.length===0,errors};
}
