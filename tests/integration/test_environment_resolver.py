import importlib.util,json,sys,subprocess,unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('resolver',Path('development/environments/resolve.py')); m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class ResolverTests(unittest.TestCase):
    def test_real_installed_python(self):
        r=m.resolve(m.PROFILES['python-local']); self.assertEqual(r['status'],'resolved');self.assertEqual(r['observed']['version'],'3.13.5')
    def test_real_installed_php(self):
        r=m.resolve(m.PROFILES['php-local']);self.assertEqual(r['status'],'resolved');self.assertEqual(r['observed']['version'],'8.4.24')
    def test_missing_does_not_acquire(self):
        r=m.resolve(m.PROFILES['python-local'],[]);self.assertEqual(r['status'],'missing');self.assertEqual(r['provider'],'uv')
    def test_wrong_version_not_reused(self):
        p={**m.PROFILES['python-local'],'version':'0.0.0'}; self.assertEqual(m.resolve(p,[sys.executable])['status'],'missing')
    def test_wrong_platform(self):
        p={**m.PROFILES['python-local'],'arch':'not-this-machine'};self.assertEqual(m.resolve(p)['status'],'platform_mismatch')
    def test_cli_no_download(self):
        r=subprocess.run([sys.executable,'development/environments/resolve.py','python-local'],capture_output=True,text=True,check=True);self.assertEqual(json.loads(r.stdout)['status'],'resolved')
if __name__=='__main__': unittest.main(verbosity=2)
