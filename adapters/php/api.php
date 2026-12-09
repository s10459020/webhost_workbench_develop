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
 foreach(explode('/',$id) as $part){if(!preg_match('/\A[A-Za-z0-9_. -]{1,128}\z/D',$part)||$part==='.'||$part==='..')fail('ACCESS_RESTRICTED',403);$p.=DIRECTORY_SEPARATOR.$part;if(is_link($p))fail('ACCESS_RESTRICTED',403);}
 $real=realpath($p);if($real===false)fail('RESOURCE_NOT_FOUND',404);
 if(!str_starts_with($real,$GLOBALS['root'].DIRECTORY_SEPARATOR))fail('ACCESS_RESTRICTED',403);return $real;
}
function observation(string $item):array{
 [$kind,$value,$reason]=match($item){
 'runtime'=>['observed','PHP','PHP runtime'], 'runtime.version'=>['observed',PHP_VERSION,'PHP_VERSION'], 'runtime.sapi'=>['observed',PHP_SAPI,'PHP_SAPI'], 'runtime.arch'=>['observed',php_uname('m'),'Runtime machine architecture'], 'os'=>['observed',PHP_OS_FAMILY,'PHP_OS_FAMILY'], 'memory.limit'=>['observed',ini_get('memory_limit'),'PHP configuration'], 'execution.seconds'=>['observed',ini_get('max_execution_time'),'PHP configuration'], 'workspace.source'=>['configured','workspace','Configured resource scope'], 'workspace.readable'=>['observed',is_readable($GLOBALS['root']),'Workspace root readability; not a resource-specific verdict'], 'workspace.freeBytes'=>(function_exists('disk_free_space')&&($free=@disk_free_space($GLOBALS['root']))!==false)?['observed',$free,'Filesystem free bytes, not account quota']:['unknown',null,'Free space not observed'], 'workspace.quota'=>['unknown',null,'No hosting quota source'], 'product.hashBytes'=>['configured',1048576,'Per-resource fingerprint limit'], 'product.textBytes'=>['configured',65536,'Product limit'], 'product.listEntries'=>['configured',200,'Product limit'], default=>['unknown',null,'No supported observation for this item']};
 return ['item'=>$item,'kind'=>$kind,'source'=>'php-adapter','context'=>$GLOBALS['context'],'observedAt'=>gmdate('c'),'reason'=>$reason,'value'=>$value];
}
function nativeSupport(string $op):string{
 $required=match($op){'resources.fingerprint'=>['realpath','is_link','is_file','fopen','fread','feof','fclose','hash_init','hash_update','hash_final','fstat'], 'resources.readText'=>['realpath','is_link','is_file','fopen','stream_get_contents','fclose','hash','preg_match'], 'resources.enumerate'=>['realpath','is_link','is_dir','opendir','readdir','closedir','preg_match'],default=>[]};
 foreach($required as $f)if(!function_exists($f))return 'unsupported';return 'supported';
}
function enabled(string $op):bool{return ($op!=='resources.readText'||getenv('WHW_TEXT_ADAPTER')!=='disabled')&&($op!=='resources.fingerprint'||getenv('WHW_HASH_ADAPTER')!=='disabled');}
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
function enumerate(object $r):array{
 $p=safePath($r);if(!is_dir($p))fail('INVALID_INPUT',400);$h=@opendir($p);if(!$h)fail('ACCESS_RESTRICTED',403);$entries=[];$complete=true;$count=0;
 try{while(($n=readdir($h))!==false){if($n==='.'||$n==='..')continue;if(++$count>200){$complete=false;break;}if(!preg_match('/\A[A-Za-z0-9_. -]{1,128}\z/D',$n)){$complete=false;continue;}$id=($r->relativeId==='.'?'':$r->relativeId.'/').$n;if(strlen($id)>256){$complete=false;continue;}$file=$p.DIRECTORY_SEPARATOR.$n;$kind=is_link($file)?'other':(is_dir($file)?'directory':(is_file($file)?'file':'other'));$entries[]=['resource'=>['source'=>'workspace','relativeId'=>$id],'kind'=>$kind,'revision'=>null];}}finally{closedir($h);}
 return ['source'=>'workspace','context'=>$GLOBALS['context'],'complete'=>$complete,'entries'=>$entries,'continuation'=>null];
}
function dispatch(string $op,object $in):array{
 if(!enabled($op))fail('OPERATION_NOT_IMPLEMENTED',501);if(nativeSupport($op)==='unsupported')fail('CAPABILITY_UNSUPPORTED',422);switch($op){
 case 'instance.describe':obj($in,[]);return ['instance'=>$GLOBALS['instance'],'context'=>$GLOBALS['context'],'build'=>$GLOBALS['build'],'contract'=>'r11-preview','provenance'=>'real'];
 case 'operations.describe':obj($in,[]);return ['registered'=>$GLOBALS['catalog']];
 case 'environment.observe':obj($in,['items']);check(is_array($in->items)&&count($in->items)>=1&&count($in->items)<=32);foreach($in->items as $v)check(str($v));check(count(array_unique($in->items))===count($in->items));return ['observations'=>array_map('observation',$in->items)];
 case 'resources.enumerate':obj($in,['resource','continuation']);resource($in->resource);check($in->continuation===null);return enumerate($in->resource);
 case 'resources.fingerprint':return fingerprints($in);
 case 'resources.readText':obj($in,['resource']);resource($in->resource);return readText($in->resource);
 case 'operations.verify':
  obj($in,['operation','operationVersion','resource','condition']);resource($in->resource);check(str($in->operation)&&$in->operationVersion==='1'&&$in->condition==='readonly');
  $key=['instance'=>$GLOBALS['instance'],'context'=>$GLOBALS['context'],'build'=>$GLOBALS['build'],'operation'=>$in->operation,'operationVersion'=>'1','source'=>'workspace','scope'=>$in->resource->relativeId,'condition'=>'readonly','provenance'=>'real'];
  $support='unknown';$implementation='absent';$outcome='none';$reason='Not defined or registered';
  if(in_array($in->operation,['resources.enumerate','resources.readText','resources.fingerprint'],true)){$support=nativeSupport($in->operation);$implementation=enabled($in->operation)?'present':'absent';if($support==='unsupported'){$reason='Required native function absent';}elseif($implementation==='absent'){$reason='Adapter disabled by deployment profile';}else{try{if($in->operation==='resources.enumerate')enumerate($in->resource);elseif($in->operation==='resources.fingerprint')fingerprint($in->resource);else readText($in->resource);$outcome='pass';$reason='Actual scoped read succeeded';}catch(Fault $e){$outcome='inconclusive';$reason=$e->kind;}}}
  elseif(in_array($in->operation,['instance.describe','operations.describe','environment.observe','operations.verify'],true)){$support='supported';$implementation='present';$outcome='none';$reason='Use direct contract test; no recursive verification';}
  return ['key'=>$key,'support'=>$support,'implementation'=>$implementation,'outcome'=>$outcome,'observedAt'=>gmdate('c'),'reason'=>$reason];
 default:fail('OPERATION_NOT_IMPLEMENTED',501);
 }
}
$q=null;$ctx=null;
try{
 if(PHP_SAPI!=='cli-server'||($_SERVER['REMOTE_ADDR']??'')!=='127.0.0.1'||!preg_match('/\A127\.0\.0\.1:[0-9]{1,5}\z/',$_SERVER['HTTP_HOST']??''))fail('ACCESS_RESTRICTED',403);
 if(isset($_SERVER['HTTP_ORIGIN'])&&$_SERVER['HTTP_ORIGIN']!=='http://'.$_SERVER['HTTP_HOST'])fail('ACCESS_RESTRICTED',403);
 if(($_SERVER['REQUEST_METHOD']??'')!=='POST'||strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json')fail('INVALID_INPUT',400);
 $raw=file_get_contents('php://input',false,null,0,16385);if($raw===false||strlen($raw)>16384)fail('RESOURCE_LIMIT',413);
 try{$q=json_decode($raw,false,32,JSON_THROW_ON_ERROR);}catch(JsonException){fail('INVALID_INPUT',400);}
 obj($q,['contract','requestId','operation','operationVersion','context','input']);check(str($q->contract)&&str($q->requestId)&&str($q->operation)&&str($q->operationVersion)&&($q->context===null||str($q->context))&&$q->input instanceof stdClass);
 if($q->contract!=='r11-preview'||$q->operationVersion!=='1')fail('CONTRACT_MISMATCH',409);
 $root=realpath(getenv('WHW_WORKSPACE')?:'');$instance=getenv('WHW_INSTANCE')?:'';if(!$root||!is_dir($root)||!str($instance)||!getenv('WHW_WORKSPACE'))fail('CONFIGURATION_MISSING',503);
 if($root===DIRECTORY_SEPARATOR||is_link(getenv('WHW_WORKSPACE')))fail('CONFIGURATION_INVALID',503);
 $public=realpath(dirname(__DIR__).'/public');if($root===$public||str_starts_with($root,$public.DIRECTORY_SEPARATOR)||str_starts_with($public,$root.DIRECTORY_SEPARATOR))fail('CONFIGURATION_INVALID',503);
 $private=realpath(__DIR__);if(!$private||$root===$private||str_starts_with($root,$private.DIRECTORY_SEPARATOR)||str_starts_with($private,$root.DIRECTORY_SEPARATOR))fail('CONFIGURATION_INVALID',503);
 $package=realpath(dirname(__DIR__));if(!$package||$root===$package||str_starts_with($root,$package.DIRECTORY_SEPARATOR)||str_starts_with($package,$root.DIRECTORY_SEPARATOR))fail('CONFIGURATION_INVALID',503);
 $catalog=array_values(array_filter(json_decode(file_get_contents($private.'/operations.json'),true,32,JSON_THROW_ON_ERROR)['operations'],fn($o)=>enabled($o['id'])));
 $build=hash_file('sha256',__FILE__);$context=hash('sha256',json_encode([$instance,$build,$root,fileinode($root),PHP_VERSION,PHP_SAPI,ini_get('open_basedir'),getenv('WHW_GENERATION')?:'',getenv('WHW_TEXT_ADAPTER')?:'',getenv('WHW_HASH_ADAPTER')?:'',nativeSupport('resources.fingerprint'),nativeSupport('resources.readText'),nativeSupport('resources.enumerate'),hash_file('sha256',$private.'/operations.json')]));$ctx=$context;
 if($q->operation==='instance.describe'){check($q->context===null);}elseif($q->context!==$context)fail('CONTEXT_CHANGED',409);
 $data=dispatch($q->operation,$q->input);$res=['contract'=>'r11-preview','requestId'=>$q->requestId,'operation'=>$q->operation,'operationVersion'=>'1','context'=>$ctx,'ok'=>true,'data'=>$data];
}catch(Throwable $e){$code=$e instanceof Fault?$e->kind:'INTERNAL_ERROR';http_response_code($e instanceof Fault?$e->status:500);$res=['contract'=>'r11-preview','requestId'=>is_object($q)&&str($q->requestId??null)?$q->requestId:null,'operation'=>is_object($q)&&str($q->operation??null)?$q->operation:null,'operationVersion'=>'1','context'=>$ctx,'ok'=>false,'error'=>['code'=>$code,'message'=>$code]];}
echo json_encode($res,JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR);
