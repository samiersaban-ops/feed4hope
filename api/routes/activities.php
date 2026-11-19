<?php
declare(strict_types=1);

// Public list: no addresses, emails or phone numbers; individuals shown by first name only
route('GET', '/activities/public', function () {
    $city = trim((string) ($_GET['city'] ?? ''));
    $type = in_array($_GET['type'] ?? '', ['feeding', 'giving'], true) ? $_GET['type'] : null;
    $like = $city === '' ? null : '%' . addcslashes($city, '%_\\') . '%';

    $list = rows(
        "SELECT a.id, a.activity_type, a.what, a.quantity, a.unit, a.people_reached, a.frequency,
                a.activity_date, a.location_name, a.suburb, a.city, a.province, a.lat, a.lng,
                u.account_type,
                CASE WHEN u.account_type = 'individual' THEN SUBSTRING_INDEX(u.name, ' ', 1) ELSE u.name END AS by_name
           FROM activities a
           JOIN users u ON u.id = a.user_id
          WHERE a.is_public = 1
            AND (? IS NULL OR a.city LIKE ? OR a.suburb LIKE ?)
            AND (? IS NULL OR a.activity_type = ?)
          ORDER BY a.activity_date DESC, a.id DESC
          LIMIT 500",
        [$like, $like, $like, $type, $type],
    );
    json_out(['activities' => cast_rows($list, ACTIVITY_TYPES)]);
});

route('GET', '/activities/mine', function () {
    $user = require_user();
    $list = rows('SELECT * FROM activities WHERE user_id = ? ORDER BY activity_date DESC, id DESC', [$user['id']]);
    json_out(['activities' => cast_rows($list, ACTIVITY_TYPES)]);
});

route('POST', '/activities', function () {
    $user = require_user();
    $d = (new Validator(body()))
        ->enum('activity_type', ['feeding', 'giving'])
        ->reqText('what', 200)
        ->number('quantity', true, 0, 1e9, false, true)
        ->reqText('unit', 40)
        ->number('people_reached', false, 0, 1e8, true)
        ->enum('frequency', ['once', 'daily', 'weekly', 'monthly'], 'once')
        ->date('activity_date')
        ->reqText('location_name', 150)
        ->optText('address', 250)
        ->optText('suburb', 100)
        ->reqText('city', 100)
        ->optText('province', 60)
        ->number('lat', false, -90, 90)
        ->number('lng', false, -180, 180)
        ->bool('is_public', true)
        ->optText('notes', 1000)
        ->validated();

    q(
        'INSERT INTO activities (user_id, activity_type, what, quantity, unit, people_reached, frequency, activity_date,
                                 location_name, address, suburb, city, province, lat, lng, is_public, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$user['id'], $d['activity_type'], $d['what'], $d['quantity'], $d['unit'], $d['people_reached'], $d['frequency'],
            $d['activity_date'], $d['location_name'], $d['address'], $d['suburb'], $d['city'], $d['province'],
            $d['lat'], $d['lng'], $d['is_public'] ? 1 : 0, $d['notes']],
    );
    $activity = row('SELECT * FROM activities WHERE id = ?', [db()->lastInsertId()]);
    json_out(['activity' => cast_row($activity, ACTIVITY_TYPES)], 201);
});

// Owners can delete their own records; admins can delete any
route('DELETE', '/activities/(\d+)', function (string $id) {
    $user = require_user();
    $stmt = $user['role'] === 'admin'
        ? q('DELETE FROM activities WHERE id = ?', [(int) $id])
        : q('DELETE FROM activities WHERE id = ? AND user_id = ?', [(int) $id, $user['id']]);
    if ($stmt->rowCount() === 0) fail('Not found.', 404);
    json_out(['ok' => true]);
});
