import hashlib,json,os,pathlib,subprocess,tempfile,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class ReleaseTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.base=pathlib.Path(self.tmp.name);self.pkg=self.base/'pkg';self.ws=self.base/'workspace';self.ws.mkdir();subprocess.run(['python',str(ROOT/'release/build.py'),str(self.pkg)],check=True);self.env={**os.environ,'WHW_WORKSPACE':str(self.ws),'WHW_INSTANCE':'test-release'}
 def preflight(self,env=None):return subprocess.run(['php',str(self.pkg/'preflight.php')],env=env or self.env,capture_output=True,text=True)
 def test_reproducible_inventory(self):
  other=self.base/'other';subprocess.run(['python',str(ROOT/'release/build.py'),str(other)],check=True)
  files=lambda p:{str(f.relative_to(p)):hashlib.sha256(f.read_bytes()).hexdigest() for f in p.rglob('*') if f.is_file()}
  a=files(self.pkg);self.assertEqual(a,files(other));manifest=json.loads((self.pkg/'manifest.json').read_text());self.assertEqual({k:v for k,v in a.items() if k!='manifest.json'},manifest['files']);self.assertEqual(len(a),16)
  self.assertFalse(any('mock' in p or 'history' in p or 'tests' in p for p in a))
 def test_preflight_pass(self):self.assertEqual(self.preflight().returncode,0)
 def test_preflight_missing_workspace(self):self.assertNotEqual(self.preflight({**self.env,'WHW_WORKSPACE':''}).returncode,0)
 def test_preflight_overlap(self):
  for root in [self.pkg,self.base,self.pkg/'public',pathlib.Path('/')]:self.assertNotEqual(self.preflight({**self.env,'WHW_WORKSPACE':str(root)}).returncode,0)
 def test_preflight_tamper(self):
  with (self.pkg/'public/whw/main.mjs').open('a') as f:f.write('// accidental change')
  self.assertNotEqual(self.preflight().returncode,0)
 def test_preflight_missing_file(self):
  (self.pkg/'private/api.php').unlink();self.assertNotEqual(self.preflight().returncode,0)
 def test_preflight_workspace_symlink(self):
  link=self.base/'link';link.symlink_to(self.ws,target_is_directory=True);self.assertNotEqual(self.preflight({**self.env,'WHW_WORKSPACE':str(link)}).returncode,0)

 def test_preflight_unexpected_file(self):
  (self.pkg/'public/whw/extra.txt').write_text('unexpected');self.assertNotEqual(self.preflight().returncode,0)

 def test_transfer_preflight(self):
  recovery=self.base/'recovery';recovery.mkdir(mode=0o700);env={**self.env,'WHW_UPDATE_MODE':'transfer','WHW_RECOVERY':str(recovery)};self.assertEqual(self.preflight(env).returncode,0);self.assertNotEqual(self.preflight({**env,'WHW_RECOVERY':str(self.ws)}).returncode,0);self.assertNotEqual(self.preflight({**env,'WHW_RECOVERY':''}).returncode,0);recovery.chmod(0o755);self.assertNotEqual(self.preflight(env).returncode,0)
