import json, os, pathlib, socket, subprocess, tempfile, time, unittest, urllib.request, urllib.error
from jsonschema import Draft202012Validator
ROOT=pathlib.Path(__file__).resolve().parents[1]; SCHEMA=json.loads((ROOT/'spec/schemas.json').read_text());CAT=json.loads((ROOT/'spec/operations.json').read_text());OPS={o['id']:o for o in CAT['operations']}
def validate(name,v):Draft202012Validator({'$defs':SCHEMA['$defs'],'$ref':'#/$defs/'+name}).validate(v)
class HttpTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.tmp=tempfile.TemporaryDirectory();p=pathlib.Path(cls.tmp.name);cls.ws=p/'workspace';cls.ws.mkdir();(cls.ws/'a.txt').write_text('alpha <script>literal</script>');(cls.ws/'b.txt').write_text('beta');(cls.ws/'nested').mkdir();(cls.ws/'nested'/'item.txt').write_text('nested');(cls.ws/'large.txt').write_bytes(b'x'*65537);(cls.ws/'binary.bin').write_bytes(b'\xff\0');(p/'outside.txt').write_text('not in workspace');(cls.ws/'link.txt').symlink_to(p/'outside.txt');(cls.ws/'many').mkdir();[(cls.ws/'many'/f'{i}.txt').write_text('x') for i in range(201)];cls.pkg=p/'package';subprocess.run(['python',str(ROOT/'release/build.py'),str(cls.pkg)],check=True);s=socket.socket();s.bind(('127.0.0.1',0));cls.port=s.getsockname()[1];s.close();cls.url=f'http://127.0.0.1:{cls.port}/whw/';cls.proc=subprocess.Popen(['php',*getattr(cls,'php_args',[]),'-S',f'127.0.0.1:{cls.port}','-t',str(cls.pkg/'public'),str(cls.pkg/'private/router.php')],env={**os.environ,'WHW_WORKSPACE':str(cls.ws),'WHW_INSTANCE':'fixture',**getattr(cls,'profile_env',{})},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);cls.ctx=None
  for _ in range(100):
   try:
    with urllib.request.urlopen(cls.url,timeout=1):break
   except OSError:time.sleep(.05)
  else:raise RuntimeError('Server failed to start')
  cls.ctx=cls.call('instance.describe')[1]['data']['context']
 @classmethod
 def tearDownClass(cls):cls.proc.terminate();cls.proc.wait(timeout=5);cls.tmp.cleanup()
 @classmethod
 def call(cls,op,inp=None,override=None,headers=None):
  q=dict(contract='r11-preview',requestId='case',operation=op,operationVersion='1',context=None if op=='instance.describe' else cls.ctx,input={} if inp is None else inp);q.update(override or {});req=urllib.request.Request(cls.url+'api.php',data=json.dumps(q).encode(),headers={'Content-Type':'application/json',**(headers or {})});
  try:r=urllib.request.urlopen(req,timeout=5)
  except urllib.error.HTTPError as e:r=e
  with r:status=r.status;v=json.load(r)
  validate('success' if v['ok'] else 'failure',v)
  if v['ok']:validate(OPS[op]['output'],v['data']);assert status==200;assert v['requestId']==q['requestId'];assert v['operation']==op
  return status,v
 def res(self,p):return {'source':'workspace','relativeId':p}
 def verify(self,p,op='resources.readText'):return self.call('operations.verify',dict(operation=op,operationVersion='1',resource=self.res(p),condition='readonly'))[1]['data']
 def test_bootstrap(self):self.assertEqual(self.call('instance.describe')[1]['data']['provenance'],'real')
 def test_catalog(self):self.assertEqual(self.call('operations.describe')[1]['data']['registered'],[o for o in CAT['operations'] if o['effect']!='write'])
 def test_observations(self):
  a=self.call('environment.observe',{'items':['runtime','runtime.version','runtime.sapi','product.textBytes','host.admin']})[1]['data']['observations'];self.assertEqual([x['value'] for x in a[:3]],['PHP',subprocess.check_output(['php','-r','echo PHP_VERSION;'],text=True),'cli-server']);self.assertEqual(a[3]['kind'],'configured');self.assertEqual(a[4]['kind'],'unknown')
 def test_list(self):self.assertTrue(self.call('resources.enumerate',{'resource':self.res('.'),'continuation':None})[1]['data']['complete'])
 def test_read(self):self.assertEqual(self.call('resources.readText',{'resource':self.res('a.txt')})[1]['data']['text'],'alpha <script>literal</script>')
 def test_nested(self):self.assertEqual(self.call('resources.readText',{'resource':self.res('nested/item.txt')})[1]['data']['text'],'nested')
 def test_partial(self):
  a=self.call('resources.enumerate',{'resource':self.res('many'),'continuation':None})[1]['data'];self.assertFalse(a['complete']);self.assertEqual(len(a['entries']),200)
 def test_pagination_complete_and_ordered(self):
  def page(cursor):return self.call('resources.enumerate',{'resource':self.res('many'),'continuation':cursor})[1]['data']
  first=page(None);self.assertEqual(len(first['entries']),200);self.assertFalse(first['complete']);self.assertIsNotNone(first['continuation']);second=page(first['continuation']);self.assertTrue(second['complete']);self.assertIsNone(second['continuation']);paths=[x['resource']['relativeId'] for x in first['entries']+second['entries']];self.assertEqual(paths,sorted(f'many/{i}.txt' for i in range(201)))
 def test_pagination_cursor_scope_and_change(self):
  inp={'resource':self.res('many'),'continuation':None};first=self.call('resources.enumerate',inp)[1]['data'];token=first['continuation'];self.assertEqual(self.call('resources.enumerate',{'resource':self.res('nested'),'continuation':token})[0],409);self.assertEqual(self.call('resources.enumerate',{**inp,'continuation':'invalid'})[0],400)
  f=self.ws/'many'/'added.txt';f.write_text('x')
  try:
   status,v=self.call('resources.enumerate',{**inp,'continuation':token});self.assertEqual(status,409);self.assertEqual(v['error']['code'],'LIST_CHANGED')
  finally:f.unlink()
 def test_pagination_unsupported_name_and_scan_limit(self):
  import shutil
  d=self.ws/'page-limits';d.mkdir()
  try:
   for i in range(201):(d/f'{i:04}.txt').touch()
   (d/'非ASCII.txt').touch();inp={'resource':self.res('page-limits'),'continuation':None};first=self.call('resources.enumerate',inp)[1]['data'];self.assertFalse(first['complete']);last=self.call('resources.enumerate',{**inp,'continuation':first['continuation']})[1]['data'];self.assertFalse(last['complete']);self.assertIsNone(last['continuation']);self.assertEqual(len(last['entries']),1)
   (d/'非ASCII.txt').unlink()
   for i in range(201,2000):(d/f'{i:04}.txt').touch()
   cursor=None;paths=[]
   for n in range(10):
    page=self.call('resources.enumerate',{**inp,'continuation':cursor})[1]['data'];paths.extend(x['resource']['relativeId'] for x in page['entries']);cursor=page['continuation'];self.assertEqual(page['complete'],n==9)
   self.assertIsNone(cursor);self.assertEqual(paths,[f'page-limits/{i:04}.txt' for i in range(2000)]);(d/'overflow.txt').touch()
   limited=self.call('resources.enumerate',inp)[1]['data'];self.assertFalse(limited['complete']);self.assertIsNone(limited['continuation']);self.assertLessEqual(len(limited['entries']),200)
  finally:shutil.rmtree(d)
 def test_shared_pagination_workflow(self):
  subprocess.run(['node',str(ROOT/'tests/real_pagination.mjs'),self.url],check=True,timeout=30)
 def test_missing(self):self.assertEqual(self.call('resources.readText',{'resource':self.res('missing')})[0],404)
 def test_traversal(self):self.assertEqual(self.call('resources.readText',{'resource':self.res('../outside.txt')})[0],403)
 def test_absolute(self):self.assertEqual(self.call('resources.readText',{'resource':self.res('/etc/passwd')})[0],403)
 def test_symlink(self):self.assertEqual(self.call('resources.readText',{'resource':self.res('link.txt')})[0],403)
 def test_large(self):self.assertEqual(self.call('resources.readText',{'resource':self.res('large.txt')})[0],413)
 def test_binary(self):self.assertEqual(self.call('resources.readText',{'resource':self.res('binary.bin')})[0],422)
 def test_fingerprint_batch_binary_scope_and_errors(self):
  import hashlib
  names=['a.txt','binary.bin','large.txt','missing','link.txt','../outside.txt','nested']
  status,v=self.call('resources.fingerprint',{'resources':[self.res(p) for p in names]});self.assertEqual(status,200);rows=v['data']['items'];self.assertEqual([x['resource']['relativeId'] for x in rows],names)
  for x in rows[:3]:
   raw=(self.ws/x['resource']['relativeId']).read_bytes();self.assertEqual(x['revision'],hashlib.sha256(raw).hexdigest());self.assertEqual(x['size'],len(raw));self.assertEqual(x['reason'],'HASHED')
  self.assertEqual([x['reason'] for x in rows[3:]],['RESOURCE_NOT_FOUND','ACCESS_RESTRICTED','ACCESS_RESTRICTED','INVALID_INPUT']);self.assertTrue(all(x['revision'] is None and x['size'] is None for x in rows[3:]))
  self.assertEqual(self.verify('binary.bin','resources.fingerprint')['outcome'],'pass')
 def test_fingerprint_limit_and_empty(self):
  import hashlib
  for name,size in [('hash-limit.bin',1048576),('hash-over.bin',1048577),('hash-empty.bin',0)]:
   f=self.ws/name;f.write_bytes(b'x'*size)
   try:
    row=self.call('resources.fingerprint',{'resources':[self.res(name)]})[1]['data']['items'][0]
    if size>1048576:self.assertEqual(row['reason'],'RESOURCE_LIMIT');self.assertIsNone(row['revision'])
    else:self.assertEqual(row['revision'],hashlib.sha256(f.read_bytes()).hexdigest());self.assertEqual(row['size'],size)
   finally:f.unlink()
 def test_fingerprint_invalid_batches(self):
  for resources in [[],[self.res('a.txt')]*2,[self.res(str(i)) for i in range(17)],[{'source':'other','relativeId':'a.txt'}]]:
   self.assertEqual(self.call('resources.fingerprint',{'resources':resources})[0],400)
 def test_need_driven_observations(self):
  a=self.call('environment.observe',{'items':['workspace.readable','workspace.freeBytes','workspace.quota','runtime.arch']})[1]['data']['observations'];self.assertEqual(a[0]['value'],True);self.assertEqual(a[1]['kind'],'observed');self.assertGreaterEqual(a[1]['value'],0);self.assertEqual(a[2]['kind'],'unknown');self.assertEqual(a[3]['kind'],'observed')
 def test_invalid_source(self):self.assertEqual(self.call('resources.readText',{'resource':{'source':'other','relativeId':'a.txt'}})[0],400)
 def test_invalid_extra_field(self):self.assertEqual(self.call('resources.readText',{'resource':self.res('a.txt'),'extra':1})[0],400)
 def test_unknown_operation(self):self.assertEqual(self.call('unknown.operation')[0],501)
 def test_context(self):self.assertEqual(self.call('operations.describe',override={'context':'obsolete'})[0],409)
 def test_contract(self):self.assertEqual(self.call('instance.describe',override={'contract':'old'})[0],409)
 def test_origin(self):self.assertEqual(self.raw('api.php',method='POST',headers={'Origin':'http://unrelated.invalid'})[0],403)
 def test_host(self):self.assertEqual(self.raw('api.php',method='POST',headers={'Host':'unrelated.invalid'})[0],403)
 def raw(self,path,method='GET',headers=None):
  req=urllib.request.Request(self.url+path,method=method,headers=headers or {})
  try:r=urllib.request.urlopen(req,timeout=5)
  except urllib.error.HTTPError as e:r=e
  with r:return r.status,r.headers,r.read()
 def test_release_exact_routes(self):
  for p in ['unknown.php','api.php/extra','%61pi.php','../private/api.php','../manifest.json','../preflight.php','index.html?extra=1','development/mock/profiles.json']:
   self.assertEqual(self.raw(p)[0],404,p)
  self.assertFalse((self.pkg/'public/whw/api.php').exists());self.assertTrue((self.pkg/'private/api.php').is_file())
 def test_release_methods(self):
  self.assertEqual(self.raw('api.php')[0],405);self.assertEqual(self.raw('index.html','POST')[0],405);self.assertEqual(self.raw('index.html','HEAD')[2],b'')
 def test_release_headers(self):
  status,h,_=self.raw('index.html');self.assertEqual(status,200);self.assertIn("frame-ancestors 'none'",h['Content-Security-Policy']);self.assertEqual(h['X-Content-Type-Options'],'nosniff');self.assertEqual(h['Cache-Control'],'no-store')
 def test_release_static_origin(self):
  self.assertEqual(self.raw('index.html',headers={'Host':'unrelated.invalid'})[0],403);self.assertEqual(self.raw('operations.json',headers={'Origin':'http://unrelated.invalid'})[0],403)
 def test_verify_two_resources(self):
  a=self.verify('a.txt');b=self.verify('b.txt');self.assertEqual(a['outcome'],'pass');self.assertEqual(b['outcome'],'pass');self.assertNotEqual(a['key'],b['key'])
 def test_verify_missing(self):self.assertEqual(self.verify('missing')['outcome'],'inconclusive')
 def test_verify_unknown(self):self.assertEqual(self.verify('.', 'unknown.operation')['support'],'unknown')
 def test_verify_nonrecursive(self):self.assertEqual(self.verify('.', 'operations.verify')['outcome'],'none')
 def test_no_private_assets(self):
  # The release router rejects unknown paths without the default PHP fallback.
  self.assertFalse((self.pkg/'public'/'private').exists());self.assertFalse((self.pkg/'public'/'whw'/'history').exists());self.assertFalse((self.pkg/'public'/'whw'/'tests').exists())
  index=(self.pkg/'public'/'whw'/'index.html').read_bytes()
  for p in ['../private/operations.json','history/README.md','tests/test_contract.py']:
   try:r=urllib.request.urlopen(self.url+p,timeout=5)
   except urllib.error.HTTPError as e:r=e
   with r:
    body=r.read();self.assertEqual(r.status,404);self.assertNotEqual(body,(self.pkg/'private'/'operations.json').read_bytes())
 def test_real_package_mode_and_development_exclusion(self):
  with urllib.request.urlopen(self.url+'deployment.json',timeout=5) as r:self.assertEqual(json.load(r),{'provenance':'real','endpoint':'./api.php'})
  self.assertFalse((self.pkg/'public'/'whw'/'development').exists());self.assertFalse((self.pkg/'private'/'development').exists())
 def test_workbench_real_http(self):
  for route,path in [('index.html','app/index.html'),('main.mjs','app/main.mjs'),('client.mjs','app/client.mjs'),('workspace.mjs','core/workspace.mjs'),('compare.mjs','core/compare.mjs'),('transfer-workbench.mjs','core/transfer-workbench.mjs'),('evidence.mjs','core/evidence.mjs')]:
   with urllib.request.urlopen(self.url+route,timeout=5) as r:self.assertEqual(r.read(),(ROOT/path).read_bytes())
  subprocess.run(['node',str(ROOT/'tests/real_workspace.mjs'),self.url],check=True)
 def test_client_and_ledger_real_http(self):subprocess.run(['node',str(ROOT/'tests/real_client.mjs'),self.url],check=True)

