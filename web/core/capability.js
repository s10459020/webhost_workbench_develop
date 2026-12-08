export function derive(e, context, build){
  if(!e||e.contextId!==context||e.build!==build)return 'unknown';
  if(e.outcome==='pass'&&(e.support==='unsupported'||e.adapter!=='present'))return 'unknown';
  if(e.support==='unsupported')return 'unavailable';
  if(e.support==='supported'&&e.adapter==='absent')return 'needs_adapter';
  if(e.adapter!=='present')return 'unknown';
  if(e.outcome==='pass')return 'available';
  if(e.outcome==='definitive_fail')return 'unavailable';
  return 'unknown';
}
export class CapabilityState {
  constructor(){this.context=null;this.build=null;this.evidence=new Map();}
  connect(context,build){if(context!==this.context||build!==this.build)this.evidence.clear();this.context=context;this.build=build;}
  accept(e){if(e.contextId!==this.context||e.build!==this.build)return false;this.evidence.set(e.operation,e);return true;}
  state(op,path){const e=this.evidence.get(op);if(path!==undefined&&e?.scopePath!==path)return 'unknown';return derive(e,this.context,this.build);}
  invalidate(op){if(op)this.evidence.delete(op);else this.evidence.clear();}
  failure(op,code){if(code==='CONTEXT_CHANGED'||code==='CONTRACT_MISMATCH')this.invalidate();else if(['TRANSPORT_FAILURE','TEMPORARY_FAILURE','INTERNAL_ERROR','INVALID_RESPONSE','UNEXPECTED_CONTENT','ENTRY_MISSING'].includes(code))this.invalidate(op);}
}
