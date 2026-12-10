import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
import {validateCatalog} from '../solver/validate.mjs';

const read=name=>JSON.parse(fs.readFileSync(new URL(`../consumer/${name}`,import.meta.url),'utf8'));
test('consumer package is self-contained and catalog validates',()=>{const c=read('catalog.json');assert.equal(validateCatalog(c).ok,true);assert.equal(c.catalogId,'cap-r1-consumer');});
test('consumer challenges contain no source-derived answer key',()=>{const challenges=read('challenges.json');assert.equal(challenges.challenges.length,5);const text=JSON.stringify(challenges);for(const forbidden of ['expectedStatus','answer','solution','planIdentity'])assert.equal(text.includes(forbidden),false,forbidden);});
test('consumer schema preserves non-authorization contract',()=>{const schema=read('schema.json');assert.deepEqual(schema.plan.executionClaim,false);assert.deepEqual(schema.plan.executionAuthorized,false);assert.equal(schema.predicate.noEval,true);});
