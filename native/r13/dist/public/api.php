<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require __DIR__ . '/../private/native.php';
function whw_http_fail(int $status, string $code): never { http_response_code($status); echo json_encode(['ok' => false, 'error' => $code], JSON_UNESCAPED_SLASHES); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') whw_http_fail(405, 'method');
$media = strtolower(trim(explode(';', (string)($_SERVER['CONTENT_TYPE'] ?? ''), 2)[0])); if ($media !== 'application/json') whw_http_fail(415, 'media');
$expectedOrigin = getenv('WHW_NATIVE_ORIGIN'); $origin = $_SERVER['HTTP_ORIGIN'] ?? null; if (!is_string($expectedOrigin) || $expectedOrigin === '' || !is_string($origin) || $origin === '' || !hash_equals($expectedOrigin, $origin)) whw_http_fail(403, 'origin');
$auth = getenv('WHW_NATIVE_AUTH'); if (!is_string($auth) || $auth === '' || !hash_equals($auth, (string)($_SERVER['HTTP_X_WHW_NATIVE_AUTH'] ?? ''))) whw_http_fail(401, 'authentication');
$csrf = getenv('WHW_NATIVE_CSRF'); if (!is_string($csrf) || $csrf === '' || !hash_equals($csrf, (string)($_SERVER['HTTP_X_WHW_NATIVE_CSRF'] ?? ''))) whw_http_fail(403, 'csrf');
$raw = file_get_contents('php://input', false, null, 0, WHW_NATIVE_MAX_BODY + 1);
if (!is_string($raw) || strlen($raw) > WHW_NATIVE_MAX_BODY) whw_http_fail(413, 'body_limit');
try { $request = json_decode($raw, true, 32, JSON_THROW_ON_ERROR); if (!is_array($request)) throw new RuntimeException('request'); $management = getenv('WHW_NATIVE_MANAGEMENT_AUTH'); $actor = is_string($management) && $management !== '' && hash_equals($management, (string)($_SERVER['HTTP_X_WHW_NATIVE_MANAGEMENT'] ?? '') ) && ($request['op'] ?? null) === 'release_reverify' ? 'management-web' : 'http'; echo json_encode(['ok' => true, 'result' => whw_native_handle($request, $actor)], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES); }
catch (Throwable $e) { $code = $e->getMessage(); $status = $e->getCode() >= 400 && $e->getCode() < 600 ? $e->getCode() : 400; whw_http_fail($status, preg_replace('/:.*/', '', $code) ?: 'native_error'); }