class ProfileTests(unittest.TestCase):
 def test_context_change_real_profiles(self):
  class A(HttpTests):pass
  class B(HttpTests):profile_env={'WHW_GENERATION':'next'}
  A.setUpClass();B.setUpClass()
  try:
   self.assertNotEqual(A.ctx,B.ctx);self.assertEqual(B.call('operations.describe',override={'context':A.ctx})[0],409);subprocess.run(['node',str(ROOT/'tests/context_client.mjs'),A.url,B.url],check=True)
  finally:B.tearDownClass();A.tearDownClass()
 def test_native_unavailable_and_missing_adapter(self):
  for args,env,expected,code in [(['-d','disable_functions=stream_get_contents'],{},'unsupported',422),([],{'WHW_TEXT_ADAPTER':'disabled'},'supported',501)]:
   class Profile(HttpTests):php_args=args;profile_env=env
   Profile.setUpClass()
   try:
    status,v=Profile.call('operations.verify',dict(operation='resources.readText',operationVersion='1',resource={'source':'workspace','relativeId':'a.txt'},condition='readonly'));self.assertEqual(status,200);self.assertEqual(v['data']['support'],expected);self.assertEqual(v['data']['implementation'],'absent' if code==501 else 'present');self.assertEqual(Profile.call('resources.readText',{'resource':{'source':'workspace','relativeId':'a.txt'}})[0],code)
    catalog=Profile.call('operations.describe')[1]['data']['registered'];self.assertEqual(any(x['id']=='resources.readText' for x in catalog),code!=501)
    self.assertEqual(Profile.call('resources.enumerate',{'resource':{'source':'workspace','relativeId':'.'},'continuation':None})[0],200)
    subprocess.run(['node',str(ROOT/'tests/profile_client.mjs'),Profile.url,'unavailable' if code==422 else 'needs_adapter'],check=True)
   finally:Profile.tearDownClass()
 def test_fingerprint_profiles(self):
  for args,env,expected,status in [([],{'WHW_HASH_ADAPTER':'disabled'},'supported',501),(['-d','disable_functions=hash_init'],{},'unsupported',422)]:
   class Profile(HttpTests):php_args=args;profile_env=env
   Profile.setUpClass()
   try:
    r={'source':'workspace','relativeId':'a.txt'};self.assertEqual(Profile.call('resources.fingerprint',{'resources':[r]})[0],status)
    v=Profile.call('operations.verify',{'operation':'resources.fingerprint','operationVersion':'1','resource':r,'condition':'readonly'})[1]['data'];self.assertEqual(v['support'],expected);self.assertEqual(v['implementation'],'absent' if status==501 else 'present');self.assertEqual(Profile.call('resources.readText',{'resource':r})[0],200)
    subprocess.run(['node',str(ROOT/'tests/hash_profile.mjs'),Profile.url,'fallback' if status==501 else 'unknown'],check=True)
   finally:Profile.tearDownClass()

if __name__=='__main__':unittest.main()
