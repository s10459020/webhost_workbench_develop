<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require __DIR__ . '/../private/native.php';
function whw_http_fail(int $status, string $code): never { http_response_code($status); echo json_encode(['ok' => false, 'error' => $code], JSON_UNESCAPED_SLASHES); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') whw_http_fail(405, 'method');
if (($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') whw_http_fail(415, 'media');
$origin = $_SERVER['HTTP_ORIGIN'] ?? null;
if ($origin !== null && $origin !== '' && !hash_equals('same-origin', $origin) && !str_starts_with($origin, 'http://' . ($_SERVER['HTTP_HOST'] ?? ''))) whw_http_fail(403, 'origin');
$csrf = getenv('WHW_NATIVE_CSRF');
if (!is_string($csrf) || $csrf === '' || !hash_equals($csrf, (string)($_SERVER['HTTP_X_WHW_NATIVE_CSRF'] ?? ''))) whw_http_fail(403, 'csrf');
$raw = file_get_contents('php://input', false, null, 0, WHW_NATIVE_MAX_BODY + 1);
if (!is_string($raw) || strlen($raw) > WHW_NATIVE_MAX_BODY) whw_http_fail(413, 'body_limit');
try { $request = json_decode($raw, true, 32, JSON_THROW_ON_ERROR); if (!is_array($request)) throw new RuntimeException('request'); echo json_encode(['ok' => true, 'result' => whw_native_handle($request, 'http')], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES); }
catch (Throwable $e) { $code = $e->getMessage(); $status = $e->getCode() >= 400 && $e->getCode() < 600 ? $e->getCode() : 400; whw_http_fail($status, preg_replace('/:.*/', '', $code) ?: 'native_error'); }
