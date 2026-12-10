import {canonical,deepEqual,sha256,clone,isTyped,unwrap} from './canonical.mjs';
import {assertValidCatalog,assertValidDemand} from './validate.mjs';

const UNKNOWN=Symbol('unknown');
const pathParts=x=>x.split('.');
const get=(root,path)=>{let value=root;for(const part of pathParts(path)){if(value===undefined||value===null||!Object.prototype.hasOwnProperty.call(Object(value),part))return UNKNOWN;value=value[part];}return value;};
function splitFacts(raw){
  if(raw&&typeof raw==='object'&&(Object.prototype.hasOwnProperty.call(raw,'externalFacts')||Object.prototype.hasOwnProperty.call(raw,'inferredFacts'))){
    return {external:raw.externalFacts||{},inferred:raw.inferredFacts||{}};
  }
  return {external:raw||{},inferred:{}};
}
const truth=x=>x===true?true:x===false?false:null;
const triAnd=xs=>xs.includes(false)?false:xs.includes(null)?null:true;
const triOr=xs=>xs.includes(true)?true:xs.includes(null)?null:false;

function resolve(term,env){
  if(term&&Object.prototype.hasOwnProperty.call(term,'const'))return term.const;
  if(!term||typeof term.path!=='string')return UNKNOWN;
  const value=get(env,term.path);return value===undefined?UNKNOWN:(isTyped(value)?value.value:value);
}
function evaluate(p,env){
  if(!p)return true;
  switch(p.op){
    case 'and':return triAnd(p.args.map(x=>evaluate(x,env)));
    case 'or':return triOr(p.args.map(x=>evaluate(x,env)));
    case 'not':{const x=evaluate(p.arg,env);return x===null?null:!x;}
    case 'exists':return resolve(p.value,env)===UNKNOWN?null:true;
    case 'known':return resolve(p.value,env)!==UNKNOWN;
    case 'equals':{const a=resolve(p.left,env),b=resolve(p.right,env);return a===UNKNOWN||b===UNKNOWN?null:deepEqual(a,b);}
    case 'notEquals':{const a=resolve(p.left,env),b=resolve(p.right,env);return a===UNKNOWN||b===UNKNOWN?null:!deepEqual(a,b);}
    case 'in':{const a=resolve(p.value,env);return a===UNKNOWN?null:p.set.some(x=>deepEqual(a,x));}
    case 'lt':case 'lte':case 'gt':case 'gte':{const a=resolve(p.left,env),b=resolve(p.right,env);if(a===UNKNOWN||b===UNKNOWN)return null;if(typeof a!=='number'||typeof b!=='number')return null;return p.op==='lt'?a<b:p.op==='lte'?a<=b:p.op==='gt'?a>b:a>=b;}
    default:return null;
  }
}
function normalizeBound(value){return isTyped(value)?{type:value.type,value:value.value}:value;}
function typedValue(value){return isTyped(value)?value:{type:'json',value};}
function bindingsEqual(a,b){for(const [key,value] of Object.entries(a||{})){if(!Object.prototype.hasOwnProperty.call(b||{},key))return false;if(!deepEqual(normalizeBound(value),normalizeBound(b[key])))return false;}return true;}
function resultType(catalog,id){return catalog.types.find(x=>x.id===id);}
function resultFieldType(type,field){return type?.fields?.[field]||null;}
function providerState(provider){
  if(provider.availability==='missing'||provider.permission==='denied')return 'blocked';
  if(provider.availability==='unknown'||provider.permission==='unknown')return 'conditional';
  return 'ready';
}
function providerReason(provider){if(provider.availability==='missing')return 'PROVIDER_MISSING';if(provider.permission==='denied')return 'PERMISSION_DENIED';if(provider.availability==='unknown')return 'PROVIDER_AVAILABILITY_UNKNOWN';if(provider.permission==='unknown')return 'PERMISSION_UNKNOWN';return null;}

