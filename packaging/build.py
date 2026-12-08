from pathlib import Path
import shutil,sys,json
src=Path(__file__).resolve().parents[1]; out=Path(sys.argv[1]).resolve()
if out.exists(): raise SystemExit('Destination must not exist')
(out/'public'/'whw').mkdir(parents=True)
shutil.copytree(src/'web',out/'public'/'whw',dirs_exist_ok=True)
shutil.copytree(src/'backends'/'php',out/'private'/'php',ignore=shutil.ignore_patterns('entry'))
shutil.copyfile(src/'backends/php/entry/api.php',out/'public/whw/api.php')
(out/'public/whw/deployment.json').write_text(json.dumps({'endpoint':'./api.php','contract':'1.0'})+'\n')
