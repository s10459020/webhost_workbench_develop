// Pure reference implementation: no authorization, I/O or real-runtime observations.
const fields = ['instance','context','build','operation','operationVersion','source','scope','condition','provenance'];
const allowed = {support:['supported','unsupported','unknown'],implementation:['present','absent','unknown'],outcome:['pass','definitive_fail','inconclusive','none']};
function token(key) {
  if (!key || Object.keys(key).length !== fields.length || fields.some(f => typeof key[f] !== 'string' || !key[f].length || key[f].length > 256) || !['real','simulated'].includes(key.provenance)) throw new TypeError('Invalid evidence identity');
  return JSON.stringify(fields.map(f=>key[f]));
}
export function stateOf(evidence) {
  if (!evidence) return 'unknown';
  const {support,implementation,outcome}=evidence;
  if (Object.entries(allowed).some(([k,v])=>!v.includes(evidence[k]))) return 'unknown';
  if (outcome==='pass' && (support==='unsupported'||implementation!=='present')) return 'unknown';
  if (outcome==='definitive_fail' && implementation!=='present') return 'unknown';
  if (support==='unsupported') return 'unavailable';
  if (support==='supported' && implementation==='absent') return 'needs_adapter';
  if (implementation==='present' && outcome==='pass') return 'available';
  if (implementation==='present' && outcome==='definitive_fail') return 'unavailable';
  return 'unknown';
}
export class EvidenceLedger {
  #entries=new Map(); #active=null; #limit;
  constructor(limit=1024) {if(!Number.isSafeInteger(limit)||limit<1)throw new TypeError('Invalid ledger capacity');this.#limit=limit;}
  activate(instance,context,build,provenance) {
    const next=[instance,context,build,provenance];
    if(next.some(s=>typeof s!=='string'||!s.length||s.length>256)||!['real','simulated'].includes(provenance))throw new TypeError('Invalid context');
    if(!this.#active||next.some((s,i)=>s!==this.#active[i]))this.#entries.clear();
    this.#active=next;
  }
  #matches(k){return this.#active && [k.instance,k.context,k.build,k.provenance].every((s,i)=>s===this.#active[i]);}
  record(e) {
    const id=token(e.key);
    if(!this.#matches(e.key))return false;
    if(Object.entries(allowed).some(([k,v])=>!v.includes(e[k]))||typeof e.observedAt!=='string'||!e.observedAt||typeof e.reason!=='string'||!e.reason)throw new TypeError('Invalid evidence');
    this.#entries.delete(id);this.#entries.set(id,Object.freeze({...e,key:Object.freeze({...e.key})}));
    if(this.#entries.size>this.#limit)this.#entries.delete(this.#entries.keys().next().value);
    return true;
  }
  state(key){const id=token(key);return this.#matches(key)?stateOf(this.#entries.get(id)):'unknown';}
  invalidate(key){const id=token(key);if(this.#matches(key))this.#entries.delete(id);}
  get size(){return this.#entries.size;}
}
