<?php
declare(strict_types=1);

require_once __DIR__ . '/config/db.php';
require_once __DIR__ . '/includes/auth_guard.php';

if (isset($_SESSION['user_id'], $_SESSION['role'])) {
    $dest = $_SESSION['role'] === 'teacher' ? 'teacher/dashboard.php' : 'student/dashboard.php';
    header('Location: ' . $dest);
    exit;
}

$error = $_SESSION['login_error'] ?? null;
unset($_SESSION['login_error']);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Sign In — SSC Exam Portal</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 flex items-center justify-center p-4">
    <div class="w-full max-w-md">
        <div class="bg-white rounded-2xl shadow-xl shadow-slate-200/60 border border-slate-200/80 p-8">
            <div class="text-center mb-8">
                <div class="w-12 h-12 rounded-xl bg-indigo-600 text-white font-bold text-xl flex items-center justify-center mx-auto mb-4 shadow-md shadow-indigo-200">
                    S
                </div>
                <h1 class="text-2xl font-bold text-slate-900 tracking-tight">SSC Exam Portal</h1>
                <p class="text-sm text-slate-500 mt-1">Sign in to access your Math &amp; English exams</p>
            </div>

            <?php if ($error): ?>
                <div class="mb-6 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 flex items-center gap-2" role="alert">
                    <span class="font-semibold">Error:</span>
                    <span><?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?></span>
                </div>
            <?php endif; ?>

            <form action="auth/login_process.php" method="POST" class="space-y-5">
                <?= csrf_field() ?>
                <div>
                    <label for="username" class="block text-sm font-medium text-slate-700 mb-1.5">Username</label>
                    <input type="text" id="username" name="username" required autofocus
                           placeholder="e.g. teacher or student1"
                           class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition">
                </div>

                <div>
                    <label for="password" class="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
                    <input type="password" id="password" name="password" required
                           placeholder="Enter your password"
                           class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition">
                </div>

                <button type="submit"
                        class="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-sm shadow-indigo-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition">
                    Sign In
                </button>
            </form>
        </div>

        <div class="mt-5 rounded-xl bg-white/80 border border-slate-200/80 p-4 text-xs text-slate-600 space-y-1.5">
            <p class="font-semibold text-slate-800">Private SSC/HSC Tuition Examination Portal</p>
            <p>
                This portal is exclusively for enrolled tuition students and their teacher to conduct scheduled Math &amp; English MCQ and CQ exams and review graded results.
            </p>
            <p class="text-slate-500">
                <strong>Privacy Notice:</strong> Student usernames, exam answers, and uploaded scripts are used solely for academic evaluation within this private batch and are never shared with third parties.
            </p>
        </div>

        <p class="text-center text-xs text-slate-400 mt-4">
            SSC Tuition Exam Hub &middot; Asia/Dhaka Timezone
        </p>
    </div>
</body>
</html>
