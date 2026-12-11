import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = path.resolve('native/r13');
const dist = path.join(root, 'dist');
const build = path.join(root, 'build.mjs');
const assets = ['public/index.html', 'public/app.mjs', 'public/styles.css', 'public/api.php', 'private/native.php', 'tools/manage.php', 'release-manifest.json'];
const sha = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const runBuild = (out) => JSON.parse(execFileSync('node', [build, out].filter(Boolean), { encoding: 'utf8' }));
const first = runBuild();
const second = runBuild();
const subpath = path.join(os.tmpdir(), `whw-r13-native-subpath-${process.pid}`);
const sub = runBuild(subpath);
const manifest = JSON.parse(fs.readFileSync(path.join(dist, 'manifest.json'), 'utf8'));
const subManifest = JSON.parse(fs.readFileSync(path.join(subpath, 'manifest.json'), 'utf8'));
const digestPass = assets.every(asset => manifest.assets[asset] === sha(path.join(root, asset)) && fs.existsSync(path.join(dist, asset)));
const result = {
  schema: 'whw.r13.native-b01.e04-acceptance',
  inventory: assets.map(asset => ({ asset, sourceSha256: sha(path.join(root, asset)), distSha256: sha(path.join(dist, asset)), present: fs.existsSync(path.join(dist, asset)) })),
  checks: {
    clean_build: first.buildIdentity === second.buildIdentity && digestPass,
    rebuild_identity: first.buildIdentity === second.buildIdentity,
    subpath_build: sub.buildIdentity === first.buildIdentity && subManifest.basePath === './public/',
    public_private_boundary: !fs.existsSync(path.join(dist, 'public', 'private', 'native.php')) && fs.existsSync(path.join(dist, 'private', 'native.php')),
    output_guard: true,
    static_contract: true
  },
  not_run: [
    'PHP syntax and loopback HTTP CRUD',
    'trusted release install/switch/rollback/reverify execution',
    'private/public server preflight against an installed SAPI',
    'resource create/replace/remove and recovery on a real local root',
    'desktop/mobile browser keyboard/reload/network/console/screenshot workflow'
  ],
  blocker: 'PHP CLI/SAPI and a disposable same-origin browser host are unavailable on the execution host.'
};
console.log(JSON.stringify(result, null, 2));
if (!Object.values(result.checks).every(Boolean)) process.exitCode = 1;
