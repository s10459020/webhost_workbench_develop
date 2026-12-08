<?php
declare(strict_types=1);
const BUILD='t04-0.3.0';
function file_operations(): array {
    $ops=['fs.list'=>'list_files','fs.read_text'=>'read_text'];
    $profile=getenv('WHW_FILE_OPERATIONS');
    if ($profile===false) return $ops;
    return array_intersect_key($ops,array_flip(explode(',',$profile)));
}
function support_for(string $op): string {
    return match($op) {
        'fs.list'=>class_exists('DirectoryIterator') ? 'supported':'unsupported',
        'fs.read_text'=>function_exists('fopen') && function_exists('stream_get_contents') && function_exists('fclose') ? 'supported':'unsupported',
        default=>'unknown'
    };
}
function verify_capability(array $input): array {
    $op=$input['operation']??null;
    if (!is_string($op)||!in_array($op,['fs.list','fs.read_text'],true)) reject('INVALID_INPUT',400,'Expected a verifiable file operation.');
    $support=support_for($op); $ops=file_operations(); $adapter=isset($ops[$op])?'present':'absent';
    $ev=['operation'=>$op,'operationVersion'=>'1.0','backend'=>'php','build'=>BUILD,'support'=>$support,'adapter'=>$adapter,'outcome'=>'none','contextId'=>context_id(),'condition'=>'configured representative fixture','observedAt'=>gmdate('c'),'reason'=>'No representative evidence.'];
    $selected=array_key_exists('path',$input);
    if ($selected) {
        if (!is_string($input['path']) || strlen($input['path'])>1024) reject('INVALID_INPUT',400,'Expected a relative verification path.');
        $ev['scopePath']=$input['path'];
        $ev['condition']='selected resource; observed operation at verification time, not a global guarantee';
    }
    if ($support==='unsupported') return array_replace($ev,['outcome'=>'definitive_fail','reason'=>'Required native API is unavailable.']);
    if ($adapter==='absent') return array_replace($ev,['reason'=>'Operation adapter is not included in this deployment.']);
    if ($selected) {
        try {
            $data=$ops[$op](['path'=>$input['path']]);
            return array_replace($ev,['outcome'=>'pass','reason'=>'Selected resource operation succeeded.']);
        } catch (ApiError $e) {
            return array_replace($ev,['outcome'=>'inconclusive','reason'=>$e->kind.': '.$e->getMessage()]);
        } catch (Throwable $e) {
            return array_replace($ev,['outcome'=>'inconclusive','reason'=>'Selected resource could not be verified.']);
        }
    }
    $path=getenv('WHW_PROBE_FILE'); $expected=getenv('WHW_PROBE_SHA256');
    if ($path===false || $path==='' || $expected===false || !preg_match('/^[a-f0-9]{64}$/D',$expected)) return array_replace($ev,['reason'=>'No configured verification fixture.']);
    try {
        if ($op==='fs.list') {
            $data=list_files(['path'=>dirname($path)]);
            $ok=in_array(['name'=>basename($path),'type'=>'file'],$data['entries'],true);
        } else {
            $data=read_text(['path'=>$path]); $ok=hash_equals($expected,hash('sha256',$data['text']));
        }
        return array_replace($ev,['outcome'=>$ok?'pass':'inconclusive','reason'=>$ok?'Representative fixture verified.':'Representative fixture differs or was not listed.']);
    } catch (Throwable $e) {
        return array_replace($ev,['outcome'=>'inconclusive','reason'=>'Representative fixture could not be verified.']);
    }
}
