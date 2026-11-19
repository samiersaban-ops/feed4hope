<?php
declare(strict_types=1);

function auth_limit(): void
{
    rate_limit('auth', 30, 900, 'Too many attempts. Please wait a few minutes and try again.');
}

route('POST', '/auth/register', function () {
    auth_limit();
    $v = (new Validator(body()))
        ->enum('account_type', ['individual', 'group', 'company'])
        ->reqText('name', 120)
        ->optText('contact_person', 120)
        ->email('email')
        ->optText('phone', 40)
        ->optText('city', 80)
        ->password('password', 8);
    if (($v->out['account_type'] ?? 'individual') !== 'individual' && empty($v->out['contact_person']) && !$v->hasError('contact_person')) {
        $v->error('contact_person', 'Required for groups and companies');
    }
    $d = $v->validated();

    if (row('SELECT 1 FROM users WHERE email = ?', [$d['email']])) {
        fail('That email is already registered.', 409, ['email' => ['Already registered - try logging in']]);
    }

    q(
        'INSERT INTO users (account_type, name, contact_person, email, phone, city, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [$d['account_type'], $d['name'], $d['contact_person'], $d['email'], $d['phone'], $d['city'], password_hash($d['password'], PASSWORD_DEFAULT)],
    );
    $user = cast_row(row('SELECT ' . USER_FIELDS . ' FROM users WHERE id = ?', [db()->lastInsertId()]), USER_TYPES);
    login_user($user);
    json_out(['user' => $user], 201);
});

route('POST', '/auth/login', function () {
    auth_limit();
    $d = (new Validator(body()))->email('email')->password('password', 1)->validated();

    ensure_admin_account();
    $user = row('SELECT ' . USER_FIELDS . ', password_hash FROM users WHERE email = ?', [$d['email']]);
    if (!$user || !password_verify($d['password'], $user['password_hash'])) {
        fail('Email or password is incorrect.', 401);
    }
    if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
        q('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($d['password'], PASSWORD_DEFAULT), $user['id']]);
    }
    unset($user['password_hash']);
    $user = cast_row($user, USER_TYPES);
    login_user($user);
    json_out(['user' => $user]);
});

route('POST', '/auth/logout', function () {
    logout_user();
    json_out(['ok' => true]);
});

route('GET', '/auth/me', function () {
    json_out(['user' => current_user()]);
});
