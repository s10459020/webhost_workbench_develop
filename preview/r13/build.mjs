import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const out=path.resolve(process.argv[2]||path.join(root,'dist'));
const assets=['index.html','app.mjs','model.mjs','styles.css','fixtures.json'];
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const file of assets)fs.copyFileSync(path.join(root,file),path.join(out,file));
fs.writeFileSync(path.join(out,'.nojekyll'),'');
const hashes=Object.fromEntries(assets.map(file=>[file,hash(path.join(root,file))]));
const buildIdentity=createHash('sha256').update(JSON.stringify(hashes)).digest('hex');
const manifest={schema:'whw.r13.preview-build',version:'1',appVersion:'r13-preview-01',buildIdentity,basePath:'./',assets:hashes,dataClass:'synthetic-only-or-user-device-only',externalNetwork:false,generatedBy:'preview/r13/build.mjs'};
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({out,buildIdentity,assets:Object.keys(hashes)},null,2));
