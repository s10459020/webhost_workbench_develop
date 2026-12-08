import {Client} from '../core/client.js';
import {CapabilityState} from '../core/capability.js';
import {reader} from '../tools/reader.js';
import {searchTool,searchText} from '../tools/search.js';
const el=id=>document.getElementById(id);let client,connected=false,busy=false,loaded=null;const state=new CapabilityState();
const ops=[reader.features.list,reader.features.read],path=()=>el('path').value;
function clearText(){loaded=null;el('matches').textContent='';}
function clearOutput(){clearText();el('result').textContent='';el('entries').replaceChildren();}
function select(value){el('path').value=value;clearOutput();el('notice').textContent='Selected path; verify before using.';render();}
function render(){
  el('capabilities').textContent=ops.map(op=>{const e=state.evidence.get(op);return `${op}: ${state.state(op,path())} — ${e?.scopePath===path()?e.reason:'Not verified for this path'}`;}).join('\n');
  for(const [i,op] of ops.entries()){const name=i?'read':'list';el(name).disabled=!connected||busy||state.state(op,path())!=='available';el('verify-'+name).disabled=!connected||busy;}
  for(const id of ['connect','root','parent','path'])el(id).disabled=busy;
  for(const b of el('entries').querySelectorAll('button'))b.disabled=busy||b.dataset.inert==='true';
  el('search').disabled=busy||!connected||!loaded||loaded.path!==path()||loaded.context!==state.context||searchTool.requires.some(op=>state.state(op,path())!=='available');
}
function fail(op,e){state.failure(op,e.message);clearText();el('notice').textContent=e.message;if(['CONTEXT_CHANGED','CONTRACT_MISMATCH','ENTRY_MISSING','TRANSPORT_FAILURE','UNEXPECTED_CONTENT','INVALID_RESPONSE'].includes(e.message)){connected=false;state.invalidate();el('status').textContent=`${e.message} — reconnect to recover`;}}
async function evidence(op,p){const e=await client.call('capability.verify',{operation:op,path:p});if(!state.accept(e))throw Error('CONTEXT_CHANGED');return e;}
async function showList(p){const v=await client.call(ops[0],{path:p});clearOutput();el('result').textContent=JSON.stringify(v,null,2);for(const entry of v.entries){const b=document.createElement('button');b.type='button';b.textContent=`${entry.type==='directory'?'Directory':'File'}: ${entry.name}`;b.dataset.inert=String(entry.type==='other');b.disabled=entry.type==='other';if(entry.type!=='other')b.onclick=()=>select((p==='.'||p===''?'':p.replace(/\/$/,'')+'/')+entry.name);el('entries').append(b);}el('notice').textContent=v.truncated?'Directory listing limited to 200 entries.':'Directory listed.';}
async function connect(){if(busy)return;busy=true;connected=false;state.invalidate();clearOutput();el('path').value='.';render();el('summary').textContent='';el('notice').textContent='';el('status').textContent='Connecting';try{const d=await fetch('./deployment.json',{cache:'no-store'});if(!d.ok)throw Error('DEPLOYMENT_MISSING');const config=await d.json();client=new Client(config.endpoint);const b=await client.call('core.bootstrap');const s=await client.call('env.summary');state.connect(client.context,b.build);el('summary').textContent=JSON.stringify(s,null,2);el('status').textContent='Connected: '+b.backend;connected=true;
  // The configured root is the initial bounded resource, not a whole-host scan.
  await evidence(ops[0],'.');if(state.state(ops[0],'.')==='available')await showList('.');else el('notice').textContent='Root listing not verified; inspect capability evidence.';
}catch(e){fail(ops[0],e);el('status').textContent=e.message;}finally{busy=false;render();}}
async function verify(op){if(!connected||busy)return;busy=true;if(loaded)el('result').textContent='';clearText();render();try{const e=await evidence(op,path());el('notice').textContent=e.reason;}catch(e){fail(op,e);}finally{busy=false;render();}}
async function run(op){if(!connected||busy||state.state(op,path())!=='available')return;busy=true;render();try{if(op===ops[0])await showList(path());else{const p=path(),v=await client.call(op,{path:p});clearOutput();loaded={path:p,context:state.context,text:v.text};el('result').textContent=v.text;el('notice').textContent='Text loaded; literal display only.';}}catch(e){clearOutput();fail(op,e);}finally{busy=false;render();}}
el('path').addEventListener('input',()=>{clearOutput();el('notice').textContent='Path changed; verification applies to exact selected path.';render();});el('root').onclick=()=>select('.');el('parent').onclick=()=>select(path().split('/').filter(s=>s&&s!=='.').slice(0,-1).join('/')||'.');el('connect').onclick=connect;el('list').onclick=()=>run(ops[0]);el('read').onclick=()=>run(ops[1]);el('verify-list').onclick=()=>verify(ops[0]);el('verify-read').onclick=()=>verify(ops[1]);el('search').onclick=()=>{if(el('search').disabled)return;const r=searchText(loaded.text,el('query').value);el('matches').textContent=r.matches.map(m=>`${m.line}: ${m.text}`).join('\n')+(r.truncated?'\n[More matches not shown]':'')||'No matching lines.';};connect();
