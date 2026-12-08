<?php
declare(strict_types=1);
final class ApiError extends RuntimeException {
    public function __construct(public readonly string $kind, public readonly int $status, string $message) { parent::__construct($message); }
}
function reject(string $code, int $status, string $message): never { throw new ApiError($code, $status, $message); }
function root(): string {
    $path = getenv('WHW_WORKSPACE');
    $root = $path === false ? false : realpath($path);
    if ($root === false || !is_dir($root)) reject('TEMPORARY_FAILURE', 503, 'Workspace is not configured.');
    return $root;
}
function context_id(): string {
    return hash('sha256', implode('|', [BUILD, PHP_VERSION, PHP_SAPI, PHP_OS_FAMILY, root(), (string)ini_get('open_basedir'), (string)getenv('WHW_CONTEXT_GENERATION'), json_encode(array_keys(file_operations())), support_for('fs.list'), support_for('fs.read_text'), (string)getenv('WHW_PROBE_FILE'), (string)getenv('WHW_PROBE_SHA256'), (string)(fileinode(root())?:0)]));
}
function scoped_path(mixed $path): string {
    if (!is_string($path) || strlen($path)>1024 || str_contains($path, "\0") || str_contains($path, '\\') || str_starts_with($path,'/') || str_contains($path, ':')) reject('INVALID_INPUT',400,'Expected a relative workspace path.');
    $base = root(); $p = $base;
    foreach (explode('/', $path) as $part) {
        if ($part === '' || $part === '.') continue;
        if ($part === '..') reject('ACCESS_RESTRICTED',403,'Path is outside workspace.');
        $p .= DIRECTORY_SEPARATOR.$part;
        if (is_link($p)) reject('ACCESS_RESTRICTED',403,'Links are not supported.');
    }
    $resolved = realpath($p);
    if ($resolved === false) reject('RESOURCE_NOT_FOUND',404,'Resource not found.');
    if ($resolved !== $base && !str_starts_with($resolved,$base.DIRECTORY_SEPARATOR)) reject('ACCESS_RESTRICTED',403,'Path is outside workspace.');
    return $resolved;
}
