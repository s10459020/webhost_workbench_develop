<?php
// Loopback research fixture only, not production authentication or deployment.
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store');
function deny($status,$code){http_response_code($status);echo json_encode(['ok'=>false,'error'=>$code]);exit;}
if($_SERVER['REQUEST_METHOD']!=='POST')deny(405,'method');
if(!in_array($_SERVER['REMOTE_ADDR']??'',['127.0.0.1','::1'],true))deny(403,'loopback');
if(!hash_equals((string)getenv('WHW_TOKEN'),$_SERVER['HTTP_X_WHW_FIXTURE']??'')||!getenv('WHW_TOKEN'))deny(403,'fixture_token');
if(($_SERVER['CONTENT_TYPE']??'')!=='application/json')deny(415,'media');
$raw=file_get_contents('php://input',false,null,0,16385);if(strlen($raw)>16384)deny(413,'limit');
try{$q=json_decode($raw,true,32,JSON_THROW_ON_ERROR);}catch(Throwable $e){deny(400,'json');}
if(!is_array($q)||!in_array($q['op']??null,['catalog','observe','verify','invoke','apply','revert','close_unknown'],true))deny(400,'operation');
$GLOBALS['whw_request']=$q;define('WHW_HTTP_FIXTURE',true);require __DIR__.'/../private/native.php';
