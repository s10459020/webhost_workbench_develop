import {canonical} from './canonical.mjs';

export function ablatedInvocationIdentity(method,inputs,demand,omitted=[]){
  const context={instance:demand.context.instance,context:demand.context.context,build:demand.context.build,provenance:demand.context.provenance,scope:demand.context.scope,observationEpoch:demand.context.observationEpoch,observationRevision:demand.context.observationRevision};
  for(const field of omitted)delete context[field];
  const payload={method:method.id,version:method.version,inputs,context};
  if(omitted.includes('method'))delete payload.method;
  if(omitted.includes('version'))delete payload.version;
  if(omitted.includes('inputs'))delete payload.inputs;
  return canonical(payload);
}

export function collisionReport(records,omitted=[]){
  const groups=new Map();
  for(const record of records){const key=ablatedInvocationIdentity(record.method,record.inputs,record.demand,omitted);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(record.label);}
  return [...groups.values()].filter(group=>group.length>1).map(labels=>({labels,omitted}));
}