export function invocationIdentity(method,inputs,demand){
  return canonical({method:method.id,version:method.version,inputs,context:{instance:demand.context.instance,context:demand.context.context,build:demand.context.build,provenance:demand.context.provenance,scope:demand.context.scope,observationEpoch:demand.context.observationEpoch,observationRevision:demand.context.observationRevision}});
}

function makeEnv(demand,inputs,provider,method,goal,facts,result=undefined){return {context:demand.context,input:inputs,goal:goal.bindings||{},facts:facts.external,inferred:facts.inferred,provider,method,result};}
function inputValues(method,goal,demand){
  const out={};
  for(const [name,input] of Object.entries(method.inputs||{})){
    const binding=input.binding;
    if(!binding){out[name]=UNKNOWN;continue;}
    if(binding.from==='goal'){
      const v=goal.bindings?.[binding.key];out[name]=v===undefined?UNKNOWN:normalizeBound(v);
    }else if(binding.from==='context'){
      const v=demand.context?.[binding.key];out[name]=v===undefined?UNKNOWN:typedValue(v);
    }else out[name]=binding.value===undefined?UNKNOWN:binding.value;
  }
  return out;
}
function resolveBindings(bindings,env,typeDef){const out={};for(const [k,v] of Object.entries(bindings||{})){const value=resolve(v,env);out[k]=value===UNKNOWN?UNKNOWN:{type:typeDef?.fields?.[k]||'json',value:isTyped(value)?value.value:value};}return out;}
function outputFields(method,env){const fields={};for(const [k,v] of Object.entries(method.provides.fields||{})){const value=resolve(v,env);fields[k]=value===UNKNOWN?UNKNOWN:value;}return fields;}
function makeGoal(type,bindings,predicate){return {resultType:type,bindings:bindings||{},...(predicate?{predicate}: {})};}

