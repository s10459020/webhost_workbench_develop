<?php
// Local disposable CLI fixture only. One fixed resource; cooperative writers only.
declare(strict_types=1);
if(PHP_SAPI!=='cli'&&!defined('WHW_HTTP_FIXTURE'))exit(1);
function require_ok($v,$m){if(!$v)throw new RuntimeException($m);}
function digest($b){return hash('sha256',$b);}
function atomic($p,$b){$t=$p.'.tmp';$f=fopen($t,'wb');require_ok($f!==false,'open');try{require_ok(fwrite($f,$b)===strlen($b)&&fflush($f)&&fsync($f),'sync');}finally{fclose($f);}require_ok(rename($t,$p),'rename');}
function stop_at($s){if(PHP_SAPI==='cli'&&getenv('PROBE_STOP')===$s){echo "STOP:$s\n";fflush(STDOUT);while(true)usleep(100000);}}
function result($a){echo json_encode(['ok'=>true]+$a,JSON_THROW_ON_ERROR);exit;}
function need($b,$e){if(!$b)throw new RuntimeException($e);}
function j($p){return json_decode(file_get_contents($p),true,16,JSON_THROW_ON_ERROR);}
function write_atomic($p,$b){$t=$p.'.tmp';$f=fopen($t,'wb');need($f!==false,'open');try{need(fwrite($f,$b)===strlen($b)&&fflush($f)&&fsync($f),'sync');}finally{fclose($f);}need(rename($t,$p),'rename');}
function out($a){echo json_encode(['ok'=>true]+$a,JSON_THROW_ON_ERROR);exit;}
function exact($a,$keys){$k=array_keys($a);sort($k);sort($keys);return $k===$keys;}
try{
$d=PHP_SAPI==='cli'?($argv[1]??''):getenv('WHW_FIXTURE');require_ok(is_dir($d)&&is_file($d.'/fixture.flag'),'fixture_only');$q=PHP_SAPI==='cli'?json_decode(stream_get_contents(STDIN,16384),true,32,JSON_THROW_ON_ERROR):$GLOBALS['whw_request'];$l=fopen($d.'/lock','c');require_ok(flock($l,LOCK_EX),'lock');$activePath=$d.'/active.json';$activeError=null;try{$active=is_file($activePath)?j($activePath):['seq'=>0,'generation'=>0,'digest'=>null,'verified'=>false,'evidence'=>[]];require_ok(is_array($active)&&is_int($active['seq']??null)&&is_int($active['generation']??null)&&array_key_exists('digest',$active)&&is_array($active['evidence']??null),'active_shape');}catch(Throwable $e){$activeError='release_state_invalid';$active=['seq'=>null,'generation'=>null,'digest'=>null,'verified'=>false,'evidence'=>[]];}$binding=hash('sha256',realpath($d).'|'.file_get_contents($d.'/fixture.flag').'|'.PHP_VERSION.'|'.hash_file('sha256',__FILE__));
$valid=function($digest)use($d){$dir=$d.'/bundles/'.$digest;need(is_string($digest)&&preg_match('/^[a-f0-9]{64}$/D',$digest),'digest');need(is_dir($dir)&&!is_link($dir),'bundle_missing');$m=j($dir.'/manifest.json');need(hash_file('sha256',$dir.'/manifest.json')===$digest,'manifest_integrity');$sig=base64_decode(file_get_contents($dir.'/signature'),true);$key=base64_decode(file_get_contents($d.'/trust.pub'),true);need(is_string($sig)&&strlen($sig)===64&&is_string($key)&&strlen($key)===32&&sodium_crypto_sign_verify_detached($sig,file_get_contents($dir.'/manifest.json'),$key),'signature');need(is_file($dir.'/adapter.php')&&!is_link($dir.'/adapter.php')&&hash_file('sha256',$dir.'/adapter.php')===$m['files']['adapter.php'],'artifact_integrity');return $dir;};

if(in_array($q['op']??'', ['catalog','install','verify','invoke'],true)){
$op=$q['op']??'';if($op==='catalog')out(['active'=>$active,'release_error'=>$activeError]);need($activeError===null,'release_state_invalid');
if($op==='install'){need(PHP_SAPI==='cli','management_only');
 need(exact($q,['op','manifest','signature','artifact']),'shape');$raw=base64_decode($q['manifest'],true);$sig=base64_decode($q['signature'],true);$code=base64_decode($q['artifact'],true);$key=base64_decode(file_get_contents($d.'/trust.pub'),true);need(is_string($raw)&&strlen($raw)<=2048&&is_string($sig)&&strlen($sig)===64&&is_string($key)&&strlen($key)===32&&sodium_crypto_sign_verify_detached($sig,$raw,$key),'signature');$m=json_decode($raw,true,16,JSON_THROW_ON_ERROR);need(exact($m,['schema','profile','seq','files'])&&$m['schema']===1&&$m['profile']==='fixture-php'&&is_int($m['seq'])&&$m['seq']>$active['seq']&&is_array($m['files'])&&exact($m['files'],['adapter.php']),'manifest');need(is_string($code)&&strlen($code)<=2048&&hash('sha256',$code)===$m['files']['adapter.php'],'artifact_integrity');
 $digest=hash('sha256',$raw);$dir=$d.'/bundles/'.$digest;if(!is_dir($d.'/bundles'))mkdir($d.'/bundles',0700);if(!is_dir($dir)){$stage=$d.'/bundles/.stage-'.bin2hex(random_bytes(12));need(mkdir($stage,0700),'stage');write_atomic($stage.'/adapter.php',$code);stop_at('partial_stage');write_atomic($stage.'/manifest.json',$raw);write_atomic($stage.'/signature',base64_encode($sig));need(rename($stage,$dir),'promote');} $valid($digest);
 stop_at('staged');$next=['seq'=>$m['seq'],'generation'=>$active['generation']+1,'digest'=>$digest,'verified'=>false,'evidence'=>[],'binding'=>$binding];write_atomic($activePath,json_encode($next,JSON_THROW_ON_ERROR));stop_at('switched');out(['active'=>$next]);
}
need($active['digest']!==null&&($active['binding']??null)===$binding,'binding');$dir=$valid($active['digest']);
// Test-only signed, locally authored adapter exports a read-only function. No user command, URL or arbitrary input.
if($op==='verify'){
 $operation=$q['operation']??'fingerprint';need(in_array($operation,['fingerprint','apply','revert'],true),'unknown_operation');require $dir.'/adapter.php';
 if($operation==='fingerprint'){need(fingerprint_fixture('abc')===digest('abc')&&fingerprint_fixture("a\0b")===digest("a\0b"),'oracle');}
 else { $probe=$d.'/.operation-probe';need(!file_exists($probe)&&!is_link($probe),'probe_busy');need(mkdir($probe,0700),'probe_create');try{atomic($probe.'/resource',"before\0");$original=file_get_contents($probe.'/resource');atomic($probe.'/resource','after');need(file_get_contents($probe.'/resource')==='after','write_oracle');if($operation==='revert'){atomic($probe.'/resource',$original);need(file_get_contents($probe.'/resource')==="before\0",'restore_oracle');}}finally{foreach(glob($probe.'/*') as $f)unlink($f);rmdir($probe);} }
 $active['evidence'][$operation]=['operation'=>$operation,'generation'=>$active['generation'],'digest'=>$active['digest'],'binding'=>$binding,'scope'=>'fixed-fixture-resource','verification'=>'isolated_component'];$active['verified']=isset($active['evidence']['fingerprint']);write_atomic($activePath,json_encode($active,JSON_THROW_ON_ERROR));out(['active'=>$active]);}
if($op==='invoke'){need(isset($active['evidence']['fingerprint'])&&($q['generation']??null)===$active['generation'],'not_verified');require $dir.'/adapter.php';out(['hash'=>fingerprint_fixture(file_get_contents($d.'/resource.txt')),'implementation'=>implementation_fixture()]);}
}
$p=$d.'/resource.txt';$j=$d.'/lineage.json';$b=file_get_contents($p);require_ok(is_string($b)&&strlen($b)<=4096,'resource');$hash=digest($b);
$s=is_file($j)?json_decode(file_get_contents($j),true,32,JSON_THROW_ON_ERROR):['seq'=>0,'head'=>0,'nodes'=>[['parent'=>null,'hash'=>$hash,'bytes'=>base64_encode($b),'kind'=>'initial']],'work'=>[],'pending'=>null];
$persist=function()use(&$s,$j){atomic($j,json_encode($s,JSON_THROW_ON_ERROR));};
$append=function($kind,$bytes,$work=null)use(&$s){$s['seq']++;$s['nodes'][]=['parent'=>$s['head'],'hash'=>digest($bytes),'bytes'=>base64_encode($bytes),'kind'=>$kind,'work'=>$work];$s['head']=$s['seq'];};
// Observe external change only outside an outstanding mutation. Same-byte unseen external ABA is not observable.
if($s['pending']===null&&$s['nodes'][$s['head']]['hash']!==$hash){$append('external_observed',$b);$persist();}elseif(!is_file($j))$persist();
$op=$q['op']??'';
if($op==='observe')result(['head'=>$s['head'],'hash'=>$hash,'pending'=>$s['pending'],'release'=>['generation'=>$active['generation'],'digest'=>$active['digest']],'release_error'=>$activeError,'nodes'=>array_map(fn($n)=>array_diff_key($n,['bytes'=>1]),$s['nodes']),'work'=>array_values($s['work'])]);
$id=$q['id']??'';require_ok(is_string($id)&&preg_match('/^[a-z0-9-]{1,40}$/D',$id),'id');
if($op==='close_unknown'){
 if(($s['work'][$id]['status']??null)==='closed_unknown'){require_ok(($s['work'][$id]['closure']??null)===[$q['head']??null,$q['observed']??null,$q['decision']??null],'closure_conflict');result(['status'=>'closed_unknown','replayed'=>true,'head'=>$s['head']]);}
 require_ok($s['pending']===$id,'not_pending');require_ok(($q['head']??null)===$s['head']&&($q['observed']??null)===$hash,'observation_changed');require_ok(($q['decision']??null)==='accept_observed_without_attribution','decision');
 $append('reconciled_observation',$b,$id);$s['work'][$id]['status']='closed_unknown';$s['work'][$id]['closure']=[$q['head'],$q['observed'],$q['decision']];$s['work'][$id]['closed_head']=$s['head'];$s['work'][$id]['observed']=$hash;$s['pending']=null;$persist();result(['status'=>'closed_unknown','head'=>$s['head']]);
}
require_ok(in_array($op,['apply','revert'],true),'operation');
require_ok(is_int($q['head']??null)&&is_string($q['before']??null),'binding');
if($op==='apply'){require_ok(is_string($q['text']??null)&&strlen($q['text'])<=1024,'text');$target=$q['text'];$source=null;}else{$source=$q['source']??null;require_ok(is_int($source)&&isset($s['nodes'][$source]),'source');$target=base64_decode($s['nodes'][$source]['bytes'],true);require_ok(digest($target)===$s['nodes'][$source]['hash'],'backup');}
require_ok(is_array($q['release']??null),'release_binding');
$identity=[$op,$q['head'],$q['before'],digest($target),$source,$q['release']];
if(isset($s['work'][$id])){require_ok($s['work'][$id]['identity']===$identity,'id_conflict');result(['status'=>$s['work'][$id]['status'],'replayed'=>true,'head'=>$s['head']]);}
require_ok($s['pending']===null,'unresolved');
require_ok($activeError===null,'release_state_invalid');require_ok($active['digest']!==null && ($active['binding']??null)===$binding && $active['verified'],'release_not_verified');
require_ok($q['release']===['generation'=>$active['generation'],'digest'=>$active['digest']],'stale_release');
foreach(['fingerprint',$op] as $required){$ev=$active['evidence'][$required]??null;require_ok($ev===['operation'=>$required,'generation'=>$active['generation'],'digest'=>$active['digest'],'binding'=>$binding,'scope'=>'fixed-fixture-resource','verification'=>'isolated_component'],'operation_not_verified');}$dir=$valid($active['digest']);require $dir.'/adapter.php';require_ok(fingerprint_fixture($b)===$hash,'fingerprint_mismatch');require_ok($q['head']===$s['head']&&$q['before']===$hash,'stale');require_ok(digest($target)!==$hash,'noop');
$s['work'][$id]=['id'=>$id,'identity'=>$identity,'status'=>'pending','release'=>$q['release']];$s['pending']=$id;$persist();stop_at('intent');require_ok(digest(file_get_contents($p))===$hash,'external_conflict');atomic($p,$target);stop_at('effect');$append($op,$target,$id);$s['work'][$id]['status']='committed';$s['work'][$id]['result_head']=$s['head'];$s['pending']=null;$persist();stop_at('receipt');result(['status'=>'committed','head'=>$s['head']]);
}catch(Throwable $e){echo json_encode(['ok'=>false,'error'=>$e instanceof RuntimeException?$e->getMessage():'fixture_error']);}
