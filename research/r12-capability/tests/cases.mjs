import fs from 'node:fs';
import {solve} from '../solver/solver.mjs';
import {validateCatalog,validateDemand} from '../solver/validate.mjs';
import {createWorkState,appendEvent} from '../solver/work-state.mjs';
import {clone} from '../solver/canonical.mjs';

export const catalog=JSON.parse(fs.readFileSync(new URL('../spec/catalog.json',import.meta.url),'utf8'));
export const baseContext={instance:'fixture-a',context:'ctx-7',build:'build-1',provenance:'simulated',scope:'.',observationEpoch:'epoch-1',observationRevision:'rev-1'};
export function demand(goals,context=baseContext){return {schema:'whw.capability.demand',version:'1.0',context,goals};}
export const manifestGoal=(resource='workspace:.',predicate={op:'equals',left:{path:'result.complete'},right:{const:true}})=>({id:`manifest-${resource}`,resultType:'manifest',bindings:{resource:{type:'resource',value:resource}},predicate});
export const routeGoal=()=>({id:'route-root',resultType:'route',bindings:{scope:{type:'scope',value:'.'}},predicate:{op:'equals',left:{path:'result.reachable'},right:{const:true}}});
export const receiptGoal=(receipt='0123456789abcdef0123456789abcdef')=>({id:'receipt-status',resultType:'receiptStatus',bindings:{resource:{type:'resource',value:'workspace:notes.txt'},receipt:{type:'receipt',value:receipt}}});
const cases=[
  {id:'ready-manifest',category:'solver',expected:'ready',run:()=>solve({catalog,demand:demand([manifestGoal()]),facts:{manifestAvailable:true,manifestRevision:'a'}})},
  {id:'conditional-fingerprint-provider',category:'solver',expected:'conditional',run:()=>solve({catalog,demand:demand([{id:'digest',resultType:'textDigest',bindings:{resource:{type:'resource',value:'workspace:notes.txt'}},predicate:{op:'exists',value:{path:'result.revision'}}}]),facts:{fingerprintRegistered:true,textRevision:'b'}})},
  {id:'blocked-permission',category:'solver',expected:'blocked',run:()=>{const c=clone(catalog);c.providers.find(x=>x.id==='manifest-api').permission='denied';return solve({catalog:c,demand:demand([manifestGoal()]),facts:{manifestAvailable:true}});}},
  {id:'unsupported-result',category:'solver',expected:'unsupported-in-catalog',run:()=>solve({catalog,demand:demand([{id:'proof',resultType:'deploymentProof',bindings:{resource:{type:'resource',value:'workspace:.'}}}]),facts:{}})},
  {id:'bounded-cycle-without-base',category:'solver',expected:'blocked',run:()=>solve({catalog,demand:demand([routeGoal()]),facts:{routeBaseAvailable:false}})},
  {id:'productive-cycle-alternative',category:'solver',expected:'ready',run:()=>solve({catalog,demand:demand([routeGoal()]),facts:{routeBaseAvailable:true}})},
  {id:'multiple-goals-shared-identity',category:'solver',expected:'ready',run:()=>solve({catalog,demand:demand([manifestGoal(),routeGoal()]),facts:{manifestAvailable:true,routeBaseAvailable:true}})},
  {id:'unknown-postcondition',category:'solver',expected:'conditional',run:()=>solve({catalog,demand:demand([{id:'digest',resultType:'textDigest',bindings:{resource:{type:'resource',value:'workspace:notes.txt'}},predicate:{op:'exists',value:{path:'result.revision'}}}]),facts:{fingerprintRegistered:true}})},
  {id:'missing-receipt-input',category:'solver',expected:'blocked',run:()=>solve({catalog,demand:demand([{id:'status',resultType:'receiptStatus',bindings:{resource:{type:'resource',value:'workspace:notes.txt'}}}]),facts:{receiptKnown:true}})},
  {id:'search-limit',category:'solver',expected:'search-limit/unknown',run:()=>solve({catalog,demand:demand([routeGoal()]),facts:{routeBaseAvailable:false},limits:{maxDepth:1,maxNodes:1}})},
  {id:'partial-result-not-complete',category:'solver',expected:'blocked',run:()=>{const c=clone(catalog);const m=c.methods.find(x=>x.id==='resources.enumerate');m.provides.fields.complete={const:false};m.provides.guarantees=[];return solve({catalog:c,demand:demand([manifestGoal()]),facts:{manifestAvailable:true}});}},
  {id:'conflicting-target',category:'solver',expected:'blocked',run:()=>solve({catalog,demand:demand([manifestGoal('workspace:.',{op:'equals',left:{path:'result.complete'},right:{const:false}})]),facts:{manifestAvailable:true}})},
  {id:'stale-observation-plan',category:'solver',expected:'ready',run:()=>{const a=solve({catalog,demand:demand([manifestGoal()]),facts:{manifestAvailable:true}});const b=solve({catalog,demand:demand([manifestGoal()],{...baseContext,observationRevision:'rev-2'}),facts:{manifestAvailable:true}});return {status:a.status,stale:a.alternatives[0].planIdentity!==b.alternatives[0].planIdentity};}},
  {id:'no-authorization',category:'solver',expected:'ready',run:()=>solve({catalog,demand:demand([manifestGoal()]),facts:{manifestAvailable:true}})},
  {id:'unknown-mutation-outcome',category:'work-state',expected:'reconcile',run:()=>{const plan=solve({catalog,demand:demand([receiptGoal()]),facts:{receiptKnown:true}});const state=createWorkState(plan);const next=appendEvent(state,{type:'unknown_outcome',eventId:'e-unknown',stepId:state.steps[0].stepId,evidenceRefs:['evidence:transport-timeout']});return {status:next.nextAction,state:next.state};}},
  {id:'postcondition-failure-after-execution',category:'work-state',expected:'failed',run:()=>{const plan=solve({catalog,demand:demand([manifestGoal()]),facts:{manifestAvailable:true}});const state=createWorkState(plan);const started=appendEvent(state,{type:'start',eventId:'e-start',stepId:state.steps.at(-1).stepId});const failed=appendEvent(started,{type:'verify',eventId:'e-verify',stepId:started.steps.at(-1).stepId,evidenceRef:'evidence:actual',observedResult:{complete:false},goalSatisfied:false,context:baseContext,resource:'workspace:.'});return {status:failed.state};}}
];

