<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('teacher');

$error   = null;
$success = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $action = $_POST['action'] ?? '';

    if ($action === 'add') {
        $fullName = trim($_POST['full_name'] ?? '');
        $username = trim($_POST['username'] ?? '');
        $password = $_POST['password'] ?? '';

        if ($fullName === '' || $username === '' || strlen($password) < 6) {
            $error = 'Full Name, Username, and a Password (min 6 chars) are required.';
        } else {
            try {
                $stmt = $pdo->prepare(
                    "INSERT INTO users (full_name, username, password_hash, role)
                     VALUES (:full_name, :username, :password_hash, 'student')"
                );
                $stmt->execute([
                    ':full_name'     => $fullName,
                    ':username'      => $username,
                    ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
                ]);
                $success = "Student '{$fullName}' (@{$username}) added successfully.";
            } catch (PDOException $e) {
                $error = 'Username already exists or could not add student.';
            }
        }
    } elseif ($action === 'edit') {
        $id       = (int)($_POST['student_id'] ?? 0);
        $fullName = trim($_POST['full_name'] ?? '');
        $username = trim($_POST['username'] ?? '');

        if ($id <= 0 || $fullName === '' || $username === '') {
            $error = 'Valid Student ID, Full Name, and Username are required.';
        } else {
            try {
                $stmt = $pdo->prepare(
                    "UPDATE users SET full_name = :full_name, username = :username
                     WHERE id = :id AND role = 'student'"
                );
                $stmt->execute([
                    ':full_name' => $fullName,
                    ':username'  => $username,
                    ':id'        => $id,
                ]);
                $success = 'Student details updated.';
            } catch (PDOException $e) {
                $error = 'Username already taken by another account.';
            }
        }
    } elseif ($action === 'reset_password') {
        $id       = (int)($_POST['student_id'] ?? 0);
        $newPass  = $_POST['new_password'] ?? '';

        if ($id <= 0 || strlen($newPass) < 6) {
            $error = 'New password must be at least 6 characters.';
        } else {
            $stmt = $pdo->prepare(
                "UPDATE users SET password_hash = :hash WHERE id = :id AND role = 'student'"
            );
            $stmt->execute([
                ':hash' => password_hash($newPass, PASSWORD_DEFAULT),
                ':id'   => $id,
            ]);
            $success = 'Student password reset successfully.';
        }
    }
}

$students = $pdo->query(
    "SELECT id, full_name, username, created_at
     FROM users
     WHERE role = 'student'
     ORDER BY id ASC"
)->fetchAll();

$pageTitle = 'Manage Students';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
    <div>
        <h1 class="text-2xl font-bold text-slate-900">Manage Students</h1>
        <p class="text-sm text-slate-500 mt-1">Add new students, edit names/usernames, or reset passwords.</p>
    </div>
    <a href="dashboard.php" class="text-sm font-medium text-slate-600 hover:text-slate-900">&larr; Back to Dashboard</a>
</div>

<?php if ($error): ?>
    <div class="mb-6 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700" role="alert">
        <strong>Error:</strong> <?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?>
    </div>
<?php endif; ?>

<?php if ($success): ?>
    <div class="mb-6 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700" role="alert">
        <strong>Success:</strong> <?= htmlspecialchars($success, ENT_QUOTES, 'UTF-8') ?>
    </div>
<?php endif; ?>

<!-- Add New Student -->
<div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm mb-8">
    <h2 class="text-base font-semibold text-slate-900 mb-4">Add New Student</h2>
    <form method="POST" class="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="add">
        <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
            <input type="text" name="full_name" required placeholder="e.g. Hadee"
                   class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
        </div>
        <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Username</label>
            <input type="text" name="username" required placeholder="e.g. hadee"
                   class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
        </div>
        <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Initial Password (min 6 chars)</label>
            <input type="password" name="password" minlength="6" required placeholder="Enter password"
                   class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
        </div>
        <button type="submit"
                class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition">
            + Add Student
        </button>
    </form>
</div>

<!-- Students Table -->
<div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
    <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <h2 class="text-base font-semibold text-slate-900">Student Accounts</h2>
        <span class="text-xs text-slate-500"><?= count($students) ?> total</span>
    </div>
    <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
            <thead>
                <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th class="px-6 py-3.5">Full Name &amp; Username</th>
                    <th class="px-6 py-3.5">Created Date</th>
                    <th class="px-6 py-3.5">Reset Password</th>
                </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 text-sm">
                <?php foreach ($students as $st): ?>
                    <tr class="hover:bg-slate-50/70">
                        <td class="px-6 py-4">
                            <form method="POST" class="flex flex-wrap items-center gap-2">
                                <?= csrf_field() ?>
                                <input type="hidden" name="action" value="edit">
                                <input type="hidden" name="student_id" value="<?= (int)$st['id'] ?>">
                                <input type="text" name="full_name" value="<?= htmlspecialchars($st['full_name'], ENT_QUOTES, 'UTF-8') ?>" required
                                       class="px-3 py-1.5 rounded-lg border border-slate-300 text-sm w-36">
                                <input type="text" name="username" value="<?= htmlspecialchars($st['username'], ENT_QUOTES, 'UTF-8') ?>" required
                                       class="px-3 py-1.5 rounded-lg border border-slate-300 text-sm w-32">
                                <button type="submit"
                                        class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition">
                                    Save
                                </button>
                            </form>
                        </td>
                        <td class="px-6 py-4 text-slate-500 whitespace-nowrap">
                            <?= date('d M Y', strtotime($st['created_at'])) ?>
                        </td>
                        <td class="px-6 py-4">
                            <form method="POST" class="flex items-center gap-2">
                                <?= csrf_field() ?>
                                <input type="hidden" name="action" value="reset_password">
                                <input type="hidden" name="student_id" value="<?= (int)$st['id'] ?>">
                                <input type="password" name="new_password" minlength="6" required placeholder="New password"
                                       class="px-3 py-1.5 rounded-lg border border-slate-300 text-sm w-36">
                                <button type="submit"
                                        class="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition">
                                    Reset
                                </button>
                            </form>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
</div>

    </main>
</body>
</html>
