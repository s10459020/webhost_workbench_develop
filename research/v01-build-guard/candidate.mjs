import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const defaultOut = path.join(root, 'dist');
const out = path.resolve(process.argv[2] || defaultOut);
const canonicalRoot = fs.realpathSync(root);
const rel = path.relative(root, out);
if (!rel || rel.startsWith('..'+path.sep) || rel === '..' || path.isAbsolute(rel) || !(rel === 'dist' || rel.startsWith('dist'+path.sep))) throw new Error('UNSAFE_OUTPUT');
const assets = ['public/index.html', 'public/app.mjs', 'public/styles.css', 'public/api.php', 'private/native.php', 'tools/manage.php', 'release-manifest.json'];
const allowed = new Set([...assets, '.nojekyll', 'manifest.json']);
const dirs = new Set(['public','private','tools']);
function checkPath(p) { if (!fs.existsSync(p)) { try { if(fs.lstatSync(p).isSymbolicLink()) throw new Error('SYMLINK'); } catch(e) { if(e.code!=='ENOENT') throw e; } return; } const st=fs.lstatSync(p); if(st.isSymbolicLink() || !st.isDirectory()) throw new Error('UNSAFE_DIRECTORY'); }
let cursor=canonicalRoot; for(const part of rel.split(path.sep)){cursor=path.join(cursor,part);checkPath(cursor);}
function scan(dir,prefix='') { if(!fs.existsSync(dir))return; for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const r=prefix+entry.name; if(entry.isSymbolicLink())throw new Error('OUTPUT_SYMLINK'); if(entry.isDirectory()){if(!dirs.has(r))throw new Error('UNEXPECTED_DIRECTORY');scan(path.join(dir,entry.name),r+'/');}else if(!entry.isFile()||!allowed.has(r)||fs.statSync(path.join(dir,entry.name)).nlink!==1)throw new Error('UNEXPECTED_FILE');}}
scan(out);
fs.mkdirSync(out, { recursive: true });
for (const asset of assets) { const target = path.join(out, asset); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.copyFileSync(path.join(root, asset), target); }
fs.writeFileSync(path.join(out, '.nojekyll'), '');
const hashes = Object.fromEntries(assets.map(asset => [asset, createHash('sha256').update(fs.readFileSync(path.join(root, asset))).digest('hex')]));
const manifest = { schema: 'whw.r13.native-build', version: '1', appVersion: 'r13-native-1', basePath: './public/', assets: hashes, dataClass: 'true-local-only', externalNetwork: false, arbitraryExecution: false, generatedBy: 'native/r13/build.mjs' };
const buildIdentity = createHash('sha256').update(JSON.stringify(hashes)).digest('hex');
manifest.buildIdentity = buildIdentity;
fs.writeFileSync(path.join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ out, buildIdentity, assets }, null, 2));
