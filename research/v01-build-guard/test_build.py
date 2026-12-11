import hashlib,json,os,pathlib,shutil,subprocess,tempfile
P=pathlib.Path(__file__).resolve().parent
A=['public/index.html','public/app.mjs','public/styles.css','public/api.php','private/native.php','tools/manage.php','release-manifest.json']
results=[]
def one(case,script):
 with tempfile.TemporaryDirectory(prefix='fixture-',dir=P) as temp:
  root=pathlib.Path(temp);src=root/'workspace';src.mkdir();outside=root/'other-fixture';outside.mkdir();shutil.copy(P/script,src/'build.mjs')
  for f in A:
   p=src/f;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(('fixture '+f).encode())
  out=src/'dist';expected=True
  if case=='direct_rebuild': pass
  elif case=='outside_workspace':out=outside/'output';expected=False
  elif case=='output_symlink':out.symlink_to(outside,target_is_directory=True);expected=False
  elif case=='parent_symlink':out.symlink_to(outside,target_is_directory=True);out=out/'nested';expected=False
  elif case=='child_symlink':out.mkdir();(out/'public').symlink_to(outside,target_is_directory=True);expected=False
  elif case=='file_symlink':(out/'public').mkdir(parents=True);(outside/'sentinel').write_text('untouched');(out/'public/index.html').symlink_to(outside/'sentinel');expected=False
  elif case=='stale_public_file':(out/'public').mkdir(parents=True);(out/'public/stale.txt').write_text('old');expected=False
  elif case=='manifest_symlink':out.mkdir();(outside/'sentinel').write_text('untouched');(out/'manifest.json').symlink_to(outside/'sentinel');expected=False
  before={str(x.relative_to(outside)):x.read_bytes().hex() for x in outside.rglob('*') if x.is_file()}
  env={**os.environ,'TMPDIR':str(root)}
  r=subprocess.run(['node',str(src/'build.mjs'),str(out)],env=env,capture_output=True,text=True)
  after={str(x.relative_to(outside)):x.read_bytes().hex() for x in outside.rglob('*') if x.is_file()}
  ok=r.returncode==0
  if case=='direct_rebuild' and ok:
   m=(out/'manifest.json').read_bytes();r2=subprocess.run(['node',str(src/'build.mjs'),str(out)],env=env,capture_output=True,text=True);manifest=json.loads(m);ok=r2.returncode==0 and m==(out/'manifest.json').read_bytes() and all(hashlib.sha256((out/f).read_bytes()).hexdigest()==manifest['assets'][f] for f in A)
  results.append(dict(script=script,case=case,expected_success=expected,actual_success=ok,other_fixture_unchanged=before==after,passed=ok==expected and before==after))
for s in ['build.mjs','candidate.mjs']:
 for case in ['direct_rebuild','outside_workspace','output_symlink','parent_symlink','child_symlink','file_symlink','stale_public_file','manifest_symlink']:one(case,s)
print(json.dumps(results,indent=2))
