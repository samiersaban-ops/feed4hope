<?php
declare(strict_types=1);

function donation_instructions(array $donation): array
{
    if ($donation['donation_kind'] === 'cash') {
        return ['type' => 'eft', 'bank' => [
            'account_name' => config('BANK_ACCOUNT_NAME'),
            'bank' => config('BANK_NAME'),
            'account_number' => config('BANK_ACCOUNT_NUMBER'),
            'branch_code' => config('BANK_BRANCH_CODE'),
        ]];
    }
    if ($donation['delivery_method'] === 'drop_off') {
        return ['type' => 'drop_off', 'address' => config('DROP_OFF_ADDRESS')];
    }
    return ['type' => 'collection'];
}

// Anyone can donate; signed-in donations are linked to the account
route('POST', '/donations', function () {
    rate_limit('donate', 30, 900, 'Too many donations from this connection. Please try again later.');
    $v = (new Validator(body()))
        ->enum('donor_type', ['individual', 'company'])
        ->reqText('donor_name', 150)
        ->optText('contact_person', 120)
        ->email('email')
        ->optText('phone', 40)
        ->enum('donation_kind', ['cash', 'in_kind'])
        ->enum('payment_method', ['eft', 'card'], 'eft')
        ->number('amount', false, 0, 1e9)
        ->optText('items', 500)
        ->number('quantity', false, 0, 1e9)
        ->optText('unit', 40)
        ->number('estimated_value', false, 0, 1e9)
        ->optEnum('delivery_method', ['drop_off', 'collection'])
        ->optText('collection_address', 300)
        ->bool('wants_tax_certificate', false)
        ->optText('tax_number', 40)
        ->optText('notes', 1000);

    $o = $v->out;
    $cash = ($o['donation_kind'] ?? null) === 'cash';
    $card = $cash && ($o['payment_method'] ?? 'eft') === 'card';
    if (($o['donor_type'] ?? null) === 'company' && empty($o['contact_person'])) $v->error('contact_person', 'Required for companies');
    if ($cash && !$v->hasError('amount')) {
        $amount = $o['amount'] ?? 0;
        if (!($amount > 0)) $v->error('amount', 'Enter an amount');
        elseif ($card && $amount < 5) $v->error('amount', 'Card donations must be at least R5');
        elseif ($card && $amount > 500000) $v->error('amount', 'For donations over R500 000 please use EFT');
    }
    if (($o['donation_kind'] ?? null) === 'in_kind') {
        if (empty($o['items'])) $v->error('items', 'Tell us what you are giving');
        if (empty($o['delivery_method']) && !$v->hasError('delivery_method')) $v->error('delivery_method', 'Choose drop-off or collection');
        if (($o['delivery_method'] ?? null) === 'collection' && empty($o['collection_address'])) {
            $v->error('collection_address', 'Where should we collect from?');
        }
    }
    $d = $v->validated();

    if ($card && !card_payments_enabled()) fail('Card payments are not available yet. Please choose EFT.');

    $user = current_user();
    $token = random_token();
    $pdo = db();
    $pdo->beginTransaction();
    q(
        'INSERT INTO donations (user_id, donor_type, donor_name, contact_person, email, phone, donation_kind, amount, items,
                                quantity, unit, estimated_value, delivery_method, collection_address, wants_tax_certificate,
                                tax_number, notes, payment_method, payment_status, public_token)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
            $user['id'] ?? null, $d['donor_type'], $d['donor_name'],
            $d['donor_type'] === 'company' ? $d['contact_person'] : null,
            $d['email'], $d['phone'], $d['donation_kind'],
            $cash ? $d['amount'] : null,
            $cash ? null : $d['items'],
            $cash ? null : $d['quantity'],
            $cash ? null : $d['unit'],
            $cash ? null : $d['estimated_value'],
            $cash ? null : $d['delivery_method'],
            !$cash && $d['delivery_method'] === 'collection' ? $d['collection_address'] : null,
            $d['wants_tax_certificate'] ? 1 : 0,
            $d['wants_tax_certificate'] ? $d['tax_number'] : null,
            $d['notes'],
            $card ? 'card' : 'eft',
            $card ? 'pending' : null,
            $token,
        ],
    );
    $id = (int) $pdo->lastInsertId();
    $reference = sprintf('F4H-%06d', $id);
    q('UPDATE donations SET reference = ? WHERE id = ?', [$reference, $id]);
    $pdo->commit();

    $donation = cast_row(row('SELECT * FROM donations WHERE id = ?', [$id]), DONATION_TYPES);
    unset($donation['public_token']);

    if (!$card) {
        json_out(['donation' => $donation, 'instructions' => donation_instructions($donation)], 201);
    }

    // Card: create a Yoco checkout and send the donor there to pay
    try {
        $checkout = yoco_create_checkout((int) round($donation['amount'] * 100), $reference, $id, $token);
        q('UPDATE donations SET yoco_checkout_id = ? WHERE id = ?', [$checkout['id'] ?? null, $id]);
        json_out(['donation' => ['reference' => $reference], 'redirectUrl' => $checkout['redirectUrl']], 201);
    } catch (RuntimeException $e) {
        error_log($e->getMessage());
        q("UPDATE donations SET payment_status = 'failed', status = 'cancelled' WHERE id = ?", [$id]);
        fail('We could not start the card payment. Please try again or choose EFT.', 502);
    }
});

