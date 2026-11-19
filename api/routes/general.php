<?php
declare(strict_types=1);

route('GET', '/health', fn () => json_out(['ok' => true]));

// What the front end can offer
route('GET', '/config', fn () => json_out(['cardPayments' => card_payments_enabled()]));

// Headline numbers for the home page
route('GET', '/stats', function () {
    $s = row(
        "SELECT
           (SELECT COUNT(*) FROM activities) AS activities,
           (SELECT COALESCE(SUM(quantity), 0) FROM activities WHERE unit = 'meals') AS meals,
           (SELECT COALESCE(SUM(people_reached), 0) FROM activities) AS people_reached,
           (SELECT COUNT(*) FROM users WHERE role = 'user') AS members,
           (SELECT COUNT(*) FROM donations WHERE status <> 'cancelled') AS donations",
    );
    json_out(cast_row($s, [
        'activities' => 'int', 'meals' => 'float', 'people_reached' => 'int', 'members' => 'int', 'donations' => 'int',
    ]));
});
