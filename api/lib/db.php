<?php
declare(strict_types=1);

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            config('DB_HOST', 'localhost'),
            config('DB_PORT', '3306'),
            config('DB_NAME', 'feed4hope'),
        );
        $pdo = new PDO($dsn, (string) config('DB_USER', ''), (string) config('DB_PASSWORD', ''), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec("SET time_zone = '+00:00'"); // store and compare times in UTC
    }
    return $pdo;
}

function q(string $sql, array $params = []): PDOStatement
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt;
}

function rows(string $sql, array $params = []): array
{
    return q($sql, $params)->fetchAll();
}

function row(string $sql, array $params = []): ?array
{
    $r = q($sql, $params)->fetch();
    return $r === false ? null : $r;
}

// Column types, so JSON has real numbers/booleans and ISO dates (matching the old API)
const USER_TYPES = ['id' => 'int', 'created_at' => 'datetime', 'activity_count' => 'int', 'donation_count' => 'int'];
const ACTIVITY_TYPES = [
    'id' => 'int', 'user_id' => 'int', 'quantity' => 'float', 'people_reached' => 'int',
    'lat' => 'float', 'lng' => 'float', 'is_public' => 'bool', 'created_at' => 'datetime',
];
const DONATION_TYPES = [
    'id' => 'int', 'user_id' => 'int', 'amount' => 'float', 'quantity' => 'float', 'estimated_value' => 'float',
    'wants_tax_certificate' => 'bool', 'created_at' => 'datetime', 'paid_at' => 'datetime',
];

function cast_row(?array $row, array $types): ?array
{
    if ($row === null) return null;
    foreach ($types as $field => $type) {
        if (!array_key_exists($field, $row) || $row[$field] === null) continue;
        $v = $row[$field];
        $row[$field] = match ($type) {
            'int' => (int) $v,
            'float' => (float) $v,
            'bool' => (bool) (int) $v,
            'datetime' => gmdate('Y-m-d\TH:i:s\Z', strtotime($v . ' UTC')),
            default => $v,
        };
    }
    return $row;
}

function cast_rows(array $rows, array $types): array
{
    return array_map(fn ($r) => cast_row($r, $types), $rows);
}