export function solve({catalog,demand,facts={},limits={}}){
  assertValidCatalog(catalog);assertValidDemand(demand);
  const factSet=splitFacts(facts);
  const methodsByType=new Map();for(const method of catalog.methods){if(!methodsByType.has(method.provides.resultType))methodsByType.set(method.provides.resultType,[]);methodsByType.get(method.provides.resultType).push(method);}
  const maxDepth=limits.maxDepth??demand.limits?.maxDepth??8;
  const maxAlternatives=limits.maxAlternatives??demand.limits?.maxAlternatives??8;
  const budget={used:0,max:limits.maxNodes??demand.limits?.maxNodes??128};
  const allExcluded=[];
  function search(goal,depth,stack){
    if(depth>maxDepth){return {candidates:[],excluded:[{method:null,reason:'SEARCH_LIMIT',detail:'maximum composition depth reached'}],searchLimited:true};}
    const key=canonical(goal);
    if(stack.includes(key))return {candidates:[],excluded:[{method:null,reason:'RECURSIVE_CYCLE',detail:'same typed goal is already being solved'}],cycle:true};
    if(budget.used++>=budget.max)return {candidates:[],excluded:[{method:null,reason:'SEARCH_LIMIT',detail:'node budget reached'}],searchLimited:true};
    const methods=methodsByType.get(goal.resultType)||[];
    if(!methods.length)return {candidates:[],excluded:[{method:null,reason:'UNSUPPORTED_IN_CATALOG',detail:`no provider method for ${goal.resultType}`}],unsupported:true};
    const candidates=[],excluded=[];let hasUnknown=false,hasBlocked=false,hasCycle=false,hasLimit=false;
    for(const method of methods){
      const provider=catalog.providers.find(x=>x.id===method.provider);
      const inputs=inputValues(method,goal,demand);
      const unresolvedInputs=Object.entries(inputs).filter(([,v])=>v===UNKNOWN).map(([k])=>`input.${k}`);
      if(unresolvedInputs.length){excluded.push({method:`${method.id}@${method.version}`,reason:'INPUT_UNBOUND',detail:unresolvedInputs.join(',')});hasUnknown=true;continue;}
      const envBase=makeEnv(demand,inputs,provider,method,goal,factSet);
      if(!provider){excluded.push({method:`${method.id}@${method.version}`,reason:'PROVIDER_MISSING',detail:'provider not found'});hasBlocked=true;continue;}
      const pstate=providerState(provider),pre=method.preconditions?.map(x=>evaluate(x,envBase))||[];
      const preState=triAnd(pre);
      if(pstate==='blocked'||preState===false){excluded.push({method:`${method.id}@${method.version}`,reason:providerReason(provider)||'PRECONDITION_FALSE',detail:providerReason(provider)||'declared precondition is false'});hasBlocked=true;continue;}
      const providerUnknown=pstate==='conditional';const conditionUnknown=preState===null;
      const outBindings=resolveBindings(method.provides.bindings,envBase,resultType(catalog,method.provides.resultType));
      if(!bindingsEqual(goal.bindings,outBindings)){excluded.push({method:`${method.id}@${method.version}`,reason:'GOAL_BINDING_MISMATCH',detail:'provided scope/resource binding does not match the typed demand'});hasBlocked=true;continue;}
      const output=outputFields(method,envBase);
      const env={...envBase,result:output};
      const goalState=evaluate(goal.predicate,env);
      if(goalState===false){excluded.push({method:`${method.id}@${method.version}`,reason:'GOAL_NOT_GUARANTEED',detail:'method output does not satisfy requested predicate'});hasBlocked=true;continue;}
      const children=[];let childFailure=false,childConditional=false,childSearchLimited=false,childUnsupported=false;
      for(const req of method.requires){
        const bindings=resolveBindings(req.bindings,envBase,resultType(catalog,req.resultType));
        if(Object.values(bindings).some(v=>v===UNKNOWN)){children.push({slot:req.slot||req.resultType,candidates:[],unresolved:['required binding']});childConditional=true;continue;}
        const childGoal=makeGoal(req.resultType,Object.fromEntries(Object.entries(bindings).map(([k,v])=>[k,typedValue(v)])),req.predicate);
        const child=search(childGoal,depth+1,[...stack,key]);
        children.push({slot:req.slot||req.resultType,goal:childGoal,...child});
        if(!child.candidates.length){childFailure=true;childConditional ||= Boolean(child.searchLimited||child.cycle);childSearchLimited ||= Boolean(child.searchLimited);childUnsupported ||= Boolean(child.unsupported);}
      }
      if(childFailure){
        const reason=childSearchLimited?'SEARCH_LIMIT':childUnsupported?'UNSUPPORTED_IN_CATALOG':'REQUIRED_RESULT_UNAVAILABLE';
        excluded.push({method:`${method.id}@${method.version}`,reason,detail:'one or more required results have no candidate'});hasUnknown ||= childConditional;hasLimit ||= childSearchLimited;hasCycle ||= Boolean(children.some(c=>c.cycle));continue;
      }
      const dependencies=children.flatMap(x=>x.candidates[0]?.nodes||[]);const edges=children.flatMap(x=>x.candidates[0]?.edges||[]);
      const node={method:`${method.id}@${method.version}`,methodId:method.id,version:method.version,effect:method.effect,pure:method.pure,inputs,invocationKey:invocationIdentity(method,inputs,demand),bindings:outBindings,contract:{preconditions:method.preconditions||[],effects:method.effects||[],invariants:method.invariants||[],postconditions:method.postconditions||[],verification:method.verification||[]},result:{type:goal.resultType,fields:Object.fromEntries(Object.entries(output).map(([k,v])=>[k,v===UNKNOWN?null:v]))}};
      const postconditionUnknown=goalState===null;
      const status=providerUnknown||conditionUnknown||postconditionUnknown||children.some(x=>x.candidates[0]?.status==='conditional')?'conditional':'ready';
      candidates.push({status,nodes:[...dependencies,node],edges:[...edges,...children.flatMap(x=>x.candidates[0]?[...x.candidates[0].edges,{from:x.candidates[0].root,to:node.method+'#'+node.invocationKey}]:[])],root:node.method+'#'+node.invocationKey,unresolvedConditions:[...(providerUnknown?[providerReason(provider)]:[]),...(conditionUnknown?['METHOD_PRECONDITION_UNKNOWN']:[]),...(postconditionUnknown?['POSTCONDITION_UNKNOWN']:[]),...children.flatMap(x=>x.candidates[0]?.unresolvedConditions||[])].filter(Boolean),excludedMethods:children.flatMap(x=>x.candidates[0]?.excludedMethods||[]),goal});
      if(candidates.length>=maxAlternatives)break;
    }
    return {candidates:candidates.slice(0,maxAlternatives),excluded,searchLimited:hasLimit,unsupported:!candidates.length&&!hasBlocked&&!hasUnknown&&(methods.length===0||excluded.every(x=>x.reason==='UNSUPPORTED_IN_CATALOG')),cycle:hasCycle};
  }
  const perGoal=demand.goals.map((goal,index)=>{const r=search(goal,0,[]);const allEx=r.excluded.map(x=>({...x,goal:index}));allExcluded.push(...allEx);return {goalIndex:index,goal,candidates:r.candidates,excludedMethods:allEx,statuses:r.candidates.map(x=>x.status),searchLimited:r.searchLimited,unsupported:r.unsupported};});
  const combinations=[{goals:[],nodes:[],edges:[],unresolvedConditions:[],excludedMethods:[]}];
  for(const g of perGoal){
    const next=[];
    for(const combo of combinations){for(const candidate of g.candidates){
      const nodes=[...combo.nodes],edges=[...combo.edges];
      for(const node of candidate.nodes){
        const shareable=node.pure&&['read','verify'].includes(node.effect);
        const existing=shareable?nodes.find(x=>x.pure&&['read','verify'].includes(x.effect)&&x.invocationKey===node.invocationKey):null;
        if(!existing)nodes.push({...node});
      }
      for(const edge of candidate.edges)if(!edges.some(x=>deepEqual(x,edge)))edges.push(edge);
      next.push({goals:[...combo.goals,g.goalIndex],nodes,edges,unresolvedConditions:[...combo.unresolvedConditions,...candidate.unresolvedConditions],excludedMethods:[...combo.excludedMethods,...candidate.excludedMethods],status:combo.status==='conditional'||candidate.status==='conditional'?'conditional':'ready'});
      if(next.length>=maxAlternatives)break;
    }if(next.length>=maxAlternatives)break;}
    combinations.splice(0,combinations.length,...next);
  }
  const alternatives=combinations.map((p,index)=>({...p,id:`plan-${index+1}`,executionClaim:false,executionAuthorized:false,planIdentity:sha256({demand,catalogId:catalog.catalogId,goals:p.goals,nodes:p.nodes})}));
  let status='ready';
  if(!alternatives.length){
    if(perGoal.some(x=>x.searchLimited))status='search-limit/unknown';
    else if(perGoal.some(x=>x.unsupported))status='unsupported-in-catalog';
    else if(perGoal.some(x=>x.candidates.some(c=>c.status==='conditional')))status='conditional';
    else status='blocked';
  }else if(alternatives.every(x=>x.status==='conditional'))status='conditional';
  if(budget.used>=budget.max&&!alternatives.length)status='search-limit/unknown';
  return {schema:'whw.capability.plan',version:'1.0',status,demand:clone(demand),context:clone(demand.context),goals:perGoal,alternatives,unresolvedConditions:[...new Set(alternatives.flatMap(x=>x.unresolvedConditions))],excludedMethods:allExcluded,limits:{maxDepth,maxAlternatives,maxNodes:budget.max,nodesVisited:budget.used},factClasses:{externalFacts:Object.keys(factSet.external),inferredFacts:Object.keys(factSet.inferred)},executionClaim:false,executionAuthorized:false,provenance:'synthetic-plan-only'};
}

export function evaluatePredicate(predicate,env){const v=evaluate(predicate,env);return v===null?'unknown':v;}
