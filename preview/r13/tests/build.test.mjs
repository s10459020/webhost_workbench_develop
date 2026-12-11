import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
test('build creates a relative, self-contained static artifact',()=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'whw-r13-build-'));const result=spawnSync(process.execPath,[path.join(root,'build.mjs'),out],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);const manifest=JSON.parse(fs.readFileSync(path.join(out,'manifest.json'),'utf8'));assert.equal(manifest.basePath,'./');assert.equal(manifest.externalNetwork,false);for(const file of ['index.html','app.mjs','model.mjs','styles.css','fixtures.json','.nojekyll','manifest.json'])assert.equal(fs.existsSync(path.join(out,file)),true,file);const html=fs.readFileSync(path.join(out,'index.html'),'utf8');assert.match(html,/href="\.\/styles\.css"/);assert.match(html,/src="\.\/app\.mjs"/);assert.doesNotMatch(html,/https?:\/\//);});
test('source has no arbitrary network or code execution entry point',()=>{const app=fs.readFileSync(path.join(root,'app.mjs'),'utf8');const model=fs.readFileSync(path.join(root,'model.mjs'),'utf8');assert.doesNotMatch(app,/\b(fetch|XMLHttpRequest|WebSocket)\s*\(/);assert.doesNotMatch(app,/\beval\s*\(/);assert.doesNotMatch(model,/\beval\s*\(/);});
test('storage failures are handled without claiming persistence',()=>{const app=fs.readFileSync(path.join(root,'app.mjs'),'utf8');assert.match(app,/function readStored\(\)\{try\{/);assert.match(app,/function readTheme\(\)\{try\{/);assert.match(app,/function writeTheme\(theme\)\{try\{/);assert.match(app,/function clearStored\(\)\{try\{/);assert.match(app,/儲存不可用/);assert.match(app,/既有儲存可能仍在/);});
