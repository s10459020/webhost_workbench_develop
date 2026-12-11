import * as m from '../../preview/r13/model.mjs';
const f=m.makeFixtures(),a=f.environments[0],remote=m.listEntries(a),p=m.buildPlan(m.makeSyntheticSelection(a),remote,['local-only.txt']),x=m.executePlan(a,p,{loseResponse:true});
const results=[];function check(n,fn){try{const actual=fn();results.push({name:n,pass:!!actual,actual})}catch(e){results.push({name:n,pass:false,error:String(e)})}}
check('partial local absence unknown',()=>m.compareSnapshots({complete:false,entries:[]},remote).every(x=>x.state==='unknown'));
check('recovery of created file',()=>!m.executePlan(x.environment,m.buildRecoveryPlan(x.environment,x.receipt)).environment.files['local-only.txt']);
check('export/import roundtrip',()=>m.validateImport(m.makeWorkExport({identity:p.identity,plan:p}),p.identity).ok);
check('reject inconsistent import generation',()=>{const z=m.makeWorkExport({identity:p.identity,plan:p});z.generation+=1;return !m.validateImport(z,p.identity).ok});
check('reject inconsistent plan internal id',()=>{const z=m.makeWorkExport({identity:p.identity,plan:p});z.plan.workId='wrong';return !m.validateImport(z,p.identity).ok});
check('reject historical recovery after later change',()=>{const p2=m.buildPlan(m.makeSyntheticSelection(x.environment),m.listEntries(x.environment),['config.json']);const y=m.executePlan(x.environment,p2);try{m.buildRecoveryPlan(y.environment,x.receipt);return false}catch{return true}});
check('release does not imply verification',()=>{const y=m.publishCapability(f.growth);return y.verification.state!=='passed'&&y.consumer.known===false});
check('invalidated consumer blocked',()=>m.invalidateCapability(m.publishCapability(f.growth)).consumer.known===false);
console.log(JSON.stringify(results,null,2));process.exitCode=results.every(x=>x.pass)?0:1;
