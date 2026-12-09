import base64, json, os, pathlib, signal, subprocess, unittest, urllib.error, http.client, uuid
import test_small_update as helper

class TransferTests(unittest.TestCase):
 stop=helper.UpdateTests.stop
 start=helper.UpdateTests.start
 call=helper.UpdateTests.call
 def setUp(self):
  # Reuse existing independent HTTP fixture; only switch profile on fresh private storage.
  helper.UpdateTests.setUp(self);self.stop();self.env['WHW_UPDATE_MODE']='transfer';self.start()
 def ref(self,path='change.bin'):return dict(resource=helper.res(path),receipt=uuid.uuid4().hex)
 def runop(self,op,ref,**kw):
  code,v=self.call('transfers.'+op,{**ref,**kw});
  if v['ok']:helper.validate('transferResult',v['data'])
  return code,v['data'] if v['ok'] else v['error']['code']
 def begin(self,r,data,old=None):return self.runop('begin',r,before=None if old is None else helper.sha(old),after=helper.sha(data),size=len(data))
 def chunk(self,r,b,offset):return self.runop('chunk',r,offset=offset,content=base64.b64encode(b).decode())
 def upload(self,r,b,old=None):
  self.assertEqual(self.begin(r,b,old)[0],200)
  for n in range(0,len(b),8192):self.assertEqual(self.chunk(r,b[n:n+8192],n)[1]['received'],min(n+8192,len(b)))
 def test_restart_resume_and_duplicate(self):
  b=bytes(range(256))*70;r=self.ref();self.assertEqual(self.begin(r,b,self.old)[0],200);self.assertEqual(self.chunk(r,b[:8192],0)[1]['received'],8192);self.assertEqual(self.chunk(r,b[:8192],0)[1]['received'],8192);self.assertEqual(self.chunk(r,b'X'*8192,0)[1],'CHUNK_CONFLICT');self.assertEqual(self.chunk(r,b[16384:],16384)[1],'CHUNK_ORDER');self.stop();self.start();self.assertEqual(self.runop('status',r)[1]['received'],8192);self.assertEqual(self.runop('commit',r)[1],'TRANSFER_INCOMPLETE');self.assertEqual((self.ws/'change.bin').read_bytes(),self.old);self.chunk(r,b[8192:16384],8192);self.chunk(r,b[16384:],16384);self.assertEqual(self.runop('commit',r)[1]['state'],'updated');self.assertEqual((self.ws/'change.bin').read_bytes(),b);self.assertEqual(self.runop('commit',r)[1]['state'],'updated');self.stop();self.start();self.assertEqual(self.runop('recover',r)[1]['state'],'recovered');self.assertEqual((self.ws/'change.bin').read_bytes(),self.old)
 def test_one_mib_and_limit(self):
  b=bytes(range(256))*4096;r=self.ref('large.bin');self.upload(r,b);self.assertEqual(self.runop('commit',r)[0],200);self.assertEqual(helper.sha((self.ws/'large.bin').read_bytes()),helper.sha(b));self.assertEqual(self.runop('recover',r)[0],200);self.assertFalse((self.ws/'large.bin').exists());self.assertEqual(self.runop('begin',self.ref('oversize'),before=None,after=helper.sha(b),size=1048577)[0],400)
 def test_stale_and_abort(self):
  r=self.ref();self.upload(r,b'updated',self.old);(self.ws/'change.bin').write_bytes(b'external change');self.assertEqual(self.runop('commit',r)[1],'STALE_PLAN');self.assertEqual(self.runop('close',r)[1]['state'],'aborted');self.assertEqual((self.ws/'change.bin').read_bytes(),b'external change');self.assertEqual(self.runop('commit',r)[1],'TRANSFER_STATE')
 def test_hash_and_bounds(self):
  r=self.ref('new.bin');self.begin(r,b'abc');self.assertEqual(self.chunk(r,b'ab',0)[0],400);self.assertEqual(self.chunk(r,b'xyz',0)[0],200);self.assertEqual(self.runop('commit',r)[1],'INTEGRITY_FAILURE');self.assertFalse((self.ws/'new.bin').exists());self.assertEqual(self.runop('close',r)[1]['state'],'aborted');self.assertIn(self.begin(self.ref('../outside'),b'x')[0],[403,409]);self.assertIn(self.begin(self.ref('link'),b'x')[0],[403,409]);self.assertEqual(self.out.read_bytes(),b'outside')
 def test_exclusive_scope_and_finalization(self):
  r=self.ref();self.upload(r,b'updated',self.old);self.assertEqual(self.begin(self.ref(),b'other',self.old)[1],'TRANSFER_ACTIVE');self.assertEqual(self.runop('commit',r)[0],200);self.assertEqual(self.runop('close',r)[1]['state'],'finished');self.assertEqual(self.runop('recover',r)[1],'TRANSFER_STATE');q=self.ref();self.upload(q,b'other',b'updated');self.assertEqual(self.runop('commit',q)[0],200);self.assertEqual(self.runop('recover',q)[0],200);self.assertEqual((self.ws/'change.bin').read_bytes(),b'updated');self.assertEqual(self.runop('recover',r)[1],'TRANSFER_STATE')
 def test_empty_and_capacity(self):
  for i in range(8):
   r=self.ref('empty'+str(i));self.upload(r,b'');self.assertEqual(self.runop('commit',r)[0],200);self.assertEqual(self.runop('recover',r)[0],200)
  self.assertEqual(self.begin(self.ref('ninth'),b'x')[1],'RESOURCE_LIMIT')
 def test_mode_and_no_mutating_verify(self):
  self.assertFalse(any(x['id']=='resources.updateSmall' for x in self.call('operations.describe')[1]['data']['registered']));e=self.call('operations.verify',dict(operation='transfers.begin',operationVersion='1',resource=helper.res('change.bin'),condition='readonly'))[1]['data'];self.assertEqual(e['outcome'],'none');self.assertEqual(list(self.recovery.iterdir()),[]);self.assertEqual((self.ws/'change.bin').read_bytes(),self.old)
 def inject(self,point):
  # Instrumented disposable package only. Never ship a remotely triggerable crash hook.
  self.stop();p=self.pkg/'private/api.php';s=p.read_text();needle={
   'chunk':"else durableReplace($part,$b);return transferView($d,$s);",
   'prepared':"$s['state']='prepared';transferSave($d,$s);}",
   'staged':"// Test fault injection is made only in an instrumented disposable test copy, never here.",
   'published':"transferPublish($p,$s['before'],$bytes,$s['mode'],$s['receipt']);$s['state']='updated';",
   'recovery':"if(rev(transferBytes($p))!==$s['before'])fail('INTEGRITY_FAILURE',409);$s['state']='recovered';"}[point]
  self.assertEqual(s.count(needle),1);kill="if(getenv('WHW_TEST_CRASH')==='yes')posix_kill(getmypid(), SIGKILL);"
  if point=='chunk':replacement="else {durableReplace($part,$b);"+kill+"}return transferView($d,$s);"
  elif point=='prepared':replacement=needle[:-1]+kill+'}'
  elif point=='staged':replacement=needle+'\n'+kill
  elif point=='published':replacement=needle.replace("$s['state']='updated';",kill+"$s['state']='updated';")
  else:replacement=needle.replace("$s['state']='recovered';",kill+"$s['state']='recovered';")
  p.write_text(s.replace(needle,replacement));self.start()
 def crash(self,fn):
  self.stop();self.env['WHW_TEST_CRASH']='yes';self.start()
  with self.assertRaises((OSError,http.client.RemoteDisconnected,urllib.error.URLError)):fn()
  self.assertEqual(self.proc.wait(timeout=5),-signal.SIGKILL);self.proc=None;self.env.pop('WHW_TEST_CRASH');self.start()
 def test_kill_after_chunk(self):
  self.inject('chunk');r=self.ref();b=b'z'*9000;self.begin(r,b,self.old);self.crash(lambda:self.chunk(r,b[:8192],0));self.assertEqual(self.runop('status',r)[1]['received'],8192);self.chunk(r,b[8192:],8192);self.assertEqual(self.runop('commit',r)[0],200);self.assertEqual((self.ws/'change.bin').read_bytes(),b)
 def check_commit_kill(self,point,expected):
  self.inject(point);r=self.ref();b=b'z'*9000;self.upload(r,b,self.old);self.crash(lambda:self.runop('commit',r));self.assertEqual(self.runop('status',r)[1]['state'],expected);self.assertEqual((self.ws/'change.bin').read_bytes(),b if expected=='updated' else self.old);self.assertEqual(self.runop('commit',r)[1]['state'],'updated');self.assertEqual((self.ws/'change.bin').read_bytes(),b);self.assertFalse(list(self.ws.glob('.whw-stage-*')));self.assertEqual(self.runop('recover',r)[1]['state'],'recovered');self.assertEqual((self.ws/'change.bin').read_bytes(),self.old)
 def test_kill_after_prepared(self):self.check_commit_kill('prepared','prepared')
 def test_kill_after_staging(self):self.check_commit_kill('staged','prepared')
 def test_kill_after_publish(self):self.check_commit_kill('published','updated')
 def test_kill_after_recovery(self):
  self.inject('recovery');r=self.ref();self.upload(r,b'updated',self.old);self.assertEqual(self.runop('commit',r)[0],200);self.crash(lambda:self.runop('recover',r));self.assertEqual(self.runop('status',r)[1]['state'],'recovered');self.assertEqual((self.ws/'change.bin').read_bytes(),self.old);self.assertEqual(self.runop('recover',r)[0],200)
 def test_large_replace_and_scope_isolation(self):
  old=b'old\x00'*30000;new=b'new\xff'*40000;(self.ws/'change.bin').write_bytes(old);r=self.ref();self.upload(r,new,old);self.assertEqual(self.runop('commit',r)[0],200);self.assertEqual((self.ws/'change.bin').read_bytes(),new);self.assertEqual(self.runop('recover',r)[0],200);self.assertEqual((self.ws/'change.bin').read_bytes(),old);self.assertEqual((self.ws/'same.txt').read_bytes(),b'same');self.assertEqual((self.ws/'remote-only.txt').read_bytes(),b'remote')
 def test_begin_retry_and_case_reservation(self):
  r=self.ref('New.bin');self.assertEqual(self.begin(r,b'x')[0],200);self.assertEqual(self.begin(r,b'x')[0],200);self.assertEqual(self.begin(r,b'y')[1],'RECEIPT_EXISTS');self.assertEqual(self.begin(self.ref('new.bin'),b'x')[1],'TRANSFER_ACTIVE')
 def test_status_detects_external_change(self):
  r=self.ref();self.upload(r,b'updated',self.old);self.assertEqual(self.runop('commit',r)[0],200);(self.ws/'change.bin').write_bytes(b'changed');self.assertEqual(self.runop('status',r)[1],'RECOVERY_CONFLICT');self.assertEqual(self.runop('commit',r)[1],'RECOVERY_CONFLICT');self.assertEqual(self.runop('recover',r)[1],'RECOVERY_CONFLICT')
 def test_shared_client_plan_and_reconnect(self):
  r=subprocess.run(['node',str(helper.ROOT/'tests/real_transfer.mjs'),self.url],capture_output=True,text=True,timeout=30);self.assertEqual(r.returncode,0,r.stderr);print(r.stdout.strip());self.assertEqual((self.ws/'change.bin').read_bytes(),self.old);self.assertFalse((self.ws/'added.bin').exists())
 def test_kill_before_part_publish(self):
  self.stop();p=self.pkg/'private/api.php';s=p.read_text();needle="if(!@rename($tmp,$file))fail('TEMPORARY_FAILURE',503);";self.assertEqual(s.count(needle),1);p.write_text(s.replace(needle,"if(getenv('WHW_TEST_CRASH')==='yes'&&str_ends_with($file,'/part-0'))posix_kill(getmypid(), SIGKILL);\n "+needle));self.start();r=self.ref();b=b'z'*9000;self.begin(r,b,self.old);self.crash(lambda:self.chunk(r,b[:8192],0));self.assertEqual(self.runop('status',r)[1]['received'],0);self.assertEqual((self.ws/'change.bin').read_bytes(),self.old);self.chunk(r,b[:8192],0);self.chunk(r,b[8192:],8192);self.assertEqual(self.runop('commit',r)[0],200);self.assertEqual((self.ws/'change.bin').read_bytes(),b)
 def test_shared_transfer_workbench(self):
  r=subprocess.run(['node',str(helper.ROOT/'tests/real_transfer_workbench.mjs'),self.url],capture_output=True,text=True,timeout=30);self.assertEqual(r.returncode,0,r.stderr);print(r.stdout.strip());self.assertEqual((self.ws/'change.bin').read_bytes(),self.old);self.assertFalse((self.ws/'added.bin').exists());self.assertEqual((self.ws/'same.txt').read_bytes(),b'same');self.assertEqual((self.ws/'remote-only.txt').read_bytes(),b'remote')
 def test_shared_efficiency_context_scoped_recheck(self):
  r=subprocess.run(['node',str(helper.ROOT/'tests/real_efficiency.mjs'),self.url,str(self.ws)],capture_output=True,text=True,timeout=30);self.assertEqual(r.returncode,0,r.stderr);print(r.stdout.strip());self.assertEqual((self.ws/'change.bin').read_bytes(),self.old);self.assertFalse((self.ws/'new.bin').exists())
