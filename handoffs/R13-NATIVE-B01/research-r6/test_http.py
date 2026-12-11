import pathlib, tempfile, subprocess, json, hashlib, base64, os, socket, time, urllib.request, urllib.error, shutil
H=pathlib.Path(__file__).resolve().parent; checks=[]
def check(n,v):
 checks.append({'name':n,'pass':bool(v)}); assert v,n
def hashb(b):return hashlib.sha256(b).hexdigest()
def b64(b):return base64.b64encode(b).decode()
with tempfile.TemporaryDirectory() as t:
 root=pathlib.Path(t); d=root/'data';d.mkdir();(d/'fixture.flag').write_bytes(os.urandom(16));p=d/'resource.txt';p.write_bytes(b'original\0bytes')
 for sub in ['public/tenant','private']: (root/sub).mkdir(parents=True)
 shutil.copy(H/'native.php',root/'private/native.php');shutil.copy(H/'api.php',root/'public/tenant/api.php')
 # API relative include at nested path; private directory outside public.
 a=root/'public/tenant/api.php';a.write_text(a.read_text().replace("__DIR__.'/../private/native.php'","__DIR__.'/../../private/native.php'"))
 core=root/'private/native.php'; token=b64(os.urandom(24))
 def cli(q):return json.loads(subprocess.check_output(['php',str(core),str(d)],input=json.dumps(q),text=True,stderr=subprocess.DEVNULL))
 k=json.loads(subprocess.check_output(['php',str(H/'sign.php')],input='{"op":"key"}',text=True));(d/'trust.pub').write_text(k['public'])
 def install(seq,name):
  code=(H/name).read_bytes();raw=json.dumps(dict(schema=1,profile='fixture-php',seq=seq,files={'adapter.php':hashb(code)}),separators=(',',':')).encode();sig=subprocess.check_output(['php',str(H/'sign.php')],input=json.dumps(dict(op='sign',payload=b64(raw),secret=k['secret'])),text=True);return cli(dict(op='install',manifest=b64(raw),signature=sig,artifact=b64(code)))
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 env={**os.environ,'WHW_FIXTURE':str(d),'WHW_TOKEN':token};server=subprocess.Popen(['php','-d','display_errors=0','-S',f'127.0.0.1:{port}','-t',str(root/'public')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 def http(q=None,auth=token,media='application/json',method='POST',raw=None,path='/tenant/api.php'):
  req=urllib.request.Request(f'http://127.0.0.1:{port}'+path,data=(raw if raw is not None else json.dumps(q).encode()) if method=='POST' else None,headers={'X-WHW-Fixture':auth,'Content-Type':media},method=method)
  try:r=urllib.request.urlopen(req,timeout=3)
  except urllib.error.HTTPError as e:r=e
  with r:return r.status,json.loads(r.read()) if 'application/json' in r.headers.get('Content-Type','') else None
 def call(q):
  status,body=http(q);assert status==200 and isinstance(body,dict),(status,body);return body
 def obs():return call({'op':'observe'})
 def plan(id,op='apply',text='new',source=0):
  o=obs();return dict(op=op,id=id,head=o['head'],before=o['hash'],release=o['release'],**({'text':text} if op=='apply' else {'source':source}))
 def verify(op):return call({'op':'verify','operation':op})
 try:
  for _ in range(50):
   try:obs();break
   except OSError:time.sleep(.05)
  check('missing token rejected',http({'op':'observe'},auth='')[0]==403);check('wrong media rejected',http({'op':'observe'},media='text/plain')[0]==415);check('GET rejected',http(method='GET')[0]==405);check('bad JSON rejected',http(raw=b'{')[0]==400);check('body bound',http(raw=b'x'*16385)[0]==413);check('HTTP installation absent',http({'op':'install'})[0]==400);check('private path not served',http(method='GET',path='/private/native.php')[0]==404)
  check('read without release',obs()['hash']==hashb(p.read_bytes()));check('write without release denied',not call(plan('a'))['ok']);check('signed CLI install',install(1,'adapter-v1.php')['ok']);check('fingerprint verify',verify('fingerprint')['ok']);check('fingerprint invocation',call({'op':'invoke','generation':1})['hash']==hashb(p.read_bytes()));check('fingerprint evidence alone denies apply',call(plan('a'))['error']=='operation_not_verified');check('apply verification actual fixture',verify('apply')['ok']);check('probe leaves target untouched',p.read_bytes()==b'original\0bytes');q=plan('a');check('HTTP apply commits',call(q)['status']=='committed' and p.read_bytes()==b'new');check('repeat historical response',call(q)['replayed']);check('apply evidence does not permit revert',call(plan('r','revert'))['error']=='operation_not_verified');check('revert verify',verify('revert')['ok']);check('HTTP revert commits',call(plan('r','revert'))['status']=='committed' and p.read_bytes()==b'original\0bytes');old=plan('old');check('switch resets evidence',install(2,'adapter-v2.php')['active']['evidence']==[]);check('new release gated',not call(plan('b'))['ok']);verify('fingerprint');verify('apply');check('stale release rejected',call(old)['error']=='stale_release');q=plan('b');(d/'resource.txt.tmp').mkdir();check('write failure retained',not call(q)['ok'] and obs()['pending']=='b');(d/'resource.txt.tmp').rmdir();(d/'active.json').write_text('{');check('corrupt release read still available',obs()['release_error']=='release_state_invalid');check('history retained',call(q)['replayed']);check('new work blocked while pending',call(plan('c'))['error']=='unresolved');o=obs();cl=dict(op='close_unknown',id='b',head=o['head'],observed=o['hash'],decision='accept_observed_without_attribution');check('corrupt release closure',call(cl)['status']=='closed_unknown');check('closure idempotent',call(cl)['replayed']);check('corrupt release new write blocked',call(plan('c'))['error']=='release_state_invalid');check('corrupt release install blocked',not install(3,'adapter-v1.php')['ok']);check('corrupt release verify blocked',not verify('fingerprint')['ok']);check('resource unchanged by closure',p.read_bytes()==b'original\0bytes');check('no pending after closure',obs()['pending'] is None)
 finally:server.terminate();server.wait(timeout=5)
print(json.dumps({'scope':'PHP CLI server loopback, fixed disposable resource, fixture token not production authentication; operation verification is component-level','passed':len(checks),'checks':checks},indent=2))