// Lets the donor check a card payment after returning from Yoco (by secret token, not guessable reference)
route('GET', '/donations/payment/([A-Za-z0-9_-]{10,64})', function (string $token) {
    $p = row(
        "SELECT reference, amount, payment_status, status, email, wants_tax_certificate
           FROM donations WHERE public_token = ? AND payment_method = 'card'",
        [$token],
    );
    if (!$p) fail('Payment not found.', 404);
    json_out(['payment' => cast_row($p, DONATION_TYPES)]);
});

// Donor cancelled on Yoco's page, or the payment failed there
route('POST', '/donations/payment/([A-Za-z0-9_-]{10,64})/abandon', function (string $token) {
    $result = (body()['result'] ?? '') === 'failed' ? 'failed' : 'cancelled';
    q(
        "UPDATE donations SET payment_status = ?, status = 'cancelled'
          WHERE public_token = ? AND payment_method = 'card' AND payment_status = 'pending'",
        [$result, $token],
    );
    json_out(['ok' => true]);
});

route('GET', '/donations/mine', function () {
    $user = require_user();
    $list = rows('SELECT * FROM donations WHERE user_id = ? ORDER BY created_at DESC, id DESC', [$user['id']]);
    json_out(['donations' => cast_rows($list, DONATION_TYPES)]);
});

// Yoco calls this when a card payment succeeds or fails
route('POST', '/payments/yoco/webhook', function () {
    $raw = file_get_contents('php://input') ?: '';
    $problem = yoco_verify_webhook($raw);
    if ($problem !== null) {
        error_log("Rejected Yoco webhook: $problem");
        fail('Invalid signature.', 403);
    }

    $event = json_decode($raw, true);
    if (!is_array($event)) fail('Invalid JSON.', 400);

    $payment = is_array($event['payload'] ?? null) ? $event['payload'] : [];
    $meta = is_array($payment['metadata'] ?? null) ? $payment['metadata'] : [];
    $donation = row(
        "SELECT id, amount, payment_status FROM donations
          WHERE payment_method = 'card' AND (yoco_checkout_id = ? OR id = ?)
          LIMIT 1",
        [$meta['checkoutId'] ?? null, isset($meta['donationId']) ? (int) $meta['donationId'] : null],
    );
    if (!$donation) {
        error_log('Yoco webhook for unknown donation: ' . ($event['id'] ?? '?'));
        json_out(['ok' => true]); // acknowledge so Yoco doesn't keep retrying
    }

    $type = $event['type'] ?? '';
    if ($type === 'payment.succeeded') {
        $expected = (int) round(((float) $donation['amount']) * 100);
        if ((int) ($payment['amount'] ?? -1) !== $expected) {
            error_log("Yoco amount mismatch for donation {$donation['id']}: expected $expected, got " . ($payment['amount'] ?? 'none'));
            json_out(['ok' => true]);
        }
        q(
            "UPDATE donations SET payment_status = 'paid', status = 'received', yoco_payment_id = ?, paid_at = UTC_TIMESTAMP()
              WHERE id = ? AND (payment_status IS NULL OR payment_status <> 'paid')",
            [$payment['id'] ?? null, $donation['id']],
        );
    } elseif ($type === 'payment.failed') {
        q("UPDATE donations SET payment_status = 'failed' WHERE id = ? AND payment_status = 'pending'", [$donation['id']]);
    }
    json_out(['ok' => true]);
});
