import hashlib,os,pathlib,socket,subprocess,tempfile,time,unittest,urllib.request,json
ROOT=pathlib.Path(__file__).resolve().parents[1]
class RealDiff(unittest.TestCase):
 def test_readonly_diff_http(self):
  with tempfile.TemporaryDirectory() as d:
   base=pathlib.Path(d);ws=base/'workspace';ws.mkdir();pkg=base/'pkg'
   for name,data in {'same.html':b'A'*1024,'change.html':b'B'*1024,'remote-only.txt':b'C'*512,'asset.bin':b'D'*4096,'unknown.bin':b'\xff\x00'}.items():
    f=ws/name;f.write_bytes(data);os.utime(f,(1700000000,1700000000))
   before={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in ws.iterdir()}
   subprocess.run(['python',str(ROOT/'release/build.py'),str(pkg)],check=True);env={**os.environ,'WHW_WORKSPACE':str(ws),'WHW_INSTANCE':'diff-fixture'}
   subprocess.run(['php',str(pkg/'preflight.php')],env=env,check=True,capture_output=True)
   with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
   url=f'http://127.0.0.1:{port}/whw/'
   proc=subprocess.Popen(['php','-S',f'127.0.0.1:{port}','-t',str(pkg/'public'),str(pkg/'private/router.php')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
   try:
    for _ in range(100):
     try:
      with urllib.request.urlopen(url,timeout=1):break
     except OSError:time.sleep(.05)
    else:raise RuntimeError('Server failed to start')
    r=subprocess.run(['node',str(ROOT/'tests/real_diff.mjs'),url,str(ws)],capture_output=True,text=True,timeout=30);self.assertEqual(r.returncode,0,r.stderr);print(r.stdout.strip());json.loads(r.stdout)
    self.assertEqual(before,{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in ws.iterdir()})
   finally:proc.terminate();proc.wait(timeout=5)
