import os,sys,pathlib,shutil,subprocess,tempfile,socket,urllib.request,urllib.error,time,json,hashlib,base64
P=pathlib.Path(__file__).resolve().parent
out=[]
def b64(s):return base64.b64encode(s).decode()
def rec(name,ok,**data):out.append(dict(name=name,observed=bool(ok),**data));print(name,ok,data,file=sys.stderr)
for mode in ['cli-server','apache2handler']:
 for patched in [False,True]:
  with tempfile.TemporaryDirectory() as t:
   root=pathlib.Path(t); site=root/'site';shutil.copytree(P/'native/r13/dist',site); data=root/'data';data.mkdir(); work=data/'workspace';work.mkdir();(work/'index.html').write_bytes(b'initial');(work/'config.json').write_bytes(b'{}');(work/'notes.txt').write_bytes(b'notes'); core=site/'private/native.php'
   if patched:
    src=core.read_text();old="        ], 'release' => $state['release'],\n";assert src.count(old)==1;core.write_text(src.replace(old,"        ], 'release' => $state['release']];\n"));assert subprocess.run(['php','-l',str(core)],capture_output=True).returncode==0
   env=dict(os.environ,WHW_NATIVE_ROOT=str(data),WHW_NATIVE_CSRF='isolated-audit-token',PHP_INI_SCAN_DIR='/etc/php/8.4/apache2/conf.d')
   with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
   pub=site/'public';origin=f'http://127.0.0.1:{port}'
   if mode=='cli-server':cmd=['php','-S',f'127.0.0.1:{port}','-t',str(pub)]
   else:
    conf=root/'httpd.conf';conf.write_text(f'''ServerRoot "{root}"
Listen 127.0.0.1:{port}
ServerName localhost
PidFile "{root}/httpd.pid"
ErrorLog "{root}/error.log"
LoadModule mpm_prefork_module /usr/lib/apache2/modules/mod_mpm_prefork.so
LoadModule authz_core_module /usr/lib/apache2/modules/mod_authz_core.so
LoadModule authz_host_module /usr/lib/apache2/modules/mod_authz_host.so
LoadModule php_module /usr/lib/apache2/modules/libphp8.4.so
User oai
Group oai
StartServers 1
MinSpareServers 1
MaxSpareServers 2
MaxRequestWorkers 4
DocumentRoot "{pub}"
<Directory "{pub}">
Require all granted
AllowOverride None
Options None
</Directory>
<FilesMatch "\\.php$">
SetHandler application/x-httpd-php
</FilesMatch>
PHPIniDir /etc/php/8.4/apache2
php_admin_flag display_errors Off
''');cmd=['/usr/sbin/apache2','-f',str(conf),'-DFOREGROUND']
   proc=subprocess.Popen(cmd,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
   def call(op,override_origin=None,**kw):
    req=urllib.request.Request(origin+'/api.php',data=json.dumps(dict(op=op,**kw)).encode(),headers={'Content-Type':'application/json','X-WHW-Native-CSRF':env['WHW_NATIVE_CSRF'],'Origin':override_origin or origin})
    try:r=urllib.request.urlopen(req,timeout=3)
    except urllib.error.HTTPError as e:r=e
    raw=r.read();
    try:body=json.loads(raw)
    except Exception:body={'non_json':True,'length':len(raw),'body':raw.decode(errors='replace')[:500]}
    return r.status,body
   def result(op,**kw):
    status,body=call(op,**kw);assert status==200 and body.get('ok'),(status,body);return body['result']
   def manage(op,**kw):
    p=subprocess.run(['php',str(site/'tools/manage.php')],env=env,input=json.dumps(dict(op=op,**kw)),text=True,capture_output=True);assert p.returncode==0,p.stderr;return json.loads(p.stdout)['result']
   def plan(changes):
    o=result('observe');r=result('catalog')['release'];return result('plan',schema='whw.r13.native.plan',version='1',identity=o['identity'],release=r,changes=changes)
   def change(i,action,content):
    r=result('read',resource_id=i);return dict(resource_id=i,action=action,before_digest=r['digest'],content_b64=b64(content))
   label=mode+(' diagnostic' if patched else ' exact')
   try:
    for i in range(100):
     try:status,body=call('catalog');break
     except OSError:time.sleep(.05)
    else:raise RuntimeError('start failed')
    if not patched:
     rec(label+' F00 exact runtime blocked',status>=500 or body.get('non_json'),http=status,body=body);continue
    rec(label+' baseline catalog',status==200 and body.get('ok'),http=status)
    # Verify lifecycle before any actual operation check; same trusted file used twice.
    r1=manage('release_install',release_id='r13-native-release-1');v=manage('release_reverify');r2=manage('release_install',release_id='r13-native-release-2')
    rec(label+' F03 reverify without operation evidence',v['verified'] and 'verificationId' in v,release=v['id'],fields=list(v))
    rec(label+' F04 same artifact for V1/V2',r1['artifactSha256']==r2['artifactSha256'],same_digest=r1['artifactSha256']==r2['artifactSha256'])
    # Use CLI-verified release from HTTP; baseline write only in disposable fixture.
    p=plan([change('index','replace',b'valid')]);rr=result('execute',plan=p)
    rec(label+' F05 CLI evidence used by web',v['dependencies']['sapi']=='cli' and (work/'index.html').read_bytes()==b'valid',installed_sapi=v['dependencies']['sapi'],http_sapi=mode)
    rec(label+' baseline real update',rr['state']=='applied' and (work/'index.html').read_bytes()==b'valid')
    # Alter a reviewed plan while retaining its original digest, all data is dummy fixture.
    p=plan([change('index','replace',b'reviewed')]);p['changes'][0]['content_b64']=b64(b'different');status,body=call('execute',plan=p)
    rec(label+' F06 changed content accepted',status==200 and (work/'index.html').read_bytes()==b'different',http=status)
    # Force failure on second resource by an existing directory at fixed absent path.
    (work/'new-note.txt').mkdir();p=plan([change('index','replace',b'partial'),change('new_note','create',b'never')]);before=result('receipts')['receipts'];status,body=call('execute',plan=p);after=result('receipts')['receipts'];state=json.loads((data/'.whw-r13-state.json').read_text())
    rec(label+' F01 no durable pending intent',not state.get('pending') and not any(x.get('planId')==p['planId'] for x in after),http=status)
    rec(label+' F02 partial effect without receipt',status>=400 and (work/'index.html').read_bytes()==b'partial' and len(before)==len(after),http=status,receipt_count_before=len(before),receipt_count_after=len(after),error=body.get('error'))
    cat=result('catalog');ops=[x['id'] for x in cat['operations']];rec(label+' F07 fingerprint missing from catalog but callable',not any('fingerprint' in x for x in ops) and call('fingerprint',resource_id='index')[0]==200,operation_ids=ops)
    status,body=call('catalog',override_origin=origin+'.invalid');rec(label+' F08 nonidentical origin accepted with fixture token',status==200 and body.get('ok'),http=status)
   finally:proc.terminate();proc.wait(timeout=5)
print(json.dumps(out,indent=2));assert all(x['observed'] for x in out)
