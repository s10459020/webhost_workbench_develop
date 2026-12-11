import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const defaultOut = path.join(root, 'dist');
const out = path.resolve(process.argv[2] || defaultOut);
const tempRoot = path.resolve(os.tmpdir());
const safe = out === defaultOut || out.startsWith(`${defaultOut}${path.sep}`) || (out !== tempRoot && out.startsWith(`${tempRoot}${path.sep}`));
if (!safe) throw new Error(`UNSAFE_BUILD_OUTPUT:${out}`);
if (fs.existsSync(out) && fs.lstatSync(out).isSymbolicLink()) throw new Error(`UNSAFE_BUILD_OUTPUT_SYMLINK:${out}`);
const assets = ['public/index.html', 'public/app.mjs', 'public/styles.css', 'public/api.php', 'private/native.php', 'tools/manage.php', 'release-manifest.json'];
fs.mkdirSync(out, { recursive: true });
for (const asset of assets) { const target = path.join(out, asset); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.copyFileSync(path.join(root, asset), target); }
fs.writeFileSync(path.join(out, '.nojekyll'), '');
const hashes = Object.fromEntries(assets.map(asset => [asset, createHash('sha256').update(fs.readFileSync(path.join(root, asset))).digest('hex')]));
const manifest = { schema: 'whw.r13.native-build', version: '1', appVersion: 'r13-native-1', basePath: './public/', assets: hashes, dataClass: 'true-local-only', externalNetwork: false, arbitraryExecution: false, generatedBy: 'native/r13/build.mjs' };
const buildIdentity = createHash('sha256').update(JSON.stringify(hashes)).digest('hex');
manifest.buildIdentity = buildIdentity;
fs.writeFileSync(path.join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ out, buildIdentity, assets }, null, 2));
