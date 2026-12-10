import {createHash} from 'node:crypto';

function normalize(value){
  if(Array.isArray(value))return value.map(normalize);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,normalize(value[k])]));
  if(Object.is(value,-0))return 0;
  return value;
}

export function canonical(value){return JSON.stringify(normalize(value));}
export function clone(value){return JSON.parse(JSON.stringify(value));}
export function sha256(value){return createHash('sha256').update(typeof value==='string'?value:canonical(value)).digest('hex');}
export function typed(type,value){return {type,value};}
export function isTyped(value){return Boolean(value&&typeof value==='object'&&typeof value.type==='string'&&Object.prototype.hasOwnProperty.call(value,'value'));}
export function unwrap(value){return isTyped(value)?value.value:value;}
export function deepEqual(a,b){return canonical(a)===canonical(b);}
