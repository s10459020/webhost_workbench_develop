export class Client {
  constructor(endpoint='./api.php'){this.endpoint=new URL(endpoint,document.baseURI);if(this.endpoint.origin!==location.origin)throw Error('Cross-origin endpoint rejected');this.context=null;}
  async call(operation,input={}){
    const requestId=crypto.randomUUID();let response;
    try{response=await fetch(this.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:'1.0',requestId,operation,input,...(operation==='core.bootstrap'?{}:{contextId:this.context})}),signal:AbortSignal.timeout(5000)});}catch{throw Error('TRANSPORT_FAILURE');}
    if(response.status===404 && !response.headers.get('content-type')?.includes('application/json'))throw Error('ENTRY_MISSING');
    if(!response.headers.get('content-type')?.includes('application/json'))throw Error('UNEXPECTED_CONTENT');
    let v;try{v=await response.json();}catch{throw Error('INVALID_RESPONSE');}
    if(v?.version!=='1.0')throw Error('CONTRACT_MISMATCH');
    if(v.requestId!==requestId||v.operation!==operation||typeof v.ok!=='boolean')throw Error('INVALID_RESPONSE');
    if(!response.ok||!v.ok)throw Error(v.error?.code||'INVALID_RESPONSE');
    if(typeof v.contextId!=='string'||!v.data||typeof v.data!=='object')throw Error('INVALID_RESPONSE');
    if(operation==='core.bootstrap'){if(typeof v.data.backend!=='string'||!Array.isArray(v.data.operations)||!v.data.environment)throw Error('INVALID_RESPONSE');}else if(v.contextId!==this.context)throw Error('CONTEXT_CHANGED');
    const data=v.data;
    const text=x=>typeof x==='string';
    const summary=x=>x&&['runtime','runtimeVersion','sapi','os','workspace','source'].every(k=>text(x[k]))&&x.limits&&typeof x.limits==='object'&&Array.isArray(x.unknown);
    const valid={
      'core.bootstrap':()=>text(data.build)&&summary(data.environment)&&data.operations.every(text)&&Array.isArray(data.verifiable)&&data.verifiable.every(text),
      'env.summary':()=>summary(data),
      'fs.list':()=>Array.isArray(data.entries)&&data.entries.every(e=>text(e.name)&&['directory','file','other'].includes(e.type))&&typeof data.truncated==='boolean',
      'fs.read_text':()=>text(data.text)&&data.encoding==='utf-8',
      'capability.verify':()=>data.operation===input.operation&&data.operationVersion==='1.0'&&text(data.backend)&&text(data.build)&&['supported','unsupported','unknown'].includes(data.support)&&['present','absent','unknown'].includes(data.adapter)&&['pass','definitive_fail','none','inconclusive'].includes(data.outcome)&&data.contextId===v.contextId&&text(data.condition)&&text(data.observedAt)&&text(data.reason)&&(Object.hasOwn(input,'path')?data.scopePath===input.path:!Object.hasOwn(data,'scopePath'))
    };
    if(!valid[operation]?.())throw Error('INVALID_RESPONSE');
    if(operation==='core.bootstrap')this.context=v.contextId;
    return data;
  }
}
