import {Client} from './client.mjs';
import {Workspace} from './workspace.mjs';
const $=id=>document.getElementById(id);
const show=(id,v)=>$(id).textContent=typeof v==='string'?v:JSON.stringify(v,null,2);
let session=null,busy=false;
function controls(){const ready=!!session?.identity;for(const id of ['list','read','root','parent','path','test-list','test-read','filter','query'])$(id).disabled=busy||!ready;$('connect').disabled=busy;for(const b of $('entries').querySelectorAll('button'))b.disabled=busy||!ready||b.dataset.kind==='other';}
function render(){
 const ready=!!session?.identity;if(!ready)show('mode','Deployment mode not yet verified. Reconnect required.');show('catalog',ready?session.catalog():'Reconnect required');show('info',ready?session.info:'');
 const e=session?.lastEvidence;show('evidence',ready&&e?{...e,state:session.ledger.state(e.key),retainedScopes:session.ledger.size}:'');
 show('preview',ready&&session.preview?session.preview.text:'');show('preview-scope',ready&&session.preview?`${session.preview.resource.relativeId} — ${session.preview.revision}`:'No current preview');
 const search=ready?session.search($('query').value):null;
 show('matches',search?.status==='searched'?`${search.matches.length}${search.truncated?'+':''} matching lines in the already-read content\n`+search.matches.map(x=>`${x.line}: ${x.text}${x.excerptTruncated?'…':''}`).join('\n'):'');
 const l=ready?session.filter($('filter').value):null;show('listing',l?`${l.scope}: ${l.complete?'Complete bounded listing':'Partial listing — no absence conclusion'} (${l.entries.length} of ${l.listedCount} returned entries)`:'No directory listing');$('entries').replaceChildren();
 for(const item of l?.entries??[]){const b=document.createElement('button');b.textContent=item.kind+': '+item.resource.relativeId;b.dataset.kind=item.kind;b.onclick=()=>work(async()=>{session.select(item.resource.relativeId);$('path').value=session.selected;await execute(item.kind==='directory'?'resources.enumerate':'resources.readText');});$('entries').append(b);}
 controls();
}
async function work(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){show('status',e.message);}finally{busy=false;render();}}
async function connect(){session=null;show('mode','Deployment mode not yet verified.');$('path').value='.';$('query').value='';$('filter').value='';render();const [s,c,d]=await Promise.all(['schemas.json','operations.json','deployment.json'].map(async p=>{const r=await fetch('./'+p,{cache:'no-store'});if(!r.ok)throw Error('PACKAGE_MISSING');return r.json();}));if(!d||!['real','simulated'].includes(d.provenance)||typeof d.endpoint!=='string'||!/^\.\/[A-Za-z0-9_.-]+$/.test(d.endpoint)||d.endpoint==='./..'||d.endpoint==='./.')throw Error('INVALID_DEPLOYMENT');
 const next=new Workspace(new Client(new URL(d.endpoint,location.href),s.$defs,c,{expectedProvenance:d.provenance}));const b=await next.connect();session=next;show('mode',b.provenance==='simulated'?'SIMULATED MODE — synthetic data only; not real environment evidence.':'REAL — isolated read-only development; not a public deployment.');show('status','Connected — '+b.instance);}
async function execute(op){await session.run(op);show('status','Completed '+op);}
async function verify(op){const e=await session.verify(op);show('status',op+': '+e.state);}
$('connect').onclick=()=>work(connect);$('list').onclick=()=>work(()=>execute('resources.enumerate'));$('read').onclick=()=>work(()=>execute('resources.readText'));$('test-list').onclick=()=>work(()=>verify('resources.enumerate'));$('test-read').onclick=()=>work(()=>verify('resources.readText'));
$('root').onclick=()=>work(async()=>{session.select('.');$('path').value=session.selected;await execute('resources.enumerate');});$('parent').onclick=()=>work(async()=>{session.parent();$('path').value=session.selected;await execute('resources.enumerate');});
$('path').oninput=()=>{session.select($('path').value);render();};$('filter').oninput=render;$('query').oninput=render;
work(connect);
