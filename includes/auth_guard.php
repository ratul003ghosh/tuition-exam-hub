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
