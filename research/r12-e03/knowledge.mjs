// E03 isolated research prototype; observation only, never authorizes writes.
export class Knowledge {
 constructor(fetch,policy){this.fetch=fetch;this.policy=policy;this.generation=0;this.cache=new Map;this.pending=new Map;this.identity=null;this.uncertain=new Set;this.versions=new Map}
 activate(identity){const key=JSON.stringify(["endpoint","instance","context","build","provenance"].map(k=>identity[k]));if(key!==this.identity){this.identity=key;this.generation++;this.cache.clear();this.pending.clear();this.uncertain.clear();this.versions.clear()}}
 invalidate(item){this.versions.set(item,(this.versions.get(item)||0)+1);for(const k of this.cache.keys())if(JSON.parse(k)[0]===item)this.cache.delete(k)}
 markUncertain(resource){this.uncertain.add(resource);this.invalidate("revision");this.invalidate("manifest")}
 reconcile(resource){this.uncertain.delete(resource);this.invalidate("revision");this.invalidate("manifest")}
 async get(item,{phase="",resource="",epoch="",force=false}={}){
 if(!this.identity)throw Error("NOT_CONNECTED");const mode=this.policy[item];if(!mode)throw Error("UNKNOWN_ITEM");
 if(this.uncertain.size&&(mode==="resource"||mode==="fresh"))throw Error("RECONCILIATION_REQUIRED");
 const key=JSON.stringify([item,mode==="fresh"?phase:"",mode==="resource"?resource:"",mode==="resource"?epoch:""]);
 if(mode==="fresh"&&!phase||mode==="resource"&&(!resource||!epoch))throw Error("SCOPE_REQUIRED");
 if(!force&&this.cache.has(key))return this.cache.get(key);
 const g=this.generation,v=this.versions.get(item)||0,pk=JSON.stringify([g,v,key]);
 if(!force&&this.pending.has(pk))return this.pending.get(pk);
 const p=Promise.resolve().then(()=>this.fetch(item,{phase,resource,epoch})).then(r=>{
 if(g!==this.generation||v!==(this.versions.get(item)||0))throw Error("STALE_OBSERVATION");
 if(!r||!["observed","configured","unknown"].includes(r.kind))throw Error("INVALID_OBSERVATION");
 if(r.kind!=="unknown")this.cache.set(key,Object.freeze({...r}));
 return r;
 });
 if(!force)this.pending.set(pk,p);
 try{return await p}finally{if(this.pending.get(pk)===p)this.pending.delete(pk)}
 }
}
