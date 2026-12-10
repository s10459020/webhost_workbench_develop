import {canonical} from './canonical.mjs';

export const PRIMITIVES=new Set(['string','boolean','integer','number','digest','resource','scope','receipt','epoch','revision','json']);
export const PREDICATES=new Set(['and','or','not','equals','notEquals','in','exists','known','lt','lte','gt','gte']);
export const EFFECTS=new Set(['read','verify','write','receipt']);
export const AVAILABILITY=new Set(['available','missing','unknown']);
export const PERMISSIONS=new Set(['granted','denied','unknown']);

const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const nonEmpty=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const push=(errors,code,path,message)=>errors.push({code,path,message});
const pathRoot=x=>typeof x==='string'?x.split('.')[0]:null;

function validatePredicate(p,path,errors){
  if(!object(p)){push(errors,'PREDICATE_TYPE',path,'predicate must be an object');return;}
  if(!PREDICATES.has(p.op)){push(errors,'UNSUPPORTED_PREDICATE',path,`unsupported predicate ${String(p.op)}`);return;}
  if(['and','or'].includes(p.op)){
    if(!Array.isArray(p.args)||p.args.length<1||p.args.length>16)push(errors,'PREDICATE_ARGS',path+'.args','and/or require 1..16 args');
    else p.args.forEach((x,i)=>validatePredicate(x,`${path}.args[${i}]`,errors));
  }else if(p.op==='not')validatePredicate(p.arg,path+'.arg',errors);
  else if(p.op==='exists'||p.op==='known')validateTerm(p.value,`${path}.value`,errors);
  else if(['in'].includes(p.op)){
    validateTerm(p.value,`${path}.value`,errors);
    if(!Array.isArray(p.set)||p.set.length>64)push(errors,'PREDICATE_SET',path+'.set','in requires a bounded set');
  }else{
    validateTerm(p.left,path+'.left',errors);validateTerm(p.right,path+'.right',errors);
  }
}

function validateTerm(t,path,errors){
  if(!object(t)){push(errors,'TERM_TYPE',path,'term must be an object');return;}
  const forms=['const','path'];
  if(!forms.some(k=>Object.prototype.hasOwnProperty.call(t,k)))push(errors,'TERM_FORM',path,'term must contain const or path');
  if(Object.prototype.hasOwnProperty.call(t,'const')&&Object.prototype.hasOwnProperty.call(t,'path'))push(errors,'TERM_FORM',path,'term cannot contain both const and path');
  if(Object.prototype.hasOwnProperty.call(t,'path')){
    if(typeof t.path!=='string'||!/^([a-z]+)(\.[A-Za-z0-9_-]+)*$/.test(t.path))push(errors,'TERM_PATH',path+'.path','invalid path');
  }
}

function validateBinding(binding,path,errors){
  if(!object(binding)){push(errors,'BINDING_TYPE',path,'binding must be a typed value or term');return;}
  if(Object.prototype.hasOwnProperty.call(binding,'type')){
    if(!nonEmpty(binding.type))push(errors,'TYPE_REF',path+'.type','invalid type reference');
    if(!Object.prototype.hasOwnProperty.call(binding,'value'))push(errors,'BINDING_VALUE',path,'typed binding needs value');
    return;
  }
  validateTerm(binding,path,errors);
}

function validateType(type,path,errors,types){
  if(!object(type)){push(errors,'TYPE_DEF',path,'type definition must be an object');return;}
  if(!nonEmpty(type.id)){push(errors,'TYPE_ID',path+'.id','type id required');return;}
  if(!object(type.fields))push(errors,'TYPE_FIELDS',path+'.fields','fields object required');
  else for(const [field,fieldType] of Object.entries(type.fields))if(typeof fieldType!=='string'||(!PRIMITIVES.has(fieldType)&&!types.has(fieldType)))push(errors,'UNKNOWN_TYPE',`${path}.fields.${field}`,`unknown field type ${String(fieldType)}`);
}

