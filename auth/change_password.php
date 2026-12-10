<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_login('../index.php');

$userId  = current_user_id();
$error   = null;
$success = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $currentPassword = $_POST['current_password'] ?? '';
    $newPassword     = $_POST['new_password'] ?? '';
    $confirmPassword = $_POST['confirm_password'] ?? '';

    if ($currentPassword === '' || $newPassword === '' || $confirmPassword === '') {
        $error = 'All fields are required.';
    } elseif (strlen($newPassword) < 6) {
        $error = 'New password must be at least 6 characters long.';
    } elseif ($newPassword !== $confirmPassword) {
        $error = 'New password and confirmation do not match.';
    } else {
        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($currentPassword, $user['password_hash'])) {
            $error = 'Current password is incorrect.';
        } else {
            $newHash = password_hash($newPassword, PASSWORD_DEFAULT);
            $upd     = $pdo->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
            $upd->execute([':hash' => $newHash, ':id' => $userId]);
            $success = 'Password updated successfully.';
        }
    }
}

$dashboardUrl = ($_SESSION['role'] ?? '') === 'teacher'
    ? '../teacher/dashboard.php'
    : '../student/dashboard.php';

$pageTitle = 'Change Password';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="max-w-md mx-auto">
    <div class="mb-6">
        <a href="<?= $dashboardUrl ?>" class="text-sm font-medium text-slate-600 hover:text-slate-900">&larr; Back to Dashboard</a>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <h1 class="text-xl font-bold text-slate-900">Change Password</h1>
        <p class="text-sm text-slate-500 mt-1">Update your account password securely.</p>

        <?php if ($error): ?>
            <div class="mt-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700" role="alert">
                <strong>Error:</strong> <?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php endif; ?>

        <?php if ($success): ?>
            <div class="mt-5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700" role="alert">
                <strong>Success:</strong> <?= htmlspecialchars($success, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php endif; ?>

        <form method="POST" class="mt-6 space-y-4">
            <?= csrf_field() ?>
            <div>
                <label for="current_password" class="block text-sm font-medium text-slate-700 mb-1">Current Password</label>
                <input type="password" id="current_password" name="current_password" required
                       class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
            </div>

            <div>
                <label for="new_password" class="block text-sm font-medium text-slate-700 mb-1">New Password (min 6 chars)</label>
                <input type="password" id="new_password" name="new_password" minlength="6" required
                       class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
            </div>

            <div>
                <label for="confirm_password" class="block text-sm font-medium text-slate-700 mb-1">Confirm New Password</label>
                <input type="password" id="confirm_password" name="confirm_password" minlength="6" required
                       class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
            </div>

            <button type="submit"
                    class="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition">
                Update Password
            </button>
        </form>
    </div>
</div>

    </main>
</body>
</html>
