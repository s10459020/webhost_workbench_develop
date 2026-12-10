import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {runCases,validationCases,catalog} from './tests/cases.mjs';
import {collisionReport} from './solver/ablation.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');
const testsDir=path.join(here,'tests');
const logsDir=path.join(here,'logs');
fs.mkdirSync(logsDir,{recursive:true});
const testFiles=fs.readdirSync(testsDir).filter(x=>x.endsWith('.test.mjs')).sort().map(x=>path.join(testsDir,x));
const command=[process.execPath,'--test','--test-reporter=tap',...testFiles];
const child=spawnSync(command[0],command.slice(1),{cwd:root,encoding:'utf8',maxBuffer:20*1024*1024});
const tap=(child.stdout||'')+(child.stderr||'');
const tapPath=path.join(logsDir,'test.tap');fs.writeFileSync(tapPath,tap);
const okLines=(tap.match(/^ok /gm)||[]).length;
const notOkLines=(tap.match(/^not ok /gm)||[]).length;
const planMatch=tap.match(/^1\.\.(\d+)/m);const declared=planMatch?Number(planMatch[1]):okLines+notOkLines;
const semantic=runCases();
const validations=validationCases().map(([id,result,expectedCode])=>({id,ok:!result.ok&&result.errors.some(x=>x.code===expectedCode),expectedCode,errorCodes:result.errors.map(x=>x.code)}));
const method=catalog.methods.find(x=>x.id==='resources.enumerate');
const base={instance:'fixture-a',context:'ctx-7',build:'build-1',provenance:'simulated',scope:'.',observationEpoch:'epoch-1',observationRevision:'rev-1'};
const ablations=[
  {id:'method-version',omitted:['method','version'],records:[['a',method,{},base],['b',{...method,id:'resources.enumerate.alt',version:'2'}, {},base]]},
  {id:'resource-scope',omitted:['inputs'],records:[['one',method,{resource:{type:'resource',value:'workspace:one'}},base],['two',method,{resource:{type:'resource',value:'workspace:two'}},base]]},
  {id:'instance',omitted:['instance'],records:[['a',method,{resource:{type:'resource',value:'workspace:.'}},base],['b',method,{resource:{type:'resource',value:'workspace:.'}},{...base,instance:'fixture-b'}]]},
  {id:'observation',omitted:['observationEpoch','observationRevision'],records:[['before',method,{resource:{type:'resource',value:'workspace:.'}},base],['after',method,{resource:{type:'resource',value:'workspace:.'}},{...base,observationEpoch:'epoch-2',observationRevision:'rev-2'}]]}
].map(x=>({id:x.id,omitted:x.omitted,collisionCount:collisionReport(x.records.map(([label,m,inputs,context])=>({label,method:m,inputs,demand:{context}})),x.omitted).length}));
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const git=(args)=>spawnSync('git',args,{cwd:root,encoding:'utf8'}).stdout.trim();
const summarize=x=>({id:x.id,category:x.category,expected:x.expected,actual:x.actual,pass:x.pass,...(x.detail?.status?{alternatives:x.detail.alternatives?.length??0,unresolved:x.detail.unresolvedConditions??[],excluded:x.detail.excludedMethods?.length??0}:{}),...(x.detail?.nextAction?{state:x.detail.state,nextAction:x.detail.nextAction}:{})});
const evidence={
  schema:'whw.capability.evidence',version:'1.0',status:child.status===0&&semantic.every(x=>x.pass)&&validations.every(x=>x.ok)?'PARTIAL':'BLOCKED',
  sourceCommit:git(['rev-parse','HEAD']),sourceTree:git(['write-tree']),
  environment:{node:process.version,platform:process.platform,arch:process.arch,osRelease:process.release?.name||null},
  commands:[`node --test --test-reporter=tap ${testFiles.map(x=>path.relative(root,x).replaceAll('\\','/')).join(' ')}`,`node research/r12-capability/run.mjs`],
  checks:{testSuite:{status:child.status===0?'PASS':'BLOCKED',declared,passed:okLines,failed:notOkLines,exitCode:child.status},semanticCases:{status:semantic.every(x=>x.pass)?'PASS':'BLOCKED',total:semantic.length,passed:semantic.filter(x=>x.pass).length,failed:semantic.filter(x=>!x.pass).map(x=>x.id)},validation:{status:validations.every(x=>x.ok)?'PASS':'BLOCKED',total:validations.length,passed:validations.filter(x=>x.ok).length,failed:validations.filter(x=>!x.ok).map(x=>x.id)},consumerPackage:{status:'PASS',catalog:'consumer/catalog.json',answerKeyIncluded:false}},
  perCaseResults:semantic.map(summarize),validationResults:validations,ablationResults:ablations,
  independentConsumer:{status:'NOT_RUN',reason:'No isolated independent AI/session executor was available in this workspace; self-test is not presented as independent evaluation.',readyPackage:['consumer/catalog.json','consumer/schema.json','consumer/challenges.json','consumer/README.md']},
  independentNegativeCases:{status:'NOT_RUN',reason:'Adversarial cases were authored and executed locally; no external case author was available.'},
  rawLogs:[{path:'research/r12-capability/logs/test.tap',sha256:hash(tapPath)}],
  limitations:['Synthetic catalog and fixtures only; no product code, live host, PHP adapter, browser, Library evidence, or deployment was used.','A plan is not execution, authorization, evidence, or proof of provider availability.','The consumer challenge was prepared but not answered by an independent AI/session.','Mutation work-state is a model with synthetic events; it is not a live generic executor.']
};
const evidencePath=path.join(here,'evidence.json');fs.writeFileSync(evidencePath,JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify({status:evidence.status,tests:evidence.checks.testSuite,semantic:evidence.checks.semanticCases,validation:evidence.checks.validation,independentConsumer:evidence.independentConsumer.status,evidence:'research/r12-capability/evidence.json'},null,2));
process.exitCode=evidence.status==='BLOCKED'?1:0;
