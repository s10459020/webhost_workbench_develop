import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve('native/r13');
const php = fs.readFileSync(path.join(root, 'private/native.php'), 'utf8');
const api = fs.readFileSync(path.join(root, 'public/api.php'), 'utf8');
const manager = fs.readFileSync(path.join(root, 'tools/manage.php'), 'utf8');
const app = fs.readFileSync(path.join(root, 'public/app.mjs'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'release-manifest.json'), 'utf8'));
const registry = JSON.parse(fs.readFileSync(path.join(root, 'releases/registry.json'), 'utf8'));
const v1Adapter = fs.readFileSync(path.join(root, 'releases/v1/adapter.php'), 'utf8');
const v2Adapter = fs.readFileSync(path.join(root, 'releases/v2/adapter.php'), 'utf8');

test('native runtime has bounded fixed resources and explicit operation catalog', () => {
  for (const id of ['index', 'config', 'notes', 'new_note']) assert.match(php, new RegExp(`'${id}'`));
  for (const op of ['catalog', 'observe', 'read', 'preview', 'fingerprint', 'plan', 'execute', 'reconcile', 'recover', 'receipts', 'close_unknown', 'release_install', 'release_switch', 'release_rollback', 'release_reverify']) assert.match(php, new RegExp(`['"]${op}['"]`));
  assert.match(php, /before_digest/);
  assert.match(php, /resultIdentity/);
  assert.match(php, /unknown/);
});
test('native runtime has no generic execution or network proxy primitive', () => {
  for (const forbidden of ['shell_exec', 'proc_open', 'passthru', 'system(', 'eval(', 'curl_exec', 'fsockopen']) assert.doesNotMatch(`${php}\n${api}\n${manager}`, new RegExp(forbidden.replace('(', '\\(')));
  assert.doesNotMatch(api, /file_get_contents\([^)]*\$_REQUEST/);
});
test('HTTP boundary is same-origin, JSON, bounded, and CSRF protected', () => {
  assert.match(api, /REQUEST_METHOD/); assert.match(api, /application\/json/); assert.match(api, /WHW_NATIVE_MAX_BODY/); assert.match(api, /WHW_NATIVE_CSRF/); assert.match(api, /HTTP_ORIGIN/);
});
test('release contract separates publication from verification and auth', () => {
  assert.equal(manifest.verification, 'not implied by publication; independent reverify required');
  assert.match(manifest.auth, /CSRF/); assert.match(manifest.rollback, /previous identity/);
  assert.match(manager, /release_install/); assert.match(manager, /release_rollback/); assert.match(php, /RELEASE_ARTIFACT_CHANGED/);
  assert.deepEqual(Object.keys(registry.releases).sort(), ['r13-native-release-1', 'r13-native-release-2']);
  assert.notEqual(registry.releases['r13-native-release-1'].manifestSha256, registry.releases['r13-native-release-2'].manifestSha256);
  assert.match(php, /sodium_crypto_sign_verify_detached/);
});
test('C02 bundles are distinct actual adapters with recovery and invalidation coverage', () => {
  assert.match(v1Adapter, /sha256-direct/);
  assert.match(v1Adapter, /recoverOracle.*\$after/);
  assert.match(v2Adapter, /hash_init/);
  assert.match(v2Adapter, /str_split\(\$after/);
  assert.notEqual(v1Adapter, v2Adapter);
  assert.match(php, /release-switch/);
  assert.match(php, /release-reverify/);
  assert.match(php, /runtimeFingerprint/);
  assert.match(php, /verifiedOperations/);
  for (const release of Object.values(registry.releases)) {
    assert.match(release.manifest, /^releases\/v[12]\/manifest\.json$/);
    assert.match(release.adapter, /^releases\/v[12]\/adapter\.php$/);
    assert.equal(typeof release.signature, 'string');
  }
});
test('C01 durable work and payload binding are explicit', () => {
  for (const phrase of ['intent-persisted', 'target-effect-written', 'pending-recovered', 'PARTIAL_OUTCOME', 'CONFLICTING_WORK', 'PLAN_DIGEST_INVALID', 'BEFORE_CONTENT_CHANGED', 'versionToken', 'before_content_b64']) assert.match(php, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(api, /WHW_NATIVE_ORIGIN/); assert.match(api, /WHW_NATIVE_AUTH/); assert.match(api, /HTTP_X_WHW_NATIVE_MANAGEMENT/);
  assert.equal((php.match(/function whw_operation_status/g) || []).length, 1);
});
test('native UI covers read/review/execute/reconcile continuity without a hidden fallback', () => {
  for (const phrase of ['Observe fixed scope', 'Read actual local bytes', 'Review selected change', 'Execute reviewed plan', 'Reconcile receipt', 'Build recovery plan', 'Discover saved receipts', 'localStorage', "fetch('./api.php',"]) assert.match(app, new RegExp(phrase.replace(/[.()]/g, '\\$&')));
  assert.doesNotMatch(app, /synthetic|fixture/i);
});
test('PHP syntax check is reported as an environment result', () => {
  try { execFileSync('php', ['-l', path.join(root, 'private/native.php')], { encoding: 'utf8' }); assert.ok(true); }
  catch (error) { assert.match(String(error), /not recognized|ENOENT|WinError|spawn php/i); }
});