function validateMethod(method,path,errors,types,providers){
  if(!object(method)){push(errors,'METHOD_DEF',path,'method must be an object');return;}
  for(const key of ['id','version','provider'])if(!nonEmpty(method[key]))push(errors,'METHOD_FIELD',`${path}.${key}`,`${key} required`);
  if(!providers.has(method.provider))push(errors,'UNKNOWN_PROVIDER',`${path}.provider`,`unknown provider ${String(method.provider)}`);
  if(!EFFECTS.has(method.effect))push(errors,'INVALID_EFFECT',`${path}.effect`,`invalid effect ${String(method.effect)}`);
  if(typeof method.pure!=='boolean')push(errors,'METHOD_PURE',`${path}.pure`,'pure must be boolean');
  if(!object(method.composition)||!Number.isInteger(method.composition.maxDepth)||method.composition.maxDepth<0||method.composition.maxDepth>16||!Number.isInteger(method.composition.maxUses)||method.composition.maxUses<1||method.composition.maxUses>16)push(errors,'UNBOUNDED_COMPOSITION',`${path}.composition`,'composition requires bounded maxDepth 0..16 and maxUses 1..16');
  if(!object(method.inputs))push(errors,'METHOD_INPUTS',`${path}.inputs`,'inputs object required');
  else for(const [name,input] of Object.entries(method.inputs)){
    if(!object(input)||typeof input.type!=='string'||(!PRIMITIVES.has(input.type)&&!types.has(input.type)))push(errors,'INPUT_TYPE',`${path}.inputs.${name}`,'input has unknown type');
    if(input.binding!==undefined){
      if(!object(input.binding)||!['goal','context','literal'].includes(input.binding.from))push(errors,'INPUT_BINDING',`${path}.inputs.${name}.binding`,'binding source must be goal, context or literal');
      if(input.binding.from!=='literal'&&typeof input.binding.key!=='string')push(errors,'INPUT_BINDING_KEY',`${path}.inputs.${name}.binding.key`,'binding key required');
    }
  }
  const provides=method.provides;
  if(!object(provides)||!nonEmpty(provides.resultType)||!types.has(provides.resultType))push(errors,'PROVIDES_TYPE',`${path}.provides.resultType`,'provided result type is unknown');
  if(object(provides)){
    if(!object(provides.bindings))push(errors,'PROVIDES_BINDINGS',`${path}.provides.bindings`,'bindings object required');
    else for(const [k,v] of Object.entries(provides.bindings))validateTerm(v,`${path}.provides.bindings.${k}`,errors);
    if(provides.fields!==undefined&&!object(provides.fields))push(errors,'PROVIDES_FIELDS',`${path}.provides.fields`,'fields must be an object');
    if(Array.isArray(provides.guarantees))provides.guarantees.forEach((p,i)=>validatePredicate(p,`${path}.provides.guarantees[${i}]`,errors));
  }
  if(!Array.isArray(method.requires)||method.requires.length>16)push(errors,'REQUIRES',`${path}.requires`,'requires must be a bounded array');
  else method.requires.forEach((r,i)=>{
    if(!object(r)||!types.has(r.resultType))push(errors,'REQUIRES_TYPE',`${path}.requires[${i}].resultType`,'required result type is unknown');
    if(object(r.bindings))for(const [k,v] of Object.entries(r.bindings))validateTerm(v,`${path}.requires[${i}].bindings.${k}`,errors);
    else push(errors,'REQUIRES_BINDINGS',`${path}.requires[${i}].bindings`,'required bindings object missing');
    if(r.predicate!==undefined)validatePredicate(r.predicate,`${path}.requires[${i}].predicate`,errors);
  });
  for(const key of ['preconditions','invariants','postconditions'])if(method[key]!==undefined){if(!Array.isArray(method[key]))push(errors,'PREDICATE_LIST',`${path}.${key}`,'must be an array');else method[key].forEach((p,i)=>validatePredicate(p,`${path}.${key}[${i}]`,errors));}
  if(!Array.isArray(method.effects))push(errors,'EFFECTS',`${path}.effects`,'effects array required');
  else method.effects.forEach((e,i)=>{if(!object(e)||!['observe','write','verify','receipt'].includes(e.kind))push(errors,'INVALID_EFFECT',`${path}.effects[${i}]`,'effect kind must be observe/write/verify/receipt');});
  if(method.effect==='write'&&!method.inputs.receipt&&!method.inputs.instanceId)push(errors,'MUTATION_IDENTITY',path,'write methods require receipt or instanceId input');
  if(method.effect==='receipt'&&!method.inputs.receipt)push(errors,'RECEIPT_IDENTITY',path,'receipt methods require receipt input');
}

