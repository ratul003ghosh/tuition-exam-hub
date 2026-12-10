<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ../index.php');
    exit;
}

verify_csrf();

// Server-side login rate limiting (5 failed attempts -> 5-minute temporary lockout)
$maxAttempts    = 5;
$lockoutSeconds = 300;
$now            = time();
$attempts       = (int)($_SESSION['login_attempts'] ?? 0);
$lockedUntil    = (int)($_SESSION['login_locked_until'] ?? 0);

if ($lockedUntil > $now) {
    $minsLeft = (int)ceil(($lockedUntil - $now) / 60);
    $_SESSION['login_error'] = "Too many failed login attempts. Please try again in {$minsLeft} minute(s).";
    header('Location: ../index.php');
    exit;
}

$username = trim($_POST['username'] ?? '');
$password = $_POST['password'] ?? '';

if ($username === '' || $password === '') {
    $_SESSION['login_error'] = 'Please enter both username and password.';
    header('Location: ../index.php');
    exit;
}

$stmt = $pdo->prepare('SELECT id, full_name, username, password_hash, role FROM users WHERE username = :username LIMIT 1');
$stmt->execute([':username' => $username]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, $user['password_hash'])) {
    $attempts++;
    $_SESSION['login_attempts'] = $attempts;
    if ($attempts >= $maxAttempts) {
        $_SESSION['login_locked_until'] = $now + $lockoutSeconds;
        $_SESSION['login_attempts']     = 0;
    }
    $_SESSION['login_error'] = 'Invalid username or password.';
    header('Location: ../index.php');
    exit;
}

unset($_SESSION['login_attempts'], $_SESSION['login_locked_until']);

session_regenerate_id(true);
$_SESSION['user_id']    = (int)$user['id'];
$_SESSION['full_name']  = $user['full_name'];
$_SESSION['username']   = $user['username'];
$_SESSION['role']       = $user['role'];
$_SESSION['csrf_token'] = bin2hex(random_bytes(32));

$dest = $user['role'] === 'teacher' ? '../teacher/dashboard.php' : '../student/dashboard.php';
header('Location: ' . $dest);
exit;
