import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const carrier = 'handoffs/R13-NATIVE-B01/research-r6/carrier.sha256';
const files = ['native.php', 'api.php', 'test_http.py', 'sign.php', 'adapter-v1.php', 'adapter-v2.php'];
const lines = execFileSync('git', ['show', `HEAD:${carrier}`], { encoding: 'utf8' }).trim().split(/\r?\n/);
const expected = new Map(lines.map(line => {
  const [digest, name] = line.trim().split(/\s+/);
  return [name, digest];
}));
const results = files.map(name => {
  const path = `handoffs/R13-NATIVE-B01/research-r6/${name}`;
  const bytes = execFileSync('git', ['cat-file', 'blob', `HEAD:${path}`]);
  const actual = createHash('sha256').update(bytes).digest('hex');
  return { name, expected: expected.get(name), actual, bytes: bytes.length, pass: actual === expected.get(name) };
});
const output = { schema: 'whw.r13.native-b01.r6-carrier-check', source: 'git-object-bytes', results, pass: results.every(x => x.pass) };
console.log(JSON.stringify(output, null, 2));
if (!output.pass) process.exitCode = 1;
