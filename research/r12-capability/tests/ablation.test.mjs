import assert from 'node:assert/strict';
import {test} from 'node:test';
import {catalog,baseContext} from './cases.mjs';
import {collisionReport} from '../solver/ablation.mjs';

const readMethod=catalog.methods.find(x=>x.id==='resources.enumerate');
const inputs=resource=>({resource:{type:'resource',value:resource}});
const record=(label,method=readMethod,input=inputs('workspace:.').resource,demand=baseContext)=>({label,method,inputs:{resource:input},demand:{context:demand}});
test('ablation: method/version are part of invocation identity',()=>{const other={...readMethod,id:'resources.enumerate.alt',version:'2'};assert.equal(collisionReport([record('one'),record('two',other)],['method','version']).length,1);assert.equal(collisionReport([record('one'),record('two',other)]).length,0);});
test('ablation: resource scope prevents merging two directories',()=>{assert.equal(collisionReport([record('one',readMethod,inputs('workspace:one').resource),record('two',readMethod,inputs('workspace:two').resource)],['inputs']).length,1);assert.equal(collisionReport([record('one',readMethod,inputs('workspace:one').resource),record('two',readMethod,inputs('workspace:two').resource)]).length,0);});
test('ablation: instance and observation fields prevent stale cross-context reuse',()=>{const other={...baseContext,instance:'fixture-b'};assert.equal(collisionReport([record('a'),record('b',readMethod,inputs('workspace:.').resource,other)],['instance']).length,1);const newer={...baseContext,observationEpoch:'epoch-2',observationRevision:'rev-2'};assert.equal(collisionReport([record('before'),record('after',readMethod,inputs('workspace:.').resource,newer)],['observationEpoch','observationRevision']).length,1);});
