<?php
declare(strict_types=1);

const ADMIN_QUERIES = [
    'users' => [
        "SELECT u.id, u.account_type, u.name, u.contact_person, u.email, u.phone, u.city, u.role, u.created_at,
                (SELECT COUNT(*) FROM activities a WHERE a.user_id = u.id) AS activity_count,
                (SELECT COUNT(*) FROM donations d WHERE d.user_id = u.id) AS donation_count
           FROM users u ORDER BY u.created_at DESC, u.id DESC",
        USER_TYPES,
    ],
    'activities' => [
        'SELECT a.*, u.name AS by_name, u.account_type, u.email AS by_email, u.phone AS by_phone
           FROM activities a JOIN users u ON u.id = a.user_id
          ORDER BY a.activity_date DESC, a.id DESC',
        ACTIVITY_TYPES,
    ],
    'donations' => [
        'SELECT id, reference, user_id, donor_type, donor_name, contact_person, email, phone, donation_kind, amount, items,
                quantity, unit, estimated_value, delivery_method, collection_address, wants_tax_certificate, tax_number,
                status, notes, payment_method, payment_status, yoco_payment_id, paid_at, created_at
           FROM donations ORDER BY created_at DESC, id DESC',
        DONATION_TYPES,
    ],
];

route('GET', '/admin/summary', function () {
    require_admin();
    $s = row(
        "SELECT
           (SELECT COUNT(*) FROM users WHERE role = 'user') AS members,
           (SELECT COUNT(*) FROM activities) AS activities,
           (SELECT COUNT(*) FROM donations WHERE status = 'pledged') AS donations_pledged,
           (SELECT COUNT(*) FROM donations WHERE status = 'received') AS donations_received,
           (SELECT COALESCE(SUM(amount), 0) FROM donations WHERE donation_kind = 'cash' AND status = 'pledged') AS cash_pledged,
           (SELECT COALESCE(SUM(amount), 0) FROM donations WHERE donation_kind = 'cash' AND status = 'received') AS cash_received",
    );
    json_out(cast_row($s, [
        'members' => 'int', 'activities' => 'int', 'donations_pledged' => 'int', 'donations_received' => 'int',
        'cash_pledged' => 'float', 'cash_received' => 'float',
    ]));
});

route('GET', '/admin/(users|activities|donations)', function (string $kind) {
    require_admin();
    [$sql, $types] = ADMIN_QUERIES[$kind];
    json_out([$kind => cast_rows(rows($sql), $types)]);
});

route('PATCH', '/admin/donations/(\d+)', function (string $id) {
    require_admin();
    $d = (new Validator(body()))->enum('status', ['pledged', 'received', 'cancelled'])->validated();
    q('UPDATE donations SET status = ? WHERE id = ?', [$d['status'], (int) $id]);
    $donation = row('SELECT * FROM donations WHERE id = ?', [(int) $id]);
    if (!$donation) fail('Not found.', 404);
    unset($donation['public_token']);
    json_out(['donation' => cast_row($donation, DONATION_TYPES)]);
});

route('GET', '/admin/export/(users|activities|donations)', function (string $kind) {
    require_admin();
    [$sql, $types] = ADMIN_QUERIES[$kind];
    $csv = to_csv(cast_rows(rows($sql), $types));
    $date = gmdate('Y-m-d');
    header('Content-Type: text/csv; charset=utf-8');
    header("Content-Disposition: attachment; filename=\"feed4hope-$kind-$date.csv\"");
    echo "\u{FEFF}" . $csv; // BOM so Excel opens it as UTF-8
    exit;
});
