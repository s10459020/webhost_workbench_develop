// Development-only loopback server. No workspace access; static assets are an explicit allowlist.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createMock} from './engine.mjs';
const [mode='normal',portArg='8766']=process.argv.slice(2);const port=Number(portArg);if(!Number.isInteger(port)||port<0||port>65535)throw Error('Invalid port');const mock=createMock(mode);
const assets=new Map(['index.html','shell/main.js','shell/style.css','core/client.js','core/capability.js','tools/reader.js','tools/search.js'].map(p=>[p,readFileSync(new URL('../../web/'+p,import.meta.url))]));
assets.set('index.html',Buffer.from(assets.get('index.html').toString().replace('<body>','<body><div role="alert" style="padding:1rem;background:#ffe4a3;color:#351d00;font-weight:bold">SIMULATED MODE — synthetic data only; not real environment evidence.</div>')));
const server=createServer(async(req,res)=>{
 const send=(status,type,body)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body);};
 if(req.url==='/whw/api'&&req.method==='POST'){
  let chunks=[],size=0;try{for await(const c of req){size+=c.length;if(size>16384){send(413,'text/plain','Too large');return;}chunks.push(c);}const q=JSON.parse(Buffer.concat(chunks));const v=mock.handle(q);send(v.status,'application/json',JSON.stringify(v.body));}catch{send(400,'application/json',JSON.stringify(mock.handle(null).body));}return;
 }
 if(req.method!=='GET')return send(405,'text/plain','Method not allowed');
 if(req.url==='/whw/deployment.json')return send(200,'application/json',JSON.stringify({endpoint:'./api',contract:'1.0',mode:'simulated'}));
 const p=req.url==='/whw/'?'index.html':req.url?.startsWith('/whw/')?req.url.slice(5):'';
 if(!assets.has(p))return send(404,'text/plain','Not found');
 send(200,p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'text/html; charset=utf-8',assets.get(p));
});server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({mode:'simulated',port:server.address().port})));
