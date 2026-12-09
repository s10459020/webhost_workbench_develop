<?php
declare(strict_types=1);
// Explicit router for the isolated, single-user loopback profile. Never return false.
ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
header('X-Frame-Options: DENY');
function routeError(int $status, string $message): never {
    http_response_code($status); header('Content-Type: text/plain; charset=utf-8'); echo $message; exit;
}
$port = $_SERVER['SERVER_PORT'] ?? '';
$host = '127.0.0.1:'.$port;
if (PHP_SAPI !== 'cli-server' || ($_SERVER['REMOTE_ADDR'] ?? '') !== '127.0.0.1' ||
    !preg_match('/\A[0-9]{1,5}\z/', (string)$port) || ($_SERVER['HTTP_HOST'] ?? '') !== $host ||
    (isset($_SERVER['HTTP_ORIGIN']) && $_SERVER['HTTP_ORIGIN'] !== 'http://'.$host)) {
    routeError(403, 'Restricted loopback origin');
}
// Exact request targets only. No filesystem routing, URL decoding, fallback or redirects.
$path = $_SERVER['REQUEST_URI'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($path === '/whw/api.php') {
    if ($method !== 'POST') {header('Allow: POST'); routeError(405, 'POST required');}
    define('WHW_ROUTED', true); require __DIR__.'/api.php'; exit;
}
$files = [
    '/whw/' => ['index.html', 'text/html; charset=utf-8'],
    '/whw/index.html' => ['index.html', 'text/html; charset=utf-8'],
    '/whw/main.mjs' => ['main.mjs', 'text/javascript; charset=utf-8'],
    '/whw/client.mjs' => ['client.mjs', 'text/javascript; charset=utf-8'],
    '/whw/evidence.mjs' => ['evidence.mjs', 'text/javascript; charset=utf-8'],
    '/whw/workspace.mjs' => ['workspace.mjs', 'text/javascript; charset=utf-8'],
    '/whw/compare.mjs' => ['compare.mjs', 'text/javascript; charset=utf-8'],
    '/whw/transfer-workbench.mjs' => ['transfer-workbench.mjs', 'text/javascript; charset=utf-8'],
    '/whw/schemas.json' => ['schemas.json', 'application/json'],
    '/whw/operations.json' => ['operations.json', 'application/json'],
    '/whw/deployment.json' => ['deployment.json', 'application/json'],
];
if (!isset($files[$path])) routeError(404, 'Not found');
if (!in_array($method, ['GET', 'HEAD'], true)) {header('Allow: GET, HEAD'); routeError(405, 'GET or HEAD required');}
[$name, $type] = $files[$path];
$file = dirname(__DIR__).'/public/whw/'.$name;
if (!is_file($file) || is_link($file)) routeError(503, 'Package incomplete');
header('Content-Type: '.$type);
if ($method === 'GET') readfile($file);
