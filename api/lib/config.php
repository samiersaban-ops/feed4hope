<?php
declare(strict_types=1);

/**
 * Reads a setting: environment variable first (used by Docker), then api/config.local.php
 * (used on shared hosting), then the default.
 */
function config(string $key, mixed $default = null): mixed
{
    static $local = null;
    if ($local === null) {
        $file = dirname(__DIR__) . '/config.local.php';
        $local = is_file($file) ? (require $file) : [];
        if (!is_array($local)) $local = [];
    }
    $env = getenv($key);
    if ($env !== false && $env !== '') return $env;
    $value = $local[$key] ?? null;
    return ($value === null || $value === '') ? $default : $value;
}
