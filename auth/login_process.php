<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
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
    $_SESSION['login_error'] = 'Invalid username or password.';
    header('Location: ../index.php');
    exit;
}

session_regenerate_id(true);
$_SESSION['user_id']   = (int)$user['id'];
$_SESSION['full_name'] = $user['full_name'];
$_SESSION['username']  = $user['username'];
$_SESSION['role']      = $user['role'];

$dest = $user['role'] === 'teacher' ? '../teacher/dashboard.php' : '../student/dashboard.php';
header('Location: ' . $dest);
exit;
