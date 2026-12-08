<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
require_once dirname(__DIR__,2).'/private/php/core/dispatch.php';
$request=[];
try {
    // Foundation is local-only by default; remote deployment needs a separately verified host access boundary.
    if (!in_array($_SERVER['REMOTE_ADDR']??'', ['127.0.0.1','::1'],true)) reject('ACCESS_RESTRICTED',403,'Local test endpoint only.');
    if (($_SERVER['REQUEST_METHOD']??'')!=='POST' || !str_starts_with(strtolower($_SERVER['CONTENT_TYPE']??''),'application/json')) reject('INVALID_INPUT',400,'POST application/json required.');
    $body=file_get_contents('php://input',false,null,0,16385);
    if ($body===false||strlen($body)>16384) reject('RESOURCE_LIMIT',413,'Request too large.');
    try { $decoded=json_decode($body,false,16,JSON_THROW_ON_ERROR); } catch (JsonException) { reject('INVALID_INPUT',400,'Invalid JSON.'); }
    if (!is_object($decoded)) reject('INVALID_INPUT',400,'Invalid envelope.');
    $request=(array)$decoded;
    if (!is_object($decoded->input??null)) reject('INVALID_INPUT',400,'Input must be an object.');
    $request['input']=(array)$decoded->input;
    $response=dispatch($request);
    $json=json_encode($response,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    $status=$e instanceof ApiError?$e->status:500; http_response_code($status);
    $json=json_encode(['version'=>'1.0','requestId'=>is_string($request['requestId']??null)?$request['requestId']:null,'operation'=>is_string($request['operation']??null)?$request['operation']:null,'contextId'=>null,'ok'=>false,'error'=>['code'=>$e instanceof ApiError?$e->kind:'INTERNAL_ERROR','message'=>$e instanceof ApiError?$e->getMessage():'Operation failed.']],JSON_INVALID_UTF8_SUBSTITUTE);
}
echo $json;
