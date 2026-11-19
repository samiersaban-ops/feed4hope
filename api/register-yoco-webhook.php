<?php
/**
 * Registers Feed4Hope's webhook with Yoco and prints the signing secret.
 * Run from the command line (not the browser):
 *   php register-yoco-webhook.php https://www.example.org/api/payments/yoco/webhook
 * In Docker:
 *   docker compose exec api php /var/www/html/api/register-yoco-webhook.php https://...
 * Then put the printed secret in config.local.php (or .env for Docker) as YOCO_WEBHOOK_SECRET.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/lib/config.php';

$url = $argv[1] ?? '';
$key = (string) config('YOCO_SECRET_KEY', '');
if ($key === '') {
    fwrite(STDERR, "Set YOCO_SECRET_KEY first.\n");
    exit(1);
}
if (!str_starts_with($url, 'https://')) {
    fwrite(STDERR, "Give the public HTTPS webhook URL, e.g. https://www.example.org/api/payments/yoco/webhook\n");
    exit(1);
}

$ch = curl_init('https://payments.yoco.com/api/webhooks');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_HTTPHEADER => ["Authorization: Bearer $key", 'Content-Type: application/json'],
    CURLOPT_POSTFIELDS => json_encode(['name' => 'feed4hope', 'url' => $url]),
]);
$response = curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);

$data = json_decode((string) $response, true);
if ($status < 200 || $status >= 300 || empty($data['secret'])) {
    fwrite(STDERR, "Yoco returned $status: $response\n");
    exit(1);
}

echo "Webhook registered (" . ($data['mode'] ?? 'unknown') . " mode) for " . ($data['url'] ?? $url) . "\n\n";
echo "Add this setting:\nYOCO_WEBHOOK_SECRET=" . $data['secret'] . "\n";
