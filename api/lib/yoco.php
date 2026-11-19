<?php
declare(strict_types=1);

// Yoco Checkout API: https://developer.yoco.com/docs/checkout-api
const YOCO_API = 'https://payments.yoco.com/api';
const YOCO_SIGNATURE_TOLERANCE = 180; // seconds, as Yoco recommends

function card_payments_enabled(): bool
{
    return (string) config('YOCO_SECRET_KEY', '') !== '';
}

function app_url(): string
{
    return rtrim((string) config('APP_URL', 'http://localhost:5173'), '/');
}

/** Creates a hosted checkout. Returns Yoco's response (id, redirectUrl, ...) or throws. */
function yoco_create_checkout(int $amountCents, string $reference, int $donationId, string $token): array
{
    $back = app_url() . '/donate/complete?token=' . rawurlencode($token);
    $payload = [
        'amount' => $amountCents,
        'currency' => 'ZAR',
        'successUrl' => $back,
        'cancelUrl' => $back . '&result=cancelled',
        'failureUrl' => $back . '&result=failed',
        'externalId' => $reference,
        'metadata' => ['donationId' => (string) $donationId, 'reference' => $reference],
        'lineItems' => [[
            'displayName' => "Donation to Feed4Hope ($reference)",
            'quantity' => 1,
            'pricingDetails' => ['price' => $amountCents],
        ]],
    ];

    $ch = curl_init(YOCO_API . '/checkouts');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => [
            'Authorization: Bearer ' . config('YOCO_SECRET_KEY'),
            'Content-Type: application/json',
            'Idempotency-Key: donation-' . $reference,
        ],
        CURLOPT_POSTFIELDS => json_encode($payload),
    ]);
    $response = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $curlError = curl_error($ch);
    curl_close($ch);

    $data = is_string($response) ? json_decode($response, true) : null;
    if ($status < 200 || $status >= 300 || !is_array($data) || empty($data['redirectUrl'])) {
        $detail = $curlError ?: ($data['message'] ?? $data['description'] ?? $data['error'] ?? 'unknown error');
        throw new RuntimeException("Yoco checkout failed ($status): $detail");
    }
    return $data;
}

/**
 * Verifies a webhook using Yoco's signing scheme (Standard Webhooks):
 * HMAC-SHA256 of "<webhook-id>.<webhook-timestamp>.<raw body>", keyed with the base64 secret after "whsec_".
 * Returns null when valid, or a reason string.
 */
function yoco_verify_webhook(string $rawBody): ?string
{
    $secret = (string) config('YOCO_WEBHOOK_SECRET', '');
    if ($secret === '') return 'YOCO_WEBHOOK_SECRET is not set';

    $id = $_SERVER['HTTP_WEBHOOK_ID'] ?? '';
    $timestamp = $_SERVER['HTTP_WEBHOOK_TIMESTAMP'] ?? '';
    $signatures = $_SERVER['HTTP_WEBHOOK_SIGNATURE'] ?? '';
    if ($id === '' || $timestamp === '' || $signatures === '') return 'missing signature headers';
    if (!ctype_digit($timestamp) || abs(time() - (int) $timestamp) > YOCO_SIGNATURE_TOLERANCE) return 'timestamp outside tolerance';

    $parts = explode('_', $secret, 2);
    $key = base64_decode($parts[1] ?? '', true);
    if ($key === false || $key === '') return 'invalid webhook secret';

    $expected = base64_encode(hash_hmac('sha256', "$id.$timestamp.$rawBody", $key, true));

    // The header can hold several space-separated "v1,<base64>" signatures
    foreach (explode(' ', $signatures) as $entry) {
        $sig = explode(',', $entry, 2)[1] ?? '';
        if ($sig !== '' && hash_equals($expected, $sig)) return null;
    }
    return 'signature mismatch';
}
