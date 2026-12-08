<?php
declare(strict_types=1);
require_once __DIR__.'/capability.php';
require_once __DIR__.'/context.php';
require_once __DIR__.'/../environment/summary.php';
require_once __DIR__.'/../operations/filesystem.php';
function handlers(): array {
    return ['core.bootstrap'=>fn($i)=>['backend'=>'php','build'=>BUILD,'environment'=>summary(),'operations'=>array_keys(handlers()),'verifiable'=>['fs.list','fs.read_text']], 'env.summary'=>fn($i)=>summary(), 'capability.verify'=>fn($i)=>verify_capability($i)] + file_operations();
}
function dispatch(array $request): array {
    if (($request['version']??null)!=='1.0') reject('CONTRACT_MISMATCH',409,'Contract version is incompatible.');
    $id=$request['requestId']??null; $op=$request['operation']??null; $input=$request['input']??null;
    if (!is_string($id)||$id===''||strlen($id)>80||!is_string($op)||!is_array($input)) reject('INVALID_INPUT',400,'Invalid request envelope.');
    $ctx=context_id();
    if ($op!=='core.bootstrap' && ($request['contextId']??null)!==$ctx) reject('CONTEXT_CHANGED',409,'Bootstrap again before operation.');
    $table=handlers(); if (!isset($table[$op])) reject('OPERATION_NOT_IMPLEMENTED',501,'Operation is not implemented.');
    if (support_for($op)==='unsupported') reject('CAPABILITY_UNSUPPORTED',422,'Required native API is unavailable.');
    return ['version'=>'1.0','requestId'=>$id,'operation'=>$op,'contextId'=>$ctx,'ok'=>true,'data'=>$table[$op]($input)];
}
