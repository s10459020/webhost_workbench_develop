<?php
declare(strict_types=1);
// Private handler, called only by the isolated loopback router.
if (!defined('WHW_ROUTED')) {http_response_code(403); exit;}
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store');header('X-Content-Type-Options: nosniff');
final class Fault extends RuntimeException {public function __construct(public string $kind,public int $status){parent::__construct($kind);}}
function fail(string $code,int $status):never{throw new Fault($code,$status);}
function check(bool $ok):void{if(!$ok)fail('INVALID_INPUT',400);}
function obj(mixed $v,array $keys):void{check($v instanceof stdClass);$a=array_keys(get_object_vars($v));sort($a);sort($keys);check($a===$keys);}
function str(mixed $s):bool{return is_string($s)&&strlen($s)>0&&strlen($s)<=256;}
function resource(mixed $r):void{obj($r,['source','relativeId']);check($r->source==='workspace'&&str($r->relativeId));}
function safePath(object $r):string{
 resource($r);$id=$r->relativeId;$p=$GLOBALS['root'];
 if($id==='.')return $p;
 foreach(explode('/',$id) as $part){if(!preg_match('/\A[A-Za-z0-9_. -]{1,128}\z/D',$part)||$part==='.'||$part==='..'||str_starts_with($part,'.whw-stage-'))fail('ACCESS_RESTRICTED',403);$p.=DIRECTORY_SEPARATOR.$part;if(is_link($p))fail('ACCESS_RESTRICTED',403);}
 $real=realpath($p);if($real===false)fail('RESOURCE_NOT_FOUND',404);
 if(!str_starts_with($real,$GLOBALS['root'].DIRECTORY_SEPARATOR))fail('ACCESS_RESTRICTED',403);return $real;
}
function observation(string $item):array{
 [$kind,$value,$reason]=match($item){
 'runtime'=>['observed','PHP','PHP runtime'], 'runtime.version'=>['observed',PHP_VERSION,'PHP_VERSION'], 'runtime.sapi'=>['observed',PHP_SAPI,'PHP_SAPI'], 'runtime.arch'=>['observed',php_uname('m'),'Runtime machine architecture'], 'os'=>['observed',PHP_OS_FAMILY,'PHP_OS_FAMILY'], 'memory.limit'=>['observed',ini_get('memory_limit'),'PHP configuration'], 'execution.seconds'=>['observed',ini_get('max_execution_time'),'PHP configuration'], 'workspace.source'=>['configured','workspace','Configured resource scope'], 'workspace.readable'=>['observed',is_readable($GLOBALS['root']),'Workspace root readability; not a resource-specific verdict'], 'workspace.freeBytes'=>(function_exists('disk_free_space')&&($free=@disk_free_space($GLOBALS['root']))!==false)?['observed',$free,'Filesystem free bytes, not account quota']:['unknown',null,'Free space not observed'], 'workspace.quota'=>['unknown',null,'No hosting quota source'], 'product.transferBytes'=>['configured',1048576,'Bounded transfer profile limit'], 'product.transferChunkBytes'=>['configured',8192,'Durable transfer part limit'], 'product.transferBatchBytes'=>['configured',65536,'Candidate binary batch limit'], 'product.transferRawFrameBytes'=>['configured',131072,'Maximum binary frame raw bytes when registered'], 'product.hashBytes'=>['configured',1048576,'Per-resource fingerprint limit'], 'product.textBytes'=>['configured',65536,'Product limit'], 'product.listEntries'=>['configured',200,'Entries per page'], 'product.listScanEntries'=>['configured',2000,'Directory scan limit; overflow has no continuation'], default=>['unknown',null,'No supported observation for this item']};
 return ['item'=>$item,'kind'=>$kind,'source'=>'php-adapter','context'=>$GLOBALS['context'],'observedAt'=>gmdate('c'),'reason'=>$reason,'value'=>$value];
}
function nativeSupport(string $op):string{
 $required=match($op){'transfers.begin','transfers.chunk','transfers.chunkBatch','transfers.status','transfers.commit','transfers.recover','transfers.close'=>['mkdir','rename','hash_file','hash','fopen','fread','fwrite','fclose','fsync','fflush','stream_get_contents','file_get_contents','link','unlink','chmod','fileperms','opendir','readdir','closedir','realpath','is_link','is_file'], 'resources.updateSmall','resources.recoverSmall'=>['realpath','is_link','is_file','fopen','fread','fwrite','fclose','hash','hash_file','rename','link','unlink','tempnam','chmod','fsync','file_get_contents','stream_get_contents','opendir','readdir','closedir','fileperms','fflush','fstat'], 'resources.fingerprint'=>['realpath','is_link','is_file','fopen','fread','feof','fclose','hash_init','hash_update','hash_final','fstat'], 'resources.readText'=>['realpath','is_link','is_file','fopen','stream_get_contents','fclose','hash','preg_match'], 'resources.enumerate'=>['realpath','is_link','is_dir','is_file','opendir','readdir','closedir','preg_match','hash','fileinode'],default=>[]};
 foreach($required as $f)if(!function_exists($f))return 'unsupported';return 'supported';
}
function enabled(string $op):bool{if(transferOp($op))return isset($GLOBALS['recovery'])&&getenv('WHW_UPDATE_MODE')==='transfer';if(in_array($op,['resources.updateSmall','resources.recoverSmall'],true))return isset($GLOBALS['recovery'])&&getenv('WHW_UPDATE_MODE')==='isolated';return ($op!=='resources.readText'||getenv('WHW_TEXT_ADAPTER')!=='disabled')&&($op!=='resources.fingerprint'||getenv('WHW_HASH_ADAPTER')!=='disabled');}
function readText(object $r):array{
 $p=safePath($r);if(!is_file($p))fail('INVALID_INPUT',400);$f=@fopen($p,'rb');if(!$f)fail('ACCESS_RESTRICTED',403);try{$s=stream_get_contents($f,65537);if($s===false)fail('TEMPORARY_FAILURE',503);}finally{fclose($f);}
 if(strlen($s)>65536)fail('RESOURCE_LIMIT',413);if(!preg_match('//u',$s)||str_contains($s,"\0"))fail('UNSUPPORTED_CONTENT',422);return ['resource'=>$r,'revision'=>hash('sha256',$s),'text'=>$s];
}
// Hash raw bytes in place, with a strict per-resource read cap. No content in response.
function fingerprint(object $r):array{
 $p=safePath($r);if(!is_file($p))fail('INVALID_INPUT',400);
 $f=@fopen($p,'rb');if(!$f)fail('ACCESS_RESTRICTED',403);
 try{$before=fstat($f);if(!$before||$before['size']>1048576)fail('RESOURCE_LIMIT',413);$h=hash_init('sha256');$n=0;
 while(!feof($f)){$chunk=fread($f,min(65536,1048577-$n));if($chunk===false||($chunk===''&&!feof($f)))fail('TEMPORARY_FAILURE',503);$n+=strlen($chunk);if($n>1048576)fail('RESOURCE_LIMIT',413);hash_update($h,$chunk);}
 $after=fstat($f);if(!$after||$n!==$before['size']||$n!==$after['size']||$before['mtime']!==$after['mtime']||$before['ctime']!==$after['ctime'])fail('TEMPORARY_FAILURE',503);
 return ['resource'=>$r,'revision'=>hash_final($h),'size'=>$n,'reason'=>'HASHED'];}finally{fclose($f);}
}
function fingerprints(object $in):array{
 obj($in,['resources']);check(is_array($in->resources)&&count($in->resources)>=1&&count($in->resources)<=16);$seen=[];
 foreach($in->resources as $r){resource($r);check(!isset($seen[$r->relativeId]));$seen[$r->relativeId]=true;}
 $out=[];foreach($in->resources as $r){try{$out[]=fingerprint($r);}catch(Fault $e){$out[]=['resource'=>$r,'revision'=>null,'size'=>null,'reason'=>$e->kind];}}return ['items'=>$out];
}
// Directory names/types only: deterministic pages of a bounded non-atomic observation.
function enumerate(object $r,?string $cursor=null):array{
 $p=safePath($r);if(!is_dir($p))fail('INVALID_INPUT',400);$h=@opendir($p);if(!$h)fail('ACCESS_RESTRICTED',403);$entries=[];$complete=true;$overflow=false;$count=0;
 try{while(($n=readdir($h))!==false){if($n==='.'||$n==='..'||str_starts_with($n,'.whw-stage-'))continue;if(++$count>2000){$complete=false;$overflow=true;break;}if(!preg_match('/\A[A-Za-z0-9_. -]{1,128}\z/D',$n)){$complete=false;continue;}$id=($r->relativeId==='.'?'':$r->relativeId.'/').$n;if(strlen($id)>256){$complete=false;continue;}$file=$p.DIRECTORY_SEPARATOR.$n;$kind=is_link($file)?'other':(is_dir($file)?'directory':(is_file($file)?'file':'other'));$entries[]=['resource'=>['source'=>'workspace','relativeId'=>$id],'kind'=>$kind,'revision'=>null];}}finally{closedir($h);}
 usort($entries,fn($a,$b)=>strcmp($a['resource']['relativeId'],$b['resource']['relativeId']));
 $stamp=hash('sha256',serialize([$GLOBALS['context'],$r->relativeId,fileinode($p),$entries,$complete]));$offset=0;
 if($cursor!==null){if(!preg_match('/\A([a-f0-9]{64}):([0-9]{1,4})\z/D',$cursor,$m))fail('INVALID_INPUT',400);$offset=(int)$m[2];if($overflow||$m[1]!==$stamp)fail('LIST_CHANGED',409);if($offset<200||$offset%200!==0||$offset>=count($entries))fail('INVALID_INPUT',400);}
 $page=array_slice($entries,$offset,200);$next=$offset+count($page);$more=$next<count($entries);
 return ['source'=>'workspace','context'=>$GLOBALS['context'],'complete'=>$complete&&!$more,'entries'=>$page,'continuation'=>$more&&!$overflow?$stamp.':'.$next:null];
}
// Experimental single-file write profile. Only for an explicitly selected, trusted
// Linux loopback workspace without concurrent writers. Receipt is not authorization.
function revision(mixed $v):bool{return is_string($v)&&preg_match('/\A[a-f0-9]{64}\z/D',$v)===1;}
function receiptPath(mixed $id):string{check(is_string($id)&&preg_match('/\A[a-f0-9]{32}\z/D',$id)===1);return $GLOBALS['recovery'].'/'.$id.'.json';}
function updatePath(object $r):string{
 resource($r);$id=$r->relativeId;if($id==='.')fail('ACCESS_RESTRICTED',403);
 $parts=explode('/',$id);foreach($parts as $part){if(!preg_match('/\A[A-Za-z0-9_. -]{1,128}\z/D',$part)||$part==='.'||$part==='..'||str_starts_with($part,'.whw-stage-'))fail('ACCESS_RESTRICTED',403);}
 $name=array_pop($parts);$dir=safePath((object)['source'=>'workspace','relativeId'=>$parts?implode('/',$parts):'.']);if(!is_dir($dir))fail('INVALID_INPUT',400);
 $p=$dir.DIRECTORY_SEPARATOR.$name;clearstatcache(true,$p);if(is_link($p)||file_exists($p)&&!is_file($p))fail('ACCESS_RESTRICTED',403);
 // Conservative case-fold collision check, including existing siblings.
 $h=@opendir($dir);if(!$h)fail('ACCESS_RESTRICTED',403);try{$n=0;while(($entry=readdir($h))!==false){if(++$n>202)fail('RESOURCE_LIMIT',413);if($entry!==$name&&strcasecmp($entry,$name)===0)fail('RESOURCE_CONFLICT',409);}}finally{closedir($h);}return $p;
}
function smallBytes(string $p):?string{
 clearstatcache(true,$p);if(is_link($p))fail('ACCESS_RESTRICTED',403);if(!file_exists($p))return null;if(!is_file($p))fail('ACCESS_RESTRICTED',403);
 $f=@fopen($p,'rb');if(!$f)fail('ACCESS_RESTRICTED',403);try{$v=stream_get_contents($f,8193);if($v===false)fail('TEMPORARY_FAILURE',503);if(strlen($v)>8192)fail('RESOURCE_LIMIT',413);return $v;}finally{fclose($f);}
}
function rev(?string $bytes):?string{return $bytes===null?null:hash('sha256',$bytes);}
function writeFully($f,string $bytes):void{for($n=0;$n<strlen($bytes);){$w=fwrite($f,substr($bytes,$n));if($w===false||$w===0)fail('TEMPORARY_FAILURE',503);$n+=$w;}if(!fflush($f)||!fsync($f))fail('TEMPORARY_FAILURE',503);}
function commitSmall(string $p,?string $before,string $bytes,int $mode):void{
 $temp=@tempnam(dirname($p),'.whw-stage-');if($temp===false||dirname($temp)!==dirname($p)){if(is_string($temp))@unlink($temp);fail('TEMPORARY_FAILURE',503);}
 try{$f=@fopen($temp,'wb');if(!$f)fail('TEMPORARY_FAILURE',503);try{writeFully($f,$bytes);}finally{fclose($f);}if(!chmod($temp,$mode&0777)||hash_file('sha256',$temp)!==rev($bytes))fail('INTEGRITY_FAILURE',409);
  if(rev(smallBytes($p))!==$before)fail('STALE_PLAN',409);
  // Link publishes a new file without overwriting; rename replaces on this Linux profile.
  if($before===null){if(!@link($temp,$p))fail('TEMPORARY_FAILURE',503);}elseif(!@rename($temp,$p))fail('TEMPORARY_FAILURE',503);
 }finally{if(is_file($temp))@unlink($temp);}
 if(rev(smallBytes($p))!==rev($bytes))fail('INTEGRITY_FAILURE',409);
}
function updateSmall(object $in):array{
 obj($in,['resource','receipt','before','after','content']);resource($in->resource);$journal=receiptPath($in->receipt);
 check(($in->before===null||revision($in->before))&&revision($in->after)&&$in->before!==$in->after&&is_string($in->content)&&strlen($in->content)<=10924);
 $bytes=base64_decode($in->content,true);if($bytes===false||base64_encode($bytes)!==$in->content||strlen($bytes)>8192)fail('INVALID_INPUT',400);if(rev($bytes)!==$in->after)fail('INTEGRITY_FAILURE',409);
 $p=updatePath($in->resource);$old=smallBytes($p);if(rev($old)!==$in->before)fail('STALE_PLAN',409);
 $mode=$old===null?0600:(fileperms($p)&0777);
 // Journal precedes mutation. A known receipt permits recovery even if the HTTP reply is lost.
 $entry=['context'=>$GLOBALS['context'],'resource'=>$in->resource,'before'=>$in->before,'after'=>$in->after,'backup'=>$old===null?null:base64_encode($old),'mode'=>$mode];
 $f=@fopen($journal,'xb');if(!$f)fail('RECEIPT_EXISTS',409);try{if(!chmod($journal,0600))fail('TEMPORARY_FAILURE',503);writeFully($f,json_encode($entry,JSON_THROW_ON_ERROR));}finally{fclose($f);}
 commitSmall($p,$in->before,$bytes,$mode);
 return ['resource'=>$in->resource,'receipt'=>$in->receipt,'revision'=>$in->after,'state'=>'updated'];
}
function recoverSmall(object $in):array{
 obj($in,['resource','receipt']);resource($in->resource);$journal=receiptPath($in->receipt);if(is_link($journal)||!is_file($journal))fail('RESOURCE_NOT_FOUND',404);
 $raw=file_get_contents($journal,false,null,0,16385);if($raw===false||strlen($raw)>16384)fail('INTEGRITY_FAILURE',409);
 try{$entry=json_decode($raw,true,16,JSON_THROW_ON_ERROR);}catch(Throwable){fail('INTEGRITY_FAILURE',409);}
 if(!is_array($entry)||($entry['context']??null)!==$GLOBALS['context']||($entry['resource']['source']??null)!==$in->resource->source||($entry['resource']['relativeId']??null)!==$in->resource->relativeId)fail('RECOVERY_MISMATCH',409);
 if(!array_key_exists('before',$entry)||!array_key_exists('backup',$entry)||!revision($entry['after']??null)||!is_int($entry['mode']??null))fail('INTEGRITY_FAILURE',409);
 $old=$entry['backup']===null?null:base64_decode($entry['backup'],true);if($old===false||rev($old)!==$entry['before'])fail('INTEGRITY_FAILURE',409);
 $p=updatePath($in->resource);$current=rev(smallBytes($p));$done=$journal.'.done';if(is_link($done))fail('INTEGRITY_FAILURE',409);if(is_file($done)&&$current!==$entry['before'])fail('RECOVERY_CONFLICT',409);if($current!==$entry['before']){
  if($current!==$entry['after'])fail('RECOVERY_CONFLICT',409);
  if($old===null){if(!@unlink($p))fail('TEMPORARY_FAILURE',503);}else commitSmall($p,$current,$old,$entry['mode']);
 }
 if(rev(smallBytes($p))!==$entry['before'])fail('INTEGRITY_FAILURE',409);
 if(!is_file($done)){$f=@fopen($done,'xb');if(!$f)fail('TEMPORARY_FAILURE',503);try{writeFully($f,'recovered');}finally{fclose($f);}}
 return ['resource'=>$in->resource,'receipt'=>$in->receipt,'revision'=>$entry['before'],'state'=>'recovered'];
}

