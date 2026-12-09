import base64, hashlib, json, os, pathlib, socket, subprocess, tempfile, time, unittest, urllib.request, urllib.error, uuid
from jsonschema import Draft202012Validator
ROOT=pathlib.Path(__file__).resolve().parents[1]
SCHEMA=json.loads((ROOT/'spec/schemas.json').read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
def res(p):return {'source':'workspace','relativeId':p}
def validate(name,v):Draft202012Validator({'$defs':SCHEMA['$defs'],'$ref':'#/$defs/'+name}).validate(v)
class UpdateTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);base=pathlib.Path(self.tmp.name);self.ws=base/'workspace';self.ws.mkdir();self.pkg=base/'package';self.recovery=base/'recovery';self.recovery.mkdir(mode=0o700);self.old=b'old\x00\xff';self.new=b'new\x00\xfe';(self.ws/'change.bin').write_bytes(self.old);(self.ws/'same.txt').write_bytes(b'same');(self.ws/'remote-only.txt').write_bytes(b'remote');(self.ws/'sub').mkdir();self.out=base/'outside';self.out.write_bytes(b'outside');(self.ws/'link').symlink_to(self.out);subprocess.run(['python',str(ROOT/'release/build.py'),str(self.pkg)],check=True);self.env={**os.environ,'WHW_WORKSPACE':str(self.ws),'WHW_INSTANCE':'update-fixture','WHW_UPDATE_MODE':'isolated','WHW_RECOVERY':str(self.recovery)};self.proc=None;self.addCleanup(self.stop);self.start()
 def stop(self):
  if self.proc is not None:self.proc.terminate();self.proc.wait(timeout=5);self.proc=None
 def start(self):
  with socket.socket() as s:s.bind(('127.0.0.1',0));self.port=s.getsockname()[1]
  self.url=f'http://127.0.0.1:{self.port}/whw/';self.proc=subprocess.Popen(['php','-S',f'127.0.0.1:{self.port}','-t',str(self.pkg/'public'),str(self.pkg/'private/router.php')],env=self.env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);self.ctx=None
  for _ in range(100):
   try:
    with urllib.request.urlopen(self.url,timeout=1):break
   except OSError:time.sleep(.03)
  else:raise RuntimeError('server unavailable')
  status,v=self.call('instance.describe');self.assertEqual(status,200);self.ctx=v['data']['context']
 def call(self,op,inp=None,override=None):
  q=dict(contract='r11-preview',requestId='update-fixture',operation=op,operationVersion='1',context=None if op=='instance.describe' else self.ctx,input=inp or {});q.update(override or {});req=urllib.request.Request(self.url+'api.php',data=json.dumps(q).encode(),headers={'Content-Type':'application/json'})
  try:r=urllib.request.urlopen(req,timeout=5)
  except urllib.error.HTTPError as e:r=e
  with r:status=r.status;v=json.load(r)
  validate('success' if v['ok'] else 'failure',v)
  if v['ok'] and op in ['resources.updateSmall','resources.recoverSmall']:validate('updateSmallResult',v['data'])
  return status,v
 def payload(self,path='change.bin',before=None,after=None,data=None,receipt=None):
  data=self.new if data is None else data;return dict(resource=res(path),receipt=receipt or uuid.uuid4().hex,before=before,after=after or sha(data),content=base64.b64encode(data).decode())
 def update(self,p):return self.call('resources.updateSmall',p)
 def recovery_call(self,p):return self.call('resources.recoverSmall',{k:p[k] for k in ('resource','receipt')})
 def test_replace_and_recover(self):
  p=self.payload(before=sha(self.old));self.assertEqual(self.update(p)[0],200);self.assertEqual((self.ws/'change.bin').read_bytes(),self.new);self.assertEqual(self.recovery_call(p)[1]['data']['revision'],sha(self.old));self.assertEqual((self.ws/'change.bin').read_bytes(),self.old);self.assertEqual(self.recovery_call(p)[0],200);self.assertEqual((self.ws/'same.txt').read_bytes(),b'same');self.assertEqual((self.ws/'remote-only.txt').read_bytes(),b'remote')
 def test_create_and_recover(self):
  p=self.payload('sub/new.bin',data=b'');self.assertEqual(self.update(p)[0],200);self.assertEqual((self.ws/'sub/new.bin').read_bytes(),b'');self.assertEqual(self.recovery_call(p)[0],200);self.assertFalse((self.ws/'sub/new.bin').exists())
 def test_stale_and_integrity(self):
  for p,code in [(self.payload(before='0'*64),'STALE_PLAN'),(self.payload(before=sha(self.old),after='0'*64),'INTEGRITY_FAILURE')]:self.assertEqual(self.update(p)[1]['error']['code'],code)
  self.assertEqual((self.ws/'change.bin').read_bytes(),self.old);self.assertEqual(list(self.recovery.iterdir()),[])
 def test_conflicts(self):
  for path in ('../outside','link','sub','CHANGE.BIN'):
   self.assertIn(self.update(self.payload(path))[0],[403,409]);self.assertEqual(self.out.read_bytes(),b'outside')
  self.assertEqual((self.ws/'change.bin').read_bytes(),self.old)
 def test_conflicting_recovery(self):
  p=self.payload(before=sha(self.old));self.assertEqual(self.update(p)[0],200);(self.ws/'change.bin').write_bytes(b'other');self.assertEqual(self.recovery_call(p)[1]['error']['code'],'RECOVERY_CONFLICT');self.assertEqual((self.ws/'change.bin').read_bytes(),b'other')
 def test_recovered_receipt_cannot_undo_later_update(self):
  p=self.payload(before=sha(self.old));self.assertEqual(self.update(p)[0],200);self.assertEqual(self.recovery_call(p)[0],200);q=self.payload(before=sha(self.old));self.assertEqual(self.update(q)[0],200);self.assertEqual(self.recovery_call(p)[1]['error']['code'],'RECOVERY_CONFLICT');self.assertEqual((self.ws/'change.bin').read_bytes(),self.new)
 def test_recovery_after_restart(self):
  p=self.payload(before=sha(self.old));ctx=self.ctx;self.assertEqual(self.update(p)[0],200);self.stop();self.start();self.assertEqual(self.ctx,ctx);self.assertEqual(self.recovery_call(p)[0],200);self.assertEqual((self.ws/'change.bin').read_bytes(),self.old)
 def test_duplicate_receipt(self):
  p=self.payload('new.bin');self.assertEqual(self.update(p)[0],200);q=self.payload('other.bin',receipt=p['receipt']);self.assertEqual(self.update(q)[1]['error']['code'],'RECEIPT_EXISTS');self.assertFalse((self.ws/'other.bin').exists());self.assertEqual(self.recovery_call(q)[1]['error']['code'],'RECOVERY_MISMATCH')
 def test_bounds(self):
  p=self.payload('big.bin',data=b'x'*8193);self.assertEqual(self.update(p)[0],400);self.assertFalse((self.ws/'big.bin').exists());p=self.payload('limit.bin',data=b'x'*8192);self.assertEqual(self.update(p)[0],200);self.assertEqual(self.recovery_call(p)[0],200)
 def test_partial_body(self):
  with socket.create_connection(('127.0.0.1',self.port),timeout=2) as s:s.sendall(f'POST /whw/api.php HTTP/1.1\r\nHost: 127.0.0.1:{self.port}\r\nContent-Type: application/json\r\nContent-Length: 1000\r\n\r\n{{"operation":"resources.updateSmall"'.encode())
  self.assertEqual(self.call('operations.describe')[0],200);self.assertEqual((self.ws/'change.bin').read_bytes(),self.old);self.assertEqual(list(self.recovery.iterdir()),[])
 def test_default_disabled_and_context(self):
  ctx=self.ctx;self.stop();self.env.pop('WHW_UPDATE_MODE');self.start();self.assertNotEqual(self.ctx,ctx);self.assertFalse(any(x['effect']=='write' for x in self.call('operations.describe')[1]['data']['registered']));self.assertEqual(self.update(self.payload(before=sha(self.old)))[0],501)
 def test_wrong_context(self):
  self.assertEqual(self.call('resources.updateSmall',self.payload(before=sha(self.old)),{'context':'wrong'})[1]['error']['code'],'CONTEXT_CHANGED');self.assertEqual((self.ws/'change.bin').read_bytes(),self.old)
 def test_node_plan_execution(self):
  r=subprocess.run(['node',str(ROOT/'tests/real_update.mjs'),self.url],capture_output=True,text=True,timeout=30);self.assertEqual(r.returncode,0,r.stderr);print(r.stdout.strip());self.assertEqual((self.ws/'change.bin').read_bytes(),self.old);self.assertFalse((self.ws/'added.bin').exists())
