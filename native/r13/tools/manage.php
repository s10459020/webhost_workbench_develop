<?php
declare(strict_types=1);
/* Fixed local release controller. It accepts only release lifecycle operation names. */
require __DIR__ . '/../private/native.php';
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$request = json_decode(stream_get_contents(STDIN, WHW_NATIVE_MAX_BODY), true, 32, JSON_THROW_ON_ERROR);
if (!is_array($request) || !in_array($request['op'] ?? null, ['release_install', 'release_switch', 'release_rollback', 'release_reverify'], true)) { fwrite(STDERR, "release operation required\n"); exit(2); }
try { echo json_encode(['ok' => true, 'result' => whw_native_handle($request, 'management')], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES) . PHP_EOL; }
catch (Throwable $error) { fwrite(STDERR, $error->getMessage() . PHP_EOL); exit(1); }