// Bounded, restartable isolated transfer. No concurrent/untrusted writers.
const TRANSFER_LIMIT=1048576; const CHUNK_LIMIT=8192; const SESSION_LIMIT=8;
function transferOp(string $op):bool{return in_array($op,['transfers.begin','transfers.chunk','transfers.chunkBatch','transfers.status','transfers.commit','transfers.recover','transfers.close'],true);}
function transferDir(mixed $id):string{check(is_string($id)&&preg_match('/\A[a-f0-9]{32}\z/D',$id)===1);return $GLOBALS['recovery'].'/transfer-'.$id;}
function transferBytes(string $p):?string{
 clearstatcache(true,$p);if(is_link($p))fail('ACCESS_RESTRICTED',403);if(!file_exists($p))return null;if(!is_file($p))fail('ACCESS_RESTRICTED',403);
 $f=@fopen($p,'rb');if(!$f)fail('ACCESS_RESTRICTED',403);try{$b=stream_get_contents($f,TRANSFER_LIMIT+1);if($b===false)fail('TEMPORARY_FAILURE',503);if(strlen($b)>TRANSFER_LIMIT)fail('RESOURCE_LIMIT',413);return $b;}finally{fclose($f);}
}
function durableReplace(string $file,string $bytes):void{
 $tmp=$file.'.tmp';if(is_link($tmp)||is_link($file))fail('INTEGRITY_FAILURE',409);
 $f=@fopen($tmp,'wb');if(!$f)fail('TEMPORARY_FAILURE',503);try{if(!chmod($tmp,0600))fail('TEMPORARY_FAILURE',503);writeFully($f,$bytes);}finally{fclose($f);}
 if(!@rename($tmp,$file))fail('TEMPORARY_FAILURE',503);
}
function transferSave(string $dir,array $s):void{durableReplace($dir.'/state.json',json_encode($s,JSON_THROW_ON_ERROR));}
function transferLoad(string $dir):array{
 if(is_link($dir)||!is_dir($dir))fail('RESOURCE_NOT_FOUND',404);$p=$dir.'/state.json';if(is_link($p)||!is_file($p))fail('INTEGRITY_FAILURE',409);
 try{$s=json_decode(file_get_contents($p,false,null,0,4096),true,16,JSON_THROW_ON_ERROR);}catch(Throwable){fail('INTEGRITY_FAILURE',409);}
 if(!is_array($s)||($s['context']??null)!==$GLOBALS['context'])fail('RECOVERY_MISMATCH',409);
 if(!isset($s['resource']['relativeId'],$s['receipt'],$s['size'],$s['state'],$s['mode'])||($s['resource']['source']??null)!=='workspace'||!str($s['resource']['relativeId'])||!is_string($s['receipt'])||basename($dir)!=='transfer-'.$s['receipt']||!array_key_exists('before',$s)||($s['before']!==null&&!revision($s['before']))||!revision($s['after']??null)||$s['before']===$s['after']||!is_int($s['size'])||$s['size']<0||$s['size']>TRANSFER_LIMIT||!is_int($s['mode'])||!in_array($s['state'],['receiving','prepared','updated','recovering','recovered','aborted','finished'],true))fail('INTEGRITY_FAILURE',409);
 return $s;
}
function transferSessions():array{
 if(!isset($GLOBALS['recovery']))return []; $dirs=[];$h=@opendir($GLOBALS['recovery']);if(!$h)fail('CONFIGURATION_INVALID',503);try{while(($n=readdir($h))!==false){if(in_array($n,['.','..','.transfer-init'],true))continue;if(!preg_match('/\Atransfer-[a-f0-9]{32}\z/D',$n))fail('CONFIGURATION_INVALID',503);$dirs[]=$GLOBALS['recovery'].'/'.$n;if(count($dirs)>SESSION_LIMIT)fail('RESOURCE_LIMIT',413);}}finally{closedir($h);}return $dirs;
}
function reservedResource(object $r,?string $except=null):void{
 foreach(transferSessions() as $d){if($d===$except)continue;$s=transferLoad($d);if(strcasecmp($s['resource']['relativeId'],$r->relativeId)===0&&!in_array($s['state'],['recovered','aborted','finished'],true))fail('TRANSFER_ACTIVE',409);}
}
function transferStage(string $target,string $id):string{return dirname($target).'/.whw-stage-'.$id;}
function transferCleanup(string $target,string $id):void{$p=transferStage($target,$id);if(is_link($p))fail('INTEGRITY_FAILURE',409);if(file_exists($p)&&(!is_file($p)||!@unlink($p)))fail('TEMPORARY_FAILURE',503);}
function transferPublish(string $p,?string $before,string $bytes,int $mode,string $id):void{
 $stage=transferStage($p,$id);transferCleanup($p,$id);$f=@fopen($stage,'xb');if(!$f)fail('TEMPORARY_FAILURE',503);
 try{writeFully($f,$bytes);}finally{fclose($f);}if(!chmod($stage,$mode&0777)||hash_file('sha256',$stage)!==rev($bytes))fail('INTEGRITY_FAILURE',409);
 // Test fault injection is made only in an instrumented disposable test copy, never here.
 if(rev(transferBytes($p))!==$before)fail('STALE_PLAN',409);
 if($before===null){if(!@link($stage,$p))fail('TEMPORARY_FAILURE',503);}elseif(!@rename($stage,$p))fail('TEMPORARY_FAILURE',503);
 transferCleanup($p,$id);if(rev(transferBytes($p))!==rev($bytes))fail('INTEGRITY_FAILURE',409);
}
function transferParts(string $dir,array $s,bool $join=false):array{
 $n=0;$bytes='';while($n<$s['size']){$p=$dir.'/part-'.$n;if(!file_exists($p))break;if(is_link($p)||!is_file($p))fail('INTEGRITY_FAILURE',409);$len=min(CHUNK_LIMIT,$s['size']-$n);clearstatcache(true,$p);if(filesize($p)!==$len)fail('INTEGRITY_FAILURE',409);if($join){$b=file_get_contents($p,false,null,0,CHUNK_LIMIT+1);if($b===false||strlen($b)!==$len)fail('INTEGRITY_FAILURE',409);$bytes.=$b;}$n+=$len;}
 return [$n,$bytes];
}
function transferView(string $dir,array $s):array{
 [$n]=transferParts($dir,$s);return ['resource'=>$s['resource'],'receipt'=>$s['receipt'],'state'=>$s['state'],'received'=>$n,'size'=>$s['size'],'revision'=>in_array($s['state'],['updated','finished'],true)?$s['after']:($s['state']==='recovered'?$s['before']:null)];
}
function transferReconcile(string $dir,array $s,string $p):array{
 // Only known journal phases can explain a published target. Any other hash conflicts.
 if($s['state']==='updated'&&rev(transferBytes($p))!==$s['after'])fail('RECOVERY_CONFLICT',409);if(!in_array($s['state'],['prepared','recovering'],true))return $s;
 $current=rev(transferBytes($p));$before=$s['before'];$after=$s['after'];
 if($current!==$before&&$current!==$after)fail('RECOVERY_CONFLICT',409);
 if($s['state']==='prepared'&&$current===$after){transferCleanup($p,$s['receipt']);$s['state']='updated';transferSave($dir,$s);}
 if($s['state']==='recovering'&&$current===$before){transferCleanup($p,$s['receipt']);$s['state']='recovered';transferSave($dir,$s);}
 return $s;
}
function transferBatchInput(object $in,string $raw):array{
 obj($in,['resource','receipt','before','after','size','offset','parts']);resource($in->resource);
 check(($in->before===null||revision($in->before))&&revision($in->after)&&is_int($in->size)&&$in->size>=0&&$in->size<=TRANSFER_LIMIT&&is_int($in->offset)&&$in->offset>=0&&$in->offset<$in->size&&$in->offset%CHUNK_LIMIT===0&&is_array($in->parts)&&count($in->parts)>=1&&count($in->parts)<=16&&strlen($raw)<=131072);
 $parts=[];$cursor=$in->offset;$rawOffset=0;
 foreach($in->parts as $part){obj($part,['offset','size','sha256']);check(is_int($part->offset)&&$part->offset===$cursor&&is_int($part->size)&&$part->size===min(CHUNK_LIMIT,$in->size-$part->offset)&&$part->size>0&&revision($part->sha256));$bytes=substr($raw,$rawOffset,$part->size);check(strlen($bytes)===$part->size&&hash('sha256',$bytes)===$part->sha256);$parts[]=['offset'=>$part->offset,'size'=>$part->size,'bytes'=>$bytes];$cursor+=$part->size;$rawOffset+=$part->size;}
 check($rawOffset===strlen($raw));return $parts;
}
function transferBegin(object $in):array{
 obj($in,['resource','receipt','before','after','size']);resource($in->resource);$d=transferDir($in->receipt);check(($in->before===null||revision($in->before))&&revision($in->after)&&$in->before!==$in->after&&is_int($in->size)&&$in->size>=0&&$in->size<=TRANSFER_LIMIT);
 if(is_dir($d)){ $s=transferLoad($d);if($s['resource']['relativeId']!==$in->resource->relativeId||$s['before']!==$in->before||$s['after']!==$in->after||$s['size']!==$in->size)fail('RECEIPT_EXISTS',409);return transferView($d,$s);}
 if(count(transferSessions())>=SESSION_LIMIT)fail('RESOURCE_LIMIT',413);reservedResource($in->resource);$p=updatePath($in->resource);if(file_exists(transferStage($p,$in->receipt))||is_link(transferStage($p,$in->receipt)))fail('RESOURCE_CONFLICT',409);
 if(rev(transferBytes($p))!==$in->before)fail('STALE_PLAN',409);
 $s=['context'=>$GLOBALS['context'],'resource'=>(array)$in->resource,'receipt'=>$in->receipt,'before'=>$in->before,'after'=>$in->after,'size'=>$in->size,'state'=>'receiving','mode'=>0600];
 // Prepare directory and journal privately; publish complete directory in one rename.
 $tmp=$GLOBALS['recovery'].'/.transfer-init';if(is_link($tmp))fail('INTEGRITY_FAILURE',409);if(!is_dir($tmp)&&!@mkdir($tmp,0700))fail('TEMPORARY_FAILURE',503);transferSave($tmp,$s);if(!@rename($tmp,$d))fail('TEMPORARY_FAILURE',503);return transferView($d,$s);
}
function transferAction(string $op,object $in,?string $raw=null):array{
 obj($in,$op==='transfers.chunk'?['resource','receipt','offset','content']:($op==='transfers.chunkBatch'?['resource','receipt','before','after','size','offset','parts']:['resource','receipt']));resource($in->resource);$d=transferDir($in->receipt);$s=transferLoad($d);if($s['resource']['relativeId']!==$in->resource->relativeId)fail('RECOVERY_MISMATCH',409);
 $p=updatePath($in->resource);$s=transferReconcile($d,$s,$p);
 if($op==='transfers.status')return transferView($d,$s);
 if($op==='transfers.chunkBatch'){
  if($s['state']!=='receiving')fail('TRANSFER_STATE',409);if($s['before']!==$in->before||$s['after']!==$in->after||$s['size']!==$in->size)fail('RECOVERY_MISMATCH',409);$parts=transferBatchInput($in,$raw??'');[$prefix]=transferParts($d,$s);$append=[];$cursor=$prefix;
  // Validate every overlapping part before appending any new durable part.
  foreach($parts as $part){$end=$part['offset']+$part['size'];if($part['offset']<$prefix){if($end>$prefix||!is_file($d.'/part-'.$part['offset'])||file_get_contents($d.'/part-'.$part['offset'])!==$part['bytes'])fail('CHUNK_CONFLICT',409);}elseif($part['offset']===$cursor){$append[]=$part;$cursor=$end;}else fail('CHUNK_ORDER',409);}
  foreach($append as $part)durableReplace($d.'/part-'.$part['offset'],$part['bytes']);return transferView($d,$s);
 }
 if($op==='transfers.chunk'){
  if($s['state']!=='receiving')fail('TRANSFER_STATE',409);check(is_int($in->offset)&&$in->offset>=0&&$in->offset<$s['size']&&$in->offset%CHUNK_LIMIT===0&&is_string($in->content)&&strlen($in->content)<=10924);
  $b=base64_decode($in->content,true);check($b!==false&&base64_encode($b)===$in->content&&strlen($b)===min(CHUNK_LIMIT,$s['size']-$in->offset));[$n]=transferParts($d,$s);$part=$d.'/part-'.$in->offset;
  if($in->offset<$n){if(file_get_contents($part)!==$b)fail('CHUNK_CONFLICT',409);}elseif($in->offset!==$n)fail('CHUNK_ORDER',409);else durableReplace($part,$b);return transferView($d,$s);
 }
 if($op==='transfers.commit'){
  if($s['state']==='updated')return transferView($d,$s);if(!in_array($s['state'],['receiving','prepared'],true))fail('TRANSFER_STATE',409);
  [$n,$bytes]=transferParts($d,$s,true);if($n!==$s['size'])fail('TRANSFER_INCOMPLETE',409);if(rev($bytes)!==$s['after'])fail('INTEGRITY_FAILURE',409);
  $old=transferBytes($p);if(rev($old)!==$s['before'])fail('STALE_PLAN',409);
  if($s['state']==='receiving'){$s['mode']=$old===null?0600:fileperms($p)&0777;if($old!==null)durableReplace($d.'/backup',$old);$s['state']='prepared';transferSave($d,$s);}
  if($s['before']!==null&&rev(transferBytes($d.'/backup'))!==$s['before'])fail('INTEGRITY_FAILURE',409);
  transferPublish($p,$s['before'],$bytes,$s['mode'],$s['receipt']);$s['state']='updated';transferSave($d,$s);return transferView($d,$s);
 }
 if($op==='transfers.recover'){
  if($s['state']==='recovered'){if(rev(transferBytes($p))!==$s['before'])fail('RECOVERY_CONFLICT',409);return transferView($d,$s);}
  if(!in_array($s['state'],['updated','recovering'],true))fail('TRANSFER_STATE',409);
  if(rev(transferBytes($p))!==$s['after'])fail('RECOVERY_CONFLICT',409);
  $old=$s['before']===null?null:transferBytes($d.'/backup');if(rev($old)!==$s['before'])fail('INTEGRITY_FAILURE',409);
  $s['state']='recovering';transferSave($d,$s);if($old===null){if(!@unlink($p))fail('TEMPORARY_FAILURE',503);}else transferPublish($p,$s['after'],$old,$s['mode'],$s['receipt']);
  if(rev(transferBytes($p))!==$s['before'])fail('INTEGRITY_FAILURE',409);$s['state']='recovered';transferSave($d,$s);return transferView($d,$s);
 }
 if($op==='transfers.close'){
  if($s['state']==='receiving'||$s['state']==='prepared'){if($s['state']==='prepared'&&rev(transferBytes($p))!==$s['before'])fail('RECOVERY_CONFLICT',409);transferCleanup($p,$s['receipt']);$s['state']='aborted';}
  elseif($s['state']==='updated'){$s['state']='finished';}elseif(!in_array($s['state'],['aborted','finished','recovered'],true))fail('TRANSFER_STATE',409);
  // Retain bounded journal/parts until operator intentionally removes retired sessions while stopped.
  transferSave($d,$s);return transferView($d,$s);
 }
 fail('OPERATION_NOT_IMPLEMENTED',501);
}

