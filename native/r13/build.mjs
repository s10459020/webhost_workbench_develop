import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const defaultOut = path.join(root, 'dist');
const out = path.resolve(process.argv[2] || defaultOut);
const workspaceRoot = path.resolve(root, '..', '..');
const localWork = path.join(workspaceRoot, '.whw-work');
const safe = out === defaultOut || out.startsWith(`${defaultOut}${path.sep}`) || out === localWork || out.startsWith(`${localWork}${path.sep}`);
if (!safe) throw new Error(`UNSAFE_BUILD_OUTPUT:${out}`);
if (fs.existsSync(out) && fs.lstatSync(out).isSymbolicLink()) throw new Error(`UNSAFE_BUILD_OUTPUT_SYMLINK:${out}`);
const assets = ['public/index.html', 'public/app.mjs', 'public/styles.css', 'public/api.php', 'private/native.php', 'tools/manage.php', 'release-manifest.json', 'releases/registry.json', 'releases/v1/manifest.json', 'releases/v1/adapter.php', 'releases/v2/manifest.json', 'releases/v2/adapter.php'];
fs.mkdirSync(out, { recursive: true });
const sourceBytes = asset => Buffer.from(fs.readFileSync(path.join(root, asset)).toString().replace(/\r\n/g, '\n'));
const writeStable = (target, bytes) => { for (let attempt = 0; attempt < 6; attempt += 1) { try { fs.writeFileSync(target, bytes); return; } catch (error) { if (attempt === 5) throw error; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 80); } } };
for (const asset of assets) { const target = path.join(out, asset); fs.mkdirSync(path.dirname(target), { recursive: true }); writeStable(target, sourceBytes(asset)); }
writeStable(path.join(out, '.nojekyll'), '');
const hashes = Object.fromEntries(assets.map(asset => [asset, createHash('sha256').update(sourceBytes(asset)).digest('hex')]));
const manifest = { schema: 'whw.r13.native-build', version: '1', appVersion: 'r13-native-1', basePath: './public/', assets: hashes, dataClass: 'true-local-only', externalNetwork: false, arbitraryExecution: false, generatedBy: 'native/r13/build.mjs' };
const buildIdentity = createHash('sha256').update(JSON.stringify(hashes)).digest('hex');
manifest.buildIdentity = buildIdentity;
writeStable(path.join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ out, buildIdentity, assets }, null, 2));