export function runCases(){return cases.map(testCase=>{try{const value=testCase.run();const actual=testCase.category==='work-state'?value.status:value.status;return {id:testCase.id,category:testCase.category,expected:testCase.expected,actual,pass:actual===testCase.expected,detail:value};}catch(error){return {id:testCase.id,category:testCase.category,expected:testCase.expected,actual:'ERROR',pass:false,error:error.message};}});}

export function validationCases(){
  const duplicate=clone(catalog);duplicate.providers.push(clone(duplicate.providers[0]));
  const unknownProvider=clone(catalog);unknownProvider.methods[0].provider='no-such-provider';
  const unsupportedPredicate=clone(catalog);unsupportedPredicate.methods[0].preconditions=[{op:'eval',value:{const:true}}];
  const unbounded=clone(catalog);delete unbounded.methods[0].composition;
  const invalidEffect=clone(catalog);invalidEffect.methods[0].effect='delete';
  const invalidDemand=demand([manifestGoal()]);invalidDemand.goals[0].bindings.resource={type:'resource'};
  return [
    ['duplicate-id',validateCatalog(duplicate),'DUPLICATE_ID'],
    ['unknown-provider',validateCatalog(unknownProvider),'UNKNOWN_PROVIDER'],
    ['unsupported-predicate',validateCatalog(unsupportedPredicate),'UNSUPPORTED_PREDICATE'],
    ['unbounded-composition',validateCatalog(unbounded),'UNBOUNDED_COMPOSITION'],
    ['invalid-effect',validateCatalog(invalidEffect),'INVALID_EFFECT'],
    ['invalid-demand-binding',validateDemand(invalidDemand),'BINDING_VALUE']
  ];
}