function dispatch(string $op,object $in,?string $raw=null):array{
 if(!enabled($op))fail('OPERATION_NOT_IMPLEMENTED',501);if(nativeSupport($op)==='unsupported')fail('CAPABILITY_UNSUPPORTED',422);if(transferOp($op))return $op==='transfers.begin'?transferBegin($in):transferAction($op,$in,$raw);switch($op){
 case 'instance.describe':obj($in,[]);return ['instance'=>$GLOBALS['instance'],'context'=>$GLOBALS['context'],'build'=>$GLOBALS['build'],'contract'=>'r11-preview','provenance'=>'real'];
 case 'operations.describe':obj($in,[]);return ['registered'=>$GLOBALS['catalog'],'transports'=>$GLOBALS['transports']];
 case 'environment.observe':obj($in,['items']);check(is_array($in->items)&&count($in->items)>=1&&count($in->items)<=32);foreach($in->items as $v)check(str($v));check(count(array_unique($in->items))===count($in->items));return ['observations'=>array_map('observation',$in->items)];
 case 'resources.enumerate':obj($in,['resource','continuation']);resource($in->resource);check($in->continuation===null||str($in->continuation));return enumerate($in->resource,$in->continuation);
 case 'resources.fingerprint':return fingerprints($in);
 case 'resources.updateSmall':return updateSmall($in);
 case 'resources.recoverSmall':return recoverSmall($in);
 case 'resources.readText':obj($in,['resource']);resource($in->resource);return readText($in->resource);
 case 'operations.verify':
  obj($in,['operation','operationVersion','resource','condition']);resource($in->resource);check(str($in->operation)&&$in->operationVersion==='1'&&$in->condition==='readonly');
  $key=['instance'=>$GLOBALS['instance'],'context'=>$GLOBALS['context'],'build'=>$GLOBALS['build'],'operation'=>$in->operation,'operationVersion'=>'1','source'=>'workspace','scope'=>$in->resource->relativeId,'condition'=>'readonly','provenance'=>'real'];
  $support='unknown';$implementation='absent';$outcome='none';$reason='Not defined or registered';
  if(in_array($in->operation,['resources.enumerate','resources.readText','resources.fingerprint'],true)){$support=nativeSupport($in->operation);$implementation=enabled($in->operation)?'present':'absent';if($support==='unsupported'){$reason='Required native function absent';}elseif($implementation==='absent'){$reason='Adapter disabled by deployment profile';}else{try{if($in->operation==='resources.enumerate')enumerate($in->resource);elseif($in->operation==='resources.fingerprint')fingerprint($in->resource);else readText($in->resource);$outcome='pass';$reason='Actual scoped read succeeded';}catch(Fault $e){$outcome='inconclusive';$reason=$e->kind;}}}
  elseif(transferOp($in->operation)||in_array($in->operation,['resources.updateSmall','resources.recoverSmall'],true)){$support=nativeSupport($in->operation);$implementation=enabled($in->operation)?'present':'absent';$reason='Isolated write fixture required; read-only verification performs no mutation';}
  elseif(in_array($in->operation,['instance.describe','operations.describe','environment.observe','operations.verify'],true)){$support='supported';$implementation='present';$outcome='none';$reason='Use direct contract test; no recursive verification';}
  return ['key'=>$key,'support'=>$support,'implementation'=>$implementation,'outcome'=>$outcome,'observedAt'=>gmdate('c'),'reason'=>$reason];
 default:fail('OPERATION_NOT_IMPLEMENTED',501);
 }
}
$q=null;$ctx=null;$binaryBody=null;
try{
 if(PHP_SAPI!=='cli-server'||($_SERVER['REMOTE_ADDR']??'')!=='127.0.0.1'||!preg_match('/\A127\.0\.0\.1:[0-9]{1,5}\z/',$_SERVER['HTTP_HOST']??''))fail('ACCESS_RESTRICTED',403);
 if(isset($_SERVER['HTTP_ORIGIN'])&&$_SERVER['HTTP_ORIGIN']!=='http://'.$_SERVER['HTTP_HOST'])fail('ACCESS_RESTRICTED',403);
 $media=strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]));if(($_SERVER['REQUEST_METHOD']??'')!=='POST')fail('INVALID_INPUT',400);if(!in_array($media,['application/json','application/vnd.whw.transfer-batch'],true))fail('UNSUPPORTED_MEDIA',415);
 $wire=file_get_contents('php://input',false,null,0,$media==='application/json'?16385:133125);if($wire===false)fail('INVALID_INPUT',400);
 if($media==='application/json'){if(strlen($wire)>16384)fail('RESOURCE_LIMIT',413);try{$q=json_decode($wire,false,32,JSON_THROW_ON_ERROR);}catch(JsonException){fail('INVALID_INPUT',400);}}
 else{if(strlen($wire)<4||strlen($wire)>133124)fail('RESOURCE_LIMIT',413);$header=unpack('Nlength',substr($wire,0,4));$metaBytes=$header['length']??-1;if(!is_int($metaBytes)||$metaBytes<2||$metaBytes>2048||strlen($wire)<4+$metaBytes)fail('INVALID_INPUT',400);$meta=substr($wire,4,$metaBytes);try{$q=json_decode($meta,false,32,JSON_THROW_ON_ERROR);}catch(JsonException){fail('INVALID_INPUT',400);}$binaryBody=substr($wire,4+$metaBytes);if(strlen($binaryBody)>131072)fail('RESOURCE_LIMIT',413);}
 obj($q,['contract','requestId','operation','operationVersion','context','input']);check(str($q->contract)&&str($q->requestId)&&str($q->operation)&&str($q->operationVersion)&&($q->context===null||str($q->context))&&$q->input instanceof stdClass);
 if($q->contract!=='r11-preview'||$q->operationVersion!=='1')fail('CONTRACT_MISMATCH',409);
 $root=realpath(getenv('WHW_WORKSPACE')?:'');$instance=getenv('WHW_INSTANCE')?:'';if(!$root||!is_dir($root)||!str($instance)||!getenv('WHW_WORKSPACE'))fail('CONFIGURATION_MISSING',503);
 if($root===DIRECTORY_SEPARATOR||is_link(getenv('WHW_WORKSPACE')))fail('CONFIGURATION_INVALID',503);
 $public=realpath(dirname(__DIR__).'/public');if($root===$public||str_starts_with($root,$public.DIRECTORY_SEPARATOR)||str_starts_with($public,$root.DIRECTORY_SEPARATOR))fail('CONFIGURATION_INVALID',503);
 $private=realpath(__DIR__);if(!$private||$root===$private||str_starts_with($root,$private.DIRECTORY_SEPARATOR)||str_starts_with($private,$root.DIRECTORY_SEPARATOR))fail('CONFIGURATION_INVALID',503);
 $package=realpath(dirname(__DIR__));if(!$package||$root===$package||str_starts_with($root,$package.DIRECTORY_SEPARATOR)||str_starts_with($package,$root.DIRECTORY_SEPARATOR))fail('CONFIGURATION_INVALID',503);
 if(in_array(getenv('WHW_UPDATE_MODE'),['isolated','transfer'],true)){
  $rr=getenv('WHW_RECOVERY');$recovery=$rr?realpath($rr):false;
  if(PHP_OS_FAMILY!=='Linux'||!$recovery||!is_dir($recovery)||is_link($rr)||!is_writable($recovery)||($recovery===DIRECTORY_SEPARATOR)||((fileperms($recovery)&0777)!==0700))fail('CONFIGURATION_INVALID',503);
  foreach([$root,$package] as $other){if($recovery===$other||str_starts_with($recovery,$other.DIRECTORY_SEPARATOR)||str_starts_with($other,$recovery.DIRECTORY_SEPARATOR))fail('CONFIGURATION_INVALID',503);}
  $GLOBALS['recovery']=$recovery;
 }
 $catalogFile=json_decode(file_get_contents($private.'/operations.json'),true,32,JSON_THROW_ON_ERROR);$catalog=array_values(array_filter($catalogFile['operations'],fn($o)=>enabled($o['id'])));$registeredIds=array_fill_keys(array_map(fn($o)=>$o['id'],$catalog),true);$transports=array_values(array_filter($catalogFile['transports']??[],fn($t)=>isset($registeredIds[$t['operation']])));
 $build=hash_file('sha256',__FILE__);$context=hash('sha256',json_encode([$instance,$build,$root,fileinode($root),PHP_VERSION,PHP_SAPI,ini_get('open_basedir'),getenv('WHW_GENERATION')?:'',getenv('WHW_TEXT_ADAPTER')?:'',getenv('WHW_HASH_ADAPTER')?:'',getenv('WHW_UPDATE_MODE')?:'',$GLOBALS['recovery']??null,isset($GLOBALS['recovery'])?fileinode($GLOBALS['recovery']):null,nativeSupport('resources.updateSmall'),nativeSupport('transfers.begin'),nativeSupport('transfers.chunkBatch'),nativeSupport('resources.fingerprint'),nativeSupport('resources.readText'),nativeSupport('resources.enumerate'),hash_file('sha256',$private.'/operations.json')]));$ctx=$context;
 if($q->operation==='instance.describe'){check($q->context===null);}elseif($q->context!==$context)fail('CONTEXT_CHANGED',409);
 if($media==='application/vnd.whw.transfer-batch'&&$q->operation!=='transfers.chunkBatch')fail('UNSUPPORTED_MEDIA',415);$data=dispatch($q->operation,$q->input,$binaryBody);$res=['contract'=>'r11-preview','requestId'=>$q->requestId,'operation'=>$q->operation,'operationVersion'=>'1','context'=>$ctx,'ok'=>true,'data'=>$data];
}catch(Throwable $e){$code=$e instanceof Fault?$e->kind:'INTERNAL_ERROR';http_response_code($e instanceof Fault?$e->status:500);$res=['contract'=>'r11-preview','requestId'=>is_object($q)&&str($q->requestId??null)?$q->requestId:null,'operation'=>is_object($q)&&str($q->operation??null)?$q->operation:null,'operationVersion'=>'1','context'=>$ctx,'ok'=>false,'error'=>['code'=>$code,'message'=>$code]];}
echo json_encode($res,JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR);
