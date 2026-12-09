<?php
declare(strict_types=1);
// A local integrity/configuration check, not a signature or an authentication system.
function reject(string $message): never {fwrite(STDERR, $message.PHP_EOL);exit(1);}
if (PHP_SAPI !== 'cli' || PHP_VERSION_ID < 80400) reject('PHP CLI 8.4 or newer required; only documented tested profile is supported.');
$base = realpath(__DIR__);
$workspace = getenv('WHW_WORKSPACE'); $instance = getenv('WHW_INSTANCE');
if (!$workspace || !$instance || strlen($instance)>256 || !preg_match('//u',$instance)) reject('Set WHW_WORKSPACE and WHW_INSTANCE.');
$root = realpath($workspace);
if (!$root || !is_dir($root) || !is_readable($root) || is_link($workspace)) reject('Workspace must be an existing readable dedicated directory.');
if ($root === DIRECTORY_SEPARATOR || $root === $base || str_starts_with($root,$base.DIRECTORY_SEPARATOR) || str_starts_with($base,$root.DIRECTORY_SEPARATOR)) reject('Workspace and package must be disjoint.');
$mode=getenv('WHW_UPDATE_MODE')?:'';
if ($mode!=='' && !in_array($mode,['isolated','transfer'],true)) reject('Unsupported update mode.');
if ($mode!=='') {
 $rr=getenv('WHW_RECOVERY'); $recovery=$rr?realpath($rr):false;
 if (PHP_OS_FAMILY!=='Linux'||!$recovery||!is_dir($recovery)||is_link($rr)||!is_writable($recovery)||$recovery===DIRECTORY_SEPARATOR||(fileperms($recovery)&0777)!==0700) reject('Use a dedicated writable Linux recovery directory with mode 0700.');
 foreach ([$root,$base] as $other) if($recovery===$other||str_starts_with($recovery,$other.DIRECTORY_SEPARATOR)||str_starts_with($other,$recovery.DIRECTORY_SEPARATOR)) reject('Recovery directory must be disjoint from workspace and package.');
}
try {$manifest=json_decode(file_get_contents($base.'/manifest.json'),true,32,JSON_THROW_ON_ERROR);} catch(Throwable) {reject('Invalid package manifest.');}
$expected = ['USAGE.md','preflight.php','private/api.php','private/operations.json','private/router.php','public/whw/client.mjs','public/whw/compare.mjs','public/whw/transfer-workbench.mjs','public/whw/deployment.json','public/whw/evidence.mjs','public/whw/index.html','public/whw/main.mjs','public/whw/operations.json','public/whw/schemas.json','public/whw/workspace.mjs'];
if (!is_array($manifest) || !is_array($manifest['files']??null)) reject('Invalid package manifest.');
$keys=array_keys($manifest['files']); sort($keys); sort($expected);
if (($manifest['profile']??'') !== 'php-loopback-v02' || $keys !== $expected) reject('Unexpected package inventory.');
// Also refuse unexpected files or links in a prepared package.
$actual=[];
$it=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($base,FilesystemIterator::SKIP_DOTS),RecursiveIteratorIterator::SELF_FIRST);
foreach($it as $f){if($f->isLink())reject('Unexpected package link.');if(!$f->isDir())$actual[]=substr($f->getPathname(),strlen($base)+1);}
$allowed=[...$expected,'manifest.json'];sort($actual);sort($allowed);if($actual!==$allowed)reject('Unexpected package files.');
foreach($expected as $path){$f=$base.'/'.$path;if(!is_file($f)||is_link($f)||realpath($f)!==$f||hash_file('sha256',$f)!==$manifest['files'][$path])reject('Package integrity check failed: '.$path);}
echo 'Preflight passed: '.count($expected).' files; isolated loopback profile only.'.PHP_EOL;
