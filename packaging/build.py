from pathlib import Path
import shutil,json,argparse
parser=argparse.ArgumentParser();parser.add_argument('destination');parser.add_argument('--backend',choices=['php','python'],default='php');args=parser.parse_args()
src=Path(__file__).resolve().parents[1]; out=Path(args.destination).resolve()
if out.exists(): raise SystemExit('Destination must not exist')
(out/'public'/'whw').mkdir(parents=True)
shutil.copytree(src/'web',out/'public'/'whw',dirs_exist_ok=True)
shutil.copytree(src/'backends'/args.backend,out/'private'/args.backend,ignore=shutil.ignore_patterns('entry','__pycache__','*.pyc'))
if args.backend=='php':
    shutil.copyfile(src/'backends/php/entry/api.php',out/'public/whw/api.php'); endpoint='./api.php'
else: endpoint='./api'
(out/'public/whw/deployment.json').write_text(json.dumps({'endpoint':endpoint,'contract':'1.0'})+'\n')
