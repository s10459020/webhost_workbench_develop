from pathlib import Path
import argparse, shutil, json
p=argparse.ArgumentParser();p.add_argument('output');a=p.parse_args();root=Path(__file__).resolve().parents[1];out=Path(a.output).resolve()
if out.exists() or out.is_relative_to(root):raise SystemExit('Choose a new destination outside source tree')
site=out/'public'/'whw';site.mkdir(parents=True);private=out/'private';private.mkdir()
shutil.copytree(root/'app',site,dirs_exist_ok=True);shutil.copyfile(root/'core'/'evidence.mjs',site/'evidence.mjs');shutil.copyfile(root/'core'/'workspace.mjs',site/'workspace.mjs');shutil.copyfile(root/'adapters/php/api.php',site/'api.php');shutil.copyfile(root/'spec/operations.json',private/'operations.json')
shutil.copyfile(root/'spec/schemas.json',site/'schemas.json')
shutil.copyfile(root/'spec/operations.json',site/'operations.json')

(site/"deployment.json").write_text(json.dumps({"provenance":"real","endpoint":"./api.php"})+"\n",encoding="utf-8")
