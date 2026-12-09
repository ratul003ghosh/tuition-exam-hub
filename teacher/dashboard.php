<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('teacher');

$pageTitle = 'Teacher Dashboard';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="mb-8">
    <h1 class="text-2xl font-bold text-slate-900">Teacher Dashboard</h1>
    <p class="text-sm text-slate-500 mt-1">Manage SSC Math &amp; English exams, questions, and student grading.</p>
</div>

<div class="grid grid-cols-1 md:grid-cols-3 gap-6">
    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div class="text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-2">Step 1 Ready</div>
        <h2 class="text-lg font-semibold text-slate-900">Exams &amp; Questions</h2>
        <p class="text-sm text-slate-500 mt-2">Create MCQ and CQ exams for Math &amp; English in upcoming steps.</p>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div class="text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-2">4 Students</div>
        <h2 class="text-lg font-semibold text-slate-900">Student Roster</h2>
        <p class="text-sm text-slate-500 mt-2">Accounts <code class="text-xs bg-slate-100 px-1.5 py-0.5 rounded">student1</code> to <code class="text-xs bg-slate-100 px-1.5 py-0.5 rounded">student4</code> are active.</p>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div class="text-xs font-semibold uppercase tracking-wider text-amber-600 mb-2">CQ Grading</div>
        <h2 class="text-lg font-semibold text-slate-900">Submissions Queue</h2>
        <p class="text-sm text-slate-500 mt-2">Review handwritten CQ uploads and publish scores.</p>
    </div>
</div>

    </main>
</body>
</html>
