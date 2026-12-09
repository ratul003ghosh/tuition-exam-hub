<?php
declare(strict_types=1);

$pageTitle = $pageTitle ?? 'SSC Exam Portal';
$fullName  = htmlspecialchars($_SESSION['full_name'] ?? 'User', ENT_QUOTES, 'UTF-8');
$role      = $_SESSION['role'] ?? '';
$roleLabel = $role === 'teacher' ? 'Teacher' : 'Student';
$badgeCls  = $role === 'teacher'
    ? 'bg-indigo-100 text-indigo-700 border-indigo-200'
    : 'bg-emerald-100 text-emerald-700 border-emerald-200';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= htmlspecialchars($pageTitle, ENT_QUOTES, 'UTF-8') ?> — SSC Exam Portal</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-slate-50 text-slate-800 antialiased">
    <nav class="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center shadow-sm">
                    S
                </div>
                <div>
                    <span class="font-semibold text-slate-900 tracking-tight">SSC Exam Portal</span>
                    <span class="hidden sm:inline-block text-xs text-slate-400 ml-2">Math &amp; English</span>
                </div>
            </div>

            <div class="flex items-center gap-3 sm:gap-4">
                <?php if ($role === 'teacher'): ?>
                    <a href="../teacher/manage_students.php"
                       class="text-sm font-medium text-indigo-600 hover:text-indigo-800 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 transition">
                        Manage Students
                    </a>
                <?php endif; ?>
                <div class="flex items-center gap-2">
                    <span class="text-sm font-medium text-slate-700"><?= $fullName ?></span>
                    <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full border <?= $badgeCls ?>">
                        <?= $roleLabel ?>
                    </span>
                </div>
                <a href="../auth/change_password.php"
                   class="text-sm font-medium text-slate-600 hover:text-indigo-600 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-indigo-200 hover:bg-indigo-50 transition">
                    Change Password
                </a>
                <a href="../auth/logout.php"
                   class="text-sm font-medium text-slate-600 hover:text-rose-600 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-rose-200 hover:bg-rose-50 transition">
                    Logout
                </a>
            </div>
        </div>
    </nav>
    <main class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
