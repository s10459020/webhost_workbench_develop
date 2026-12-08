<?php
declare(strict_types=1);
function list_files(array $input): array {
    $p=scoped_path($input['path']??null);
    if (!is_dir($p)) reject('INVALID_INPUT',400,'Expected a directory.');
    if (!is_readable($p)) reject('ACCESS_RESTRICTED',403,'Directory cannot be read.');
    $entries=[]; $truncated=false;
    foreach (new DirectoryIterator($p) as $item) {
        if ($item->isDot() || $item->isLink()) continue;
        if (count($entries)>=200) { $truncated=true; break; }
        $entries[]=['name'=>$item->getFilename(),'type'=>$item->isDir()?'directory':($item->isFile()?'file':'other')];
    }
    usort($entries, fn($a,$b)=>strcmp($a['name'],$b['name']));
    return ['entries'=>$entries,'truncated'=>$truncated];
}
function read_text(array $input): array {
    $p=scoped_path($input['path']??null);
    if (!is_file($p)) reject('INVALID_INPUT',400,'Expected a regular file.');
    if (!is_readable($p)) reject('ACCESS_RESTRICTED',403,'File cannot be read.');
    $handle=@fopen($p,'rb');
    if ($handle===false) reject('TEMPORARY_FAILURE',503,'File could not be opened.');
    try { $text=stream_get_contents($handle,65537); } finally { fclose($handle); }
    if ($text===false) reject('TEMPORARY_FAILURE',503,'File could not be read.');
    if (strlen($text)>65536) reject('RESOURCE_LIMIT',413,'Text exceeds 65536 bytes.');
    if (!preg_match('//u',$text) || str_contains($text,"\0")) reject('CAPABILITY_UNSUPPORTED',422,'Resource is not supported UTF-8 text.');
    return ['text'=>$text,'encoding'=>'utf-8'];
}
