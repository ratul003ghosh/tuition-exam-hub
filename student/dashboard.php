<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('student');

$studentId = current_user_id();

// Example student-scoped query: students can only query their own submissions
$stmt = $pdo->prepare('SELECT COUNT(*) AS total_submissions FROM submissions WHERE student_id = :student_id');
$stmt->execute([':student_id' => $studentId]);
$submissionCount = (int)($stmt->fetch()['total_submissions'] ?? 0);

$pageTitle = 'Student Dashboard';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="mb-8">
    <h1 class="text-2xl font-bold text-slate-900">Student Dashboard</h1>
    <p class="text-sm text-slate-500 mt-1">View upcoming SSC Math &amp; English exams and your results.</p>
</div>

<div class="grid grid-cols-1 md:grid-cols-2 gap-6">
    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div class="text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-2">Available Exams</div>
        <h2 class="text-lg font-semibold text-slate-900">Math &amp; English</h2>
        <p class="text-sm text-slate-500 mt-2">Scheduled MCQ and CQ exams will appear here once published by your teacher.</p>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div class="text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-2">My Progress</div>
        <h2 class="text-lg font-semibold text-slate-900">Completed Submissions: <?= $submissionCount ?></h2>
        <p class="text-sm text-slate-500 mt-2">Your graded results and answer reviews will be listed here.</p>
    </div>
</div>

    </main>
</body>
</html>
