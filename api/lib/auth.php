<?php
declare(strict_types=1);

const SESSION_COOKIE = 'f4h_session';
const SESSION_DAYS = 7;
const USER_FIELDS = 'id, account_type, name, contact_person, email, phone, city, role, created_at';

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    ini_set('session.use_strict_mode', '1');
    ini_set('session.gc_maxlifetime', (string) (SESSION_DAYS * 86400));
    session_name(SESSION_COOKIE);
    session_set_cookie_params([
        'lifetime' => SESSION_DAYS * 86400,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => is_https(),
    ]);
    session_start();
}

function current_user(): ?array
{
    static $loaded = false, $user = null;
    if ($loaded) return $user;
    $loaded = true;
    if (empty($_COOKIE[SESSION_COOKIE])) return null;
    start_session();
    $id = $_SESSION['uid'] ?? null;
    if ($id) $user = cast_row(row('SELECT ' . USER_FIELDS . ' FROM users WHERE id = ?', [$id]), USER_TYPES);
    session_write_close(); // don't hold the session lock for the rest of the request
    return $user;
}

function login_user(array $user): void
{
    start_session();
    session_regenerate_id(true);
    $_SESSION['uid'] = (int) $user['id'];
    session_write_close();
}

function logout_user(): void
{
    if (!empty($_COOKIE[SESSION_COOKIE])) {
        start_session();
        $_SESSION = [];
        session_destroy();
    }
    setcookie(SESSION_COOKIE, '', [
        'expires' => time() - 3600, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => is_https(),
    ]);
}

function require_user(): array
{
    return current_user() ?? fail('Please log in first.', 401);
}

function require_admin(): array
{
    $user = require_user();
    if ($user['role'] !== 'admin') fail('Admins only.', 403);
    return $user;
}

// Creates the first admin from config (ADMIN_EMAIL / ADMIN_PASSWORD) if that account doesn't exist yet
function ensure_admin_account(): void
{
    $email = strtolower(trim((string) config('ADMIN_EMAIL', '')));
    $password = (string) config('ADMIN_PASSWORD', '');
    if ($email === '' || $password === '') return;
    if (row('SELECT 1 FROM users WHERE email = ?', [$email])) return;
    q(
        "INSERT INTO users (account_type, name, email, password_hash, role) VALUES ('individual', 'Administrator', ?, ?, 'admin')",
        [$email, password_hash($password, PASSWORD_DEFAULT)],
    );
}
