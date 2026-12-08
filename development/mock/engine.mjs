import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
const load=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const contract=load('../../contracts/operations.json');
const fixture=load('../scenarios/basic.json');
export const modes=['normal','missing-adapter','unsupported','temporary-failure'];
export function createMock(mode='normal'){
 if(!modes.includes(mode))throw Error('Unknown mock scenario');
 let ctx; const build='mock-r9-1';const reset=()=>ctx='mock:'+fixture.id+':'+mode+':'+randomUUID();reset();
 const ops=Object.keys(contract.operations), verified=['fs.list','fs.read_text'];
 const absent=op=>mode==='missing-adapter'&&op==='fs.read_text';
 const unsupported=op=>mode==='unsupported'&&op==='fs.read_text';
 const env={runtime:'SIMULATED',runtimeVersion:fixture.id,sapi:'mock',os:'simulated',workspace:'Synthetic data only',limits:contract.limits,source:'simulated',unknown:[]};
 function operation(op,input){
  if(absent(op))return ['OPERATION_NOT_IMPLEMENTED'];if(unsupported(op))return ['CAPABILITY_UNSUPPORTED'];
  if(mode==='temporary-failure'&&op==='fs.read_text')return ['TEMPORARY_FAILURE'];
  const p=input.path;if(typeof p!=='string')return ['INVALID_INPUT'];
  if(p.startsWith('/')||p.includes('\\')||p.includes(':')||p.split('/').includes('..'))return ['ACCESS_RESTRICTED'];
  if(op==='fs.list'&&Object.hasOwn(fixture.directories,p))return [null,{entries:fixture.directories[p],truncated:false}];
  if(op==='fs.read_text'&&Object.hasOwn(fixture.files,p))return [null,{text:fixture.files[p],encoding:'utf-8'}];
  return ['RESOURCE_NOT_FOUND'];
 }
 function handle(q){
  const wrap=(status,body)=>({status,body:{version:contract.version,requestId:typeof q?.requestId==='string'?q.requestId:null,operation:typeof q?.operation==='string'?q.operation:null,contextId:ctx,...body}});
  const error=code=>wrap(contract.errors[code],{ok:false,error:{code,message:'SIMULATED: '+code}}),ok=data=>wrap(200,{ok:true,data});
  if(!q||typeof q!=='object'||typeof q.requestId!=='string'||!q.requestId||q.requestId.length>80||typeof q.operation!=='string'||!q.input||typeof q.input!=='object'||Array.isArray(q.input))return error('INVALID_INPUT');
  if(q.version!==contract.version)return error('CONTRACT_MISMATCH');
  if(q.operation!=='core.bootstrap'&&q.contextId!==ctx)return error('CONTEXT_CHANGED');
  if(!ops.includes(q.operation))return error('OPERATION_NOT_IMPLEMENTED');
  if(q.operation==='core.bootstrap')return ok({backend:'mock',build,environment:env,operations:ops.filter(op=>!absent(op)),verifiable:verified});
  if(q.operation==='env.summary')return ok(env);
  if(q.operation==='capability.verify'){
   const op=q.input.operation;if(!verified.includes(op)||('path' in q.input&&typeof q.input.path!=='string'))return error('INVALID_INPUT');
   const scoped=Object.hasOwn(q.input,'path'), p=scoped?q.input.path:undefined;
   const [failure]=scoped?operation(op,{path:p}):['RESOURCE_NOT_FOUND'];
   const outcome=absent(op)||unsupported(op)?'none':!failure?'pass':'inconclusive';
   return ok({operation:op,operationVersion:contract.version,backend:'mock',build,support:unsupported(op)?'unsupported':'supported',adapter:absent(op)?'absent':'present',outcome,contextId:ctx,provenance:'simulated',condition:'SIMULATED scenario '+mode,observedAt:new Date().toISOString(),reason:'SIMULATED: '+(failure||'success'),...(scoped?{scopePath:p}:{})});
  }
  const [failure,data]=operation(q.operation,q.input);return failure?error(failure):ok(data);
 }
 return {handle,reset};
}
