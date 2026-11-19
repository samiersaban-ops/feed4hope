<?php
declare(strict_types=1);

// Allows $limit requests per $windowSeconds per IP address for a bucket, otherwise responds 429
function rate_limit(string $bucket, int $limit, int $windowSeconds, string $message): void
{
    $key = substr($bucket . ':' . client_ip(), 0, 120);
    $window = intdiv(time(), $windowSeconds) * $windowSeconds;

    // hits is updated before window_start, so it compares against the previous window
    q(
        'INSERT INTO rate_limits (rl_key, window_start, hits) VALUES (?, FROM_UNIXTIME(?), 1)
         ON DUPLICATE KEY UPDATE hits = IF(window_start = FROM_UNIXTIME(?), hits + 1, 1), window_start = FROM_UNIXTIME(?)',
        [$key, $window, $window, $window],
    );
    $hits = (int) (row('SELECT hits FROM rate_limits WHERE rl_key = ?', [$key])['hits'] ?? 0);

    if (random_int(1, 200) === 1) q('DELETE FROM rate_limits WHERE window_start < UTC_TIMESTAMP() - INTERVAL 1 DAY');
    if ($hits > $limit) fail($message, 429);
}
