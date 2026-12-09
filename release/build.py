from pathlib import Path
import argparse, hashlib, json, shutil
p=argparse.ArgumentParser();p.add_argument('output');a=p.parse_args()
root=Path(__file__).resolve().parents[1];out=Path(a.output).resolve()
if out.exists() or out.is_relative_to(root):raise SystemExit('Choose a new destination outside source tree')
# Explicit release inventory. Future dev files must not leak into a deployment.
files={
 'public/whw/index.html':'app/index.html','public/whw/main.mjs':'app/main.mjs','public/whw/client.mjs':'app/client.mjs',
 'public/whw/evidence.mjs':'core/evidence.mjs','public/whw/workspace.mjs':'core/workspace.mjs',
 'public/whw/compare.mjs':'core/compare.mjs','public/whw/transfer-workbench.mjs':'core/transfer-workbench.mjs',
 'public/whw/schemas.json':'spec/schemas.json','public/whw/operations.json':'spec/operations.json',
 'private/operations.json':'spec/operations.json','private/api.php':'adapters/php/api.php','private/router.php':'adapters/php/router.php',
 'preflight.php':'release/preflight.php', 'USAGE.md':'release/USAGE.md',
}
for dest,source in files.items():
 f=root/source
 if not f.is_file() or f.is_symlink():raise SystemExit('Missing or invalid release source: '+source)
for dest,source in files.items():
 f=out/dest;f.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(root/source,f)
(out/'public/whw/deployment.json').write_text(json.dumps({'provenance':'real','endpoint':'./api.php'})+'\n',encoding='utf-8')
manifest={str(f.relative_to(out)):hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(out.rglob('*')) if f.is_file()}
(out/'manifest.json').write_text(json.dumps({'profile':'php-loopback-v02','files':manifest},indent=2)+'\n',encoding='utf-8')
