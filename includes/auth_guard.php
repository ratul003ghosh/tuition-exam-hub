<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

function is_logged_in(): bool
{
    return isset($_SESSION['user_id'], $_SESSION['role']);
}

function require_login(string $loginPath = '../index.php'): void
{
    if (!is_logged_in()) {
        header('Location: ' . $loginPath);
        exit;
    }
}

function require_role(string $expectedRole, string $loginPath = '../index.php'): void
{
    require_login($loginPath);

    if ($_SESSION['role'] !== $expectedRole) {
        $redirect = $_SESSION['role'] === 'teacher'
            ? '../teacher/dashboard.php'
            : '../student/dashboard.php';
        header('Location: ' . $redirect);
        exit;
    }
}

function current_user_id(): int
{
    return (int)($_SESSION['user_id'] ?? 0);
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf_token" value="' . htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') . '">';
}

function verify_csrf(): void
{
    $submitted = $_POST['csrf_token'] ?? '';
    $expected  = $_SESSION['csrf_token'] ?? '';
    if ($submitted === '' || $expected === '' || !hash_equals($expected, (string)$submitted)) {
        http_response_code(403);
        exit('Invalid or missing CSRF token. Please go back, refresh, and try again.');
    }
}
