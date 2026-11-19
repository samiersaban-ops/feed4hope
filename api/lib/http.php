<?php
declare(strict_types=1);

function json_out(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $message, int $status = 400, ?array $fields = null): never
{
    $out = ['error' => $message];
    if ($fields !== null) $out['fields'] = $fields;
    json_out($out, $status);
}

// Parsed JSON request body. Requires a JSON content type, which also blocks cross-site form posts.
function body(): array
{
    static $body = null;
    if ($body !== null) return $body;
    $raw = file_get_contents('php://input') ?: '';
    if ($raw === '') return $body = [];
    $type = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($type, 'application/json') !== 0) fail('Invalid request.', 415);
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) fail('Invalid request.', 400);
    return $body = $decoded;
}

function client_ip(): string
{
    return $_SERVER['REMOTE_ADDR'] ?? 'unknown';
}

function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}

function random_token(int $bytes = 18): string
{
    return rtrim(strtr(base64_encode(random_bytes($bytes)), '+/', '-_'), '=');
}

// Converts rows to CSV, guarding against spreadsheet formula injection
function to_csv(array $rows): string
{
    if (!$rows) return '';
    $cols = array_keys($rows[0]);
    $cell = function ($v): string {
        if ($v === null) return '';
        if (is_bool($v)) return $v ? 'true' : 'false';
        $s = (string) $v;
        if (is_string($v) && preg_match('/^[=+\-@\t\r]/', $s)) $s = "'" . $s;
        return preg_match('/[",\r\n]/', $s) ? '"' . str_replace('"', '""', $s) . '"' : $s;
    };
    $lines = [implode(',', $cols)];
    foreach ($rows as $r) $lines[] = implode(',', array_map(fn ($c) => $cell($r[$c]), $cols));
    return implode("\r\n", $lines);
}
