<?php
declare(strict_types=1);
require_once __DIR__.'/context.php';
require_once __DIR__.'/../environment/summary.php';
require_once __DIR__.'/../operations/filesystem.php';
function handlers(): array {
    return ['core.bootstrap'=>fn($i)=>['backend'=>'php','build'=>'t09-0.1.0','environment'=>summary(),'operations'=>array_keys(handlers())], 'env.summary'=>fn($i)=>summary(), 'capability.verify'=>fn($i)=>verify_capability($i), 'fs.list'=>'list_files','fs.read_text'=>'read_text'];
}
function verify_capability(array $input): array {
    $op=$input['operation']??null;
    if (!is_string($op) || $op==='capability.verify') reject('INVALID_INPUT',400,'Expected a verifiable operation.');
    if (!array_key_exists($op,handlers())) reject('OPERATION_NOT_IMPLEMENTED',501,'Operation is not implemented.');
    // T09 establishes the verification entry only; T03 supplies the representative probes and lifecycle.
    return ['operation'=>$op,'support'=>'unknown','adapter'=>'present','outcome'=>'none','contextId'=>context_id(),'reason'=>'Representative evidence has not been collected.'];
}
function dispatch(array $request): array {
    if (($request['version']??null)!=='1.0') reject('CONTRACT_MISMATCH',409,'Contract version is incompatible.');
    $id=$request['requestId']??null; $op=$request['operation']??null; $input=$request['input']??null;
    if (!is_string($id)||$id===''||strlen($id)>80||!is_string($op)||!is_array($input)) reject('INVALID_INPUT',400,'Invalid request envelope.');
    $ctx=context_id();
    if ($op!=='core.bootstrap' && ($request['contextId']??null)!==$ctx) reject('CONTEXT_CHANGED',409,'Bootstrap again before operation.');
    $table=handlers(); if (!isset($table[$op])) reject('OPERATION_NOT_IMPLEMENTED',501,'Operation is not implemented.');
    return ['version'=>'1.0','requestId'=>$id,'operation'=>$op,'contextId'=>$ctx,'ok'=>true,'data'=>$table[$op]($input)];
}
