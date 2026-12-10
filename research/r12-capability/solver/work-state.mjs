import {canonical,clone,sha256} from './canonical.mjs';

const STATES=new Set(['planned','running','unknown_outcome','verifying','reconciling','resumable','stopped','completed','failed']);
const EVENT_TYPES=new Set(['start','actual','unknown_outcome','verify','reconcile','resume','stop']);

export function createWorkState(plan,{workId='work-synthetic',now='synthetic-time'}={}){
  if(!plan||plan.schema!=='whw.capability.plan')throw Error('PLAN_REQUIRED');
  return {schema:'whw.capability.work-state',version:'1.0',workId,planIdentity:plan.alternatives?.[0]?.planIdentity||sha256(plan),context:clone(plan.context),state:'planned',createdAt:now,updatedAt:now,steps:(plan.alternatives?.[0]?.nodes||[]).map((node,index)=>({stepId:`step-${index+1}`,nodeId:node.method+'#'+node.invocationKey,state:'planned',scope:plan.context.scope,evidenceRefs:[]})),events:[],nextAction:'start',authorization:false};
}

export function appendEvent(state,event,{now='synthetic-time'}={}){
  if(!state||state.schema!=='whw.capability.work-state')throw Error('WORK_STATE_REQUIRED');
  if(!event||!EVENT_TYPES.has(event.type)||typeof event.eventId!=='string'||typeof event.stepId!=='string')throw Error('EVENT_INVALID');
  if(state.events.some(x=>x.eventId===event.eventId))throw Error('EVENT_DUPLICATE');
  const out=clone(state);const step=out.steps.find(x=>x.stepId===event.stepId);if(!step)throw Error('STEP_UNKNOWN');
  const e={...clone(event),recordedAt:now};out.events.push(e);out.updatedAt=now;
  if(event.type==='unknown_outcome'){step.state='unknown_outcome';step.evidenceRefs=[...(step.evidenceRefs||[]),...(event.evidenceRefs||[])];out.state='unknown_outcome';out.nextAction='reconcile';}
  else if(event.type==='reconcile'){
    if(!event.receipt||!event.context||!event.resource||!event.currentRevision)throw Error('RECONCILIATION_SCOPE_REQUIRED');
    if(canonical(event.context)!==canonical(out.context))throw Error('CONTEXT_MISMATCH_REBIND_REQUIRED');
    if(event.result==='matching-receipt'){step.state='resumable';out.state='resumable';out.nextAction='resume';}
    else if(event.result==='already-applied'){step.state='completed';out.state=out.steps.every(x=>x.state==='completed')?'completed':'running';out.nextAction=out.state==='completed'?'none':'resume';}
    else {step.state='failed';out.state='failed';out.nextAction='stop';}
  }else if(event.type==='verify'){
    if(!event.evidenceRef||!event.observedResult||!event.context||!event.resource)throw Error('ACTUAL_SCOPED_EVIDENCE_REQUIRED');
    step.evidenceRefs=[...(step.evidenceRefs||[]),event.evidenceRef];
    if(event.goalSatisfied===true){step.state='completed';out.state=out.steps.every(x=>x.state==='completed')?'completed':'running';out.nextAction=out.state==='completed'?'none':'resume';}
    else if(event.goalSatisfied===false){step.state='failed';out.state='failed';out.nextAction='stop';}
    else {step.state='verifying';out.state='verifying';out.nextAction='verify';}
  }else if(event.type==='start'||event.type==='resume'){if(step.state==='unknown_outcome')throw Error('RECONCILE_REQUIRED');step.state='running';out.state='running';out.nextAction='actual';}
  else if(event.type==='stop'){step.state='stopped';out.state='stopped';out.nextAction='stop';}
  else if(event.type==='actual'){if(event.outcome==='unknown'){step.state='unknown_outcome';out.state='unknown_outcome';out.nextAction='reconcile';}else if(event.outcome==='pass'){step.state='verifying';out.state='verifying';out.nextAction='verify';}else {step.state='failed';out.state='failed';out.nextAction='stop';}}
  return out;
}

export function workStateDigest(state){return sha256(canonical(state));}
