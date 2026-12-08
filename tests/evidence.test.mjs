import test from 'node:test';
import assert from 'node:assert/strict';
import {EvidenceLedger,stateOf} from '../core/evidence.mjs';
const key=(scope='a',extra={})=>({instance:'local',context:'c1',build:'b1',operation:'resources.readText',operationVersion:'1',source:'workspace',scope,condition:'text',provenance:'real',...extra});
const ev=(k=key(),extra={})=>({key:k,support:'supported',implementation:'present',outcome:'pass',observedAt:'2026-12-09T00:00:00Z',reason:'synthetic fixture',...extra});
function ledger(limit){const l=new EvidenceLedger(limit);l.activate('local','c1','b1','real');return l;}
for(const [label,e,expected] of [
 ['absent',undefined,'unknown'],['pass',ev(),'available'],['unsupported',ev(key(),{support:'unsupported',outcome:'none'}),'unavailable'],['missing implementation',ev(key(),{implementation:'absent',outcome:'none'}),'needs_adapter'],['inconclusive',ev(key(),{outcome:'inconclusive'}),'unknown'],['contradiction',ev(key(),{support:'unsupported'}),'unknown'],['definitive fail',ev(key(),{outcome:'definitive_fail'}),'unavailable'],['failure without implementation',ev(key(),{implementation:'absent',outcome:'definitive_fail'}),'unknown']])test(label,()=>assert.equal(stateOf(e),expected));
test('two exact resources coexist',()=>{const l=ledger();l.record(ev());l.record(ev(key('b')));assert.equal(l.state(key()),'available');assert.equal(l.state(key('b')),'available');assert.equal(l.size,2);});
test('exact invalidation does not erase neighbor',()=>{const l=ledger();l.record(ev());l.record(ev(key('b')));l.invalidate(key('b'));assert.equal(l.state(key()),'available');assert.equal(l.state(key('b')),'unknown');});
test('different source, condition and operation version do not generalize',()=>{const l=ledger();l.record(ev());for(const extra of [{source:'other'},{condition:'binary'},{operationVersion:'2'}])assert.equal(l.state(key('a',extra)),'unknown');});
test('simulated evidence cannot enter real context',()=>{const l=ledger();assert.equal(l.record(ev(key('a',{provenance:'simulated'}))),false);assert.equal(l.state(key()),'unknown');});
test('context changes clear old evidence',()=>{const l=ledger();l.record(ev());l.activate('local','c2','b1','real');assert.equal(l.size,0);assert.equal(l.state(key()),'unknown');assert.equal(l.record(ev()),false);});
test('build and instance change clear evidence',()=>{const l=ledger();l.record(ev());l.activate('local','c1','b2','real');assert.equal(l.size,0);l.activate('local','c1','b1','real');l.record(ev());l.activate('other','c1','b1','real');assert.equal(l.size,0);});
test('same activation preserves evidence',()=>{const l=ledger();l.record(ev());l.activate('local','c1','b1','real');assert.equal(l.state(key()),'available');});
test('bounded storage evicts oldest, not false success',()=>{const l=ledger(1);l.record(ev());l.record(ev(key('b')));assert.equal(l.size,1);assert.equal(l.state(key()),'unknown');assert.equal(l.state(key('b')),'available');});
test('structured key avoids concatenation ambiguity',()=>{const l=ledger();const a=key('x|y',{condition:'z'}),b=key('x',{condition:'y|z'});l.record(ev(a));assert.equal(l.state(b),'unknown');});
test('invalid evidence rejected',()=>{const l=ledger();assert.throws(()=>l.record(ev(key(),{outcome:'madeup'})));assert.throws(()=>l.state({}));});
