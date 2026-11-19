<?php
/**
 * Feed4Hope API - single entry point. Apache sends every /api/... request here (see .htaccess).
 * Requires PHP 8.1+ with pdo_mysql, curl and mbstring.
 */
declare(strict_types=1);

require __DIR__ . '/lib/config.php';
require __DIR__ . '/lib/http.php';
require __DIR__ . '/lib/db.php';
require __DIR__ . '/lib/auth.php';
require __DIR__ . '/lib/ratelimit.php';
require __DIR__ . '/lib/validation.php';
require __DIR__ . '/lib/yoco.php';

ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Cache-Control: no-store');

set_exception_handler(function (Throwable $e) {
    error_log('Feed4Hope API error: ' . $e);
    if (!headers_sent()) fail('Something went wrong on our side. Please try again.', 500);
});

$ROUTES = [];
function route(string $method, string $pattern, callable $handler): void
{
    global $ROUTES;
    $ROUTES[] = [$method, '#^' . $pattern . '$#', $handler];
}

require __DIR__ . '/routes/general.php';
require __DIR__ . '/routes/auth.php';
require __DIR__ . '/routes/activities.php';
require __DIR__ . '/routes/donations.php';
require __DIR__ . '/routes/admin.php';

// Path after ".../api", e.g. "/auth/me" (works whether the site is at the domain root or in a subfolder)
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$pos = strpos($path, '/api/');
$path = $pos === false ? '/' : substr($path, $pos + 4);
$path = rtrim($path, '/') ?: '/';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

$pathMatched = false;
foreach ($ROUTES as [$m, $regex, $handler]) {
    if (!preg_match($regex, $path, $matches)) continue;
    $pathMatched = true;
    if ($m !== $method) continue;
    $handler(...array_slice($matches, 1));
    exit;
}
fail($pathMatched ? 'Method not allowed.' : 'Not found.', $pathMatched ? 405 : 404);
