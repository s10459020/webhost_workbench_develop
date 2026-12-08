"""Developer-side resolver. No downloads by default, no custom cache or cleanup."""
import argparse,json,platform,shutil,subprocess,sys
from pathlib import Path
PROFILES=json.loads(Path(__file__).with_name('profiles.json').read_text())['profiles']
def run(args):
    return subprocess.run(args,check=True,capture_output=True,text=True,timeout=15).stdout.strip()
def inspect(exe,runtime):
    if runtime=='python':
        return json.loads(run([exe,'-I','-c','import json,platform; print(json.dumps({"version":platform.python_version(),"os":platform.system(),"arch":platform.machine(),"mode":"stdlib-http-import"})); import http.server']))
    return json.loads(run([exe,'-r','echo json_encode(["version"=>PHP_VERSION,"os"=>PHP_OS_FAMILY,"arch"=>php_uname("m"),"mode"=>PHP_SAPI]);']))
def matches(profile,actual):
    return all(profile[k]==actual[k] for k in ('version','os','arch')) and profile['probeMode']==actual['mode']
def resolve(profile, candidates=None):
    if platform.system()!=profile['os'] or platform.machine()!=profile['arch']:
        return {'status':'platform_mismatch'}
    if candidates is None:
        candidates=[shutil.which('php')] if profile['runtime']=='php' else [sys.executable,shutil.which('python3'),shutil.which('python')]
        if profile['runtime']=='python' and shutil.which('uv'):
            try: candidates.append(run(['uv','--offline','python','find','--no-project','--no-python-downloads',profile['version']]))
            except (OSError,subprocess.SubprocessError,ValueError): pass
    for candidate in dict.fromkeys(candidates):
        if not candidate: continue
        try: actual=inspect(candidate,profile['runtime'])
        except (OSError,subprocess.SubprocessError,ValueError): continue
        if matches(profile,actual): return {'status':'resolved','executable':str(Path(candidate).resolve()),'observed':actual,'provenance':'installed; binary identity not locked'}
    return {'status':'missing','provider':profile['provider'],'source':profile['source'],'version':profile['version']}
def main():
    parser=argparse.ArgumentParser();parser.add_argument('profile',choices=PROFILES);parser.add_argument('--acquire',action='store_true',help='Explicitly allow uv to acquire missing exact Python version');a=parser.parse_args();p=PROFILES[a.profile];result=resolve(p)
    if a.acquire and result['status']=='missing' and p['provider']=='uv' and shutil.which('uv'):
        # Use uv native managed installation/store, not a duplicate WHW cache.
        subprocess.run(['uv','python','install',p['version']],check=True);result=resolve(p)
    print(json.dumps(result));return 0 if result['status']=='resolved' else 2
if __name__=='__main__': raise SystemExit(main())