export function validateCatalog(catalog){
  const errors=[];
  if(!object(catalog)){push(errors,'CATALOG_TYPE','$','catalog must be an object');return {ok:false,errors};}
  if(catalog.schema!=='whw.capability.catalog')push(errors,'SCHEMA_ID','$.schema','wrong catalog schema');
  if(catalog.version!=='1.0')push(errors,'SCHEMA_VERSION','$.version','only version 1.0 is supported');
  if(!Array.isArray(catalog.types)||!Array.isArray(catalog.providers)||!Array.isArray(catalog.methods))push(errors,'CATALOG_SHAPE','$','types, providers and methods arrays are required');
  const types=new Set(),providers=new Set(),methods=new Set();
  for(const [i,t] of (catalog.types||[]).entries()){if(types.has(t?.id))push(errors,'DUPLICATE_ID',`$.types[${i}].id`,'duplicate type id');else types.add(t?.id);}
  for(const [i,p] of (catalog.providers||[]).entries()){
    if(providers.has(p?.id))push(errors,'DUPLICATE_ID',`$.providers[${i}].id`,'duplicate provider id');else providers.add(p?.id);
    if(!object(p)||!nonEmpty(p.id))push(errors,'PROVIDER_ID',`$.providers[${i}].id`,'provider id required');
    if(!AVAILABILITY.has(p?.availability))push(errors,'AVAILABILITY',`$.providers[${i}].availability`,'availability must be available, missing or unknown');
    if(!PERMISSIONS.has(p?.permission))push(errors,'PERMISSION',`$.providers[${i}].permission`,'permission must be granted, denied or unknown');
    if(!Array.isArray(p?.evidenceRefs))push(errors,'EVIDENCE_REFS',`$.providers[${i}].evidenceRefs`,'evidenceRefs array required');
  }
  for(const [i,t] of (catalog.types||[]).entries())validateType(t,`$.types[${i}]`,errors,types);
  for(const [i,m] of (catalog.methods||[]).entries()){if(methods.has(m?.id+'@'+m?.version))push(errors,'DUPLICATE_ID',`$.methods[${i}]`,'duplicate method id/version');else methods.add(m?.id+'@'+m?.version);validateMethod(m,`$.methods[${i}]`,errors,types,providers);}
  return {ok:errors.length===0,errors};
}

export function validateDemand(demand){
  const errors=[];
  if(!object(demand)){push(errors,'DEMAND_TYPE','$','demand must be an object');return {ok:false,errors};}
  if(demand.schema!=='whw.capability.demand')push(errors,'SCHEMA_ID','$.schema','wrong demand schema');
  if(demand.version!=='1.0')push(errors,'SCHEMA_VERSION','$.version','only version 1.0 is supported');
  const c=demand.context;
  if(!object(c))push(errors,'CONTEXT','$ .context','context required');
  else for(const key of ['instance','context','build','provenance','scope','observationEpoch','observationRevision'])if(typeof c[key]!=='string'||!c[key].length)push(errors,'CONTEXT_FIELD',`$.context.${key}`,`${key} required`);
  if(!Array.isArray(demand.goals)||demand.goals.length<1||demand.goals.length>8)push(errors,'GOALS','$.goals','goals must contain 1..8 items');
  const ids=new Set();
  for(const [i,g] of (demand.goals||[]).entries()){
    if(!object(g)||!nonEmpty(g.resultType))push(errors,'GOAL_TYPE',`$.goals[${i}]`,'resultType required');
    if(g.id!==undefined){if(ids.has(g.id))push(errors,'DUPLICATE_ID',`$.goals[${i}].id`,'duplicate goal id');ids.add(g.id);}
    if(!object(g.bindings))push(errors,'GOAL_BINDINGS',`$.goals[${i}].bindings`,'bindings object required');
    else for(const [k,v] of Object.entries(g.bindings))validateBinding(v,`$.goals[${i}].bindings.${k}`,errors);
    if(g.predicate!==undefined)validatePredicate(g.predicate,`$.goals[${i}].predicate`,errors);
  }
  const l=demand.limits||{};
  for(const key of ['maxDepth','maxPlans','maxAlternatives'])if(l[key]!==undefined&&(!Number.isInteger(l[key])||l[key]<1||l[key]>64))push(errors,'LIMIT',`$.limits.${key}`,'limit must be an integer from 1 to 64');
  return {ok:errors.length===0,errors};
}

export function assertValidCatalog(catalog){const result=validateCatalog(catalog);if(!result.ok)throw new Error('CATALOG_INVALID:'+canonical(result.errors));return catalog;}
export function assertValidDemand(demand){const result=validateDemand(demand);if(!result.ok)throw new Error('DEMAND_INVALID:'+canonical(result.errors));return demand;}
