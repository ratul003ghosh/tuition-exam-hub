<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('teacher');

$totalExams = (int)$pdo->query('SELECT COUNT(*) FROM exams')->fetchColumn();
$activeExams = (int)$pdo->query('SELECT COUNT(*) FROM exams WHERE end_time >= NOW()')->fetchColumn();
$pendingCq = (int)$pdo->query(
    "SELECT COUNT(*) FROM submissions s
     JOIN exams e ON s.exam_no = e.exam_no
     WHERE e.exam_type = 'CQ' AND s.is_graded = 0"
)->fetchColumn();

$students = $pdo->query(
    "SELECT u.id, u.full_name, u.username,
            COUNT(s.id) AS graded_count,
            COALESCE(AVG(CASE WHEN s.total_marks > 0 THEN (s.score / s.total_marks) * 100 ELSE NULL END), 0) AS avg_pct
     FROM users u
     LEFT JOIN submissions s ON u.id = s.student_id AND s.is_graded = 1
     WHERE u.role = 'student'
     GROUP BY u.id, u.full_name, u.username
     ORDER BY u.id ASC"
)->fetchAll();

$exams = $pdo->query('SELECT * FROM exams ORDER BY exam_no DESC')->fetchAll();

$pageTitle = 'Teacher Dashboard';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
    <div>
        <h1 class="text-2xl font-bold text-slate-900">Teacher Dashboard</h1>
        <p class="text-sm text-slate-500 mt-1">Manage SSC Math &amp; English exams, question bank, and student grading.</p>
    </div>
    <a href="create_exam.php"
       class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm shadow-indigo-200 transition">
        <span>+ Create New Exam</span>
    </a>
</div>

<!-- Summary Cards -->
<div class="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div class="text-xs font-semibold uppercase tracking-wider text-indigo-600">Total Exams Created</div>
        <div class="text-3xl font-bold text-slate-900 mt-2"><?= $totalExams ?></div>
        <p class="text-xs text-slate-500 mt-1">Permanent archive in question bank</p>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div class="text-xs font-semibold uppercase tracking-wider text-emerald-600">Active / Upcoming Exams</div>
        <div class="text-3xl font-bold text-slate-900 mt-2"><?= $activeExams ?></div>
        <p class="text-xs text-slate-500 mt-1">Deadline not yet passed</p>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div class="text-xs font-semibold uppercase tracking-wider text-amber-600">Pending CQ Reviews</div>
        <div class="text-3xl font-bold text-slate-900 mt-2"><?= $pendingCq ?></div>
        <p class="text-xs text-slate-500 mt-1">Handwritten submissions awaiting marks</p>
    </div>
</div>

<!-- 4 SSC Students Overview -->
<div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm mb-8">
    <h2 class="text-base font-semibold text-slate-900 mb-4">SSC Student Roster &amp; Overall Averages</h2>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <?php foreach ($students as $st): ?>
            <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div class="flex items-center justify-between">
                    <span class="font-semibold text-slate-900 text-sm">
                        <?= htmlspecialchars($st['full_name'], ENT_QUOTES, 'UTF-8') ?>
                    </span>
                    <span class="text-xs text-slate-400">@<?= htmlspecialchars($st['username'], ENT_QUOTES, 'UTF-8') ?></span>
                </div>
                <div class="mt-3 flex items-baseline justify-between">
                    <span class="text-2xl font-bold text-indigo-600">
                        <?= number_format((float)$st['avg_pct'], 1) ?>%
                    </span>
                    <span class="text-xs text-slate-500"><?= (int)$st['graded_count'] ?> graded</span>
                </div>
            </div>
        <?php endforeach; ?>
    </div>
</div>

<!-- Standardized Exams Table -->
<div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
    <div class="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <h2 class="text-base font-semibold text-slate-900">All Created Exams</h2>
        <span class="text-xs text-slate-500"><?= count($exams) ?> total</span>
    </div>

    <?php if (empty($exams)): ?>
        <div class="p-10 text-center text-slate-500 text-sm">
            No exams created yet. Click <a href="create_exam.php" class="text-indigo-600 font-semibold hover:underline">+ Create New Exam</a> to get started.
        </div>
    <?php else: ?>
        <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
                <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <th class="px-6 py-3.5">Exam No</th>
                        <th class="px-6 py-3.5">Subject</th>
                        <th class="px-6 py-3.5">Chapter Name</th>
                        <th class="px-6 py-3.5">Type</th>
                        <th class="px-6 py-3.5">Scheduled</th>
                        <th class="px-6 py-3.5">Deadline</th>
                        <th class="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-200 text-sm">
                    <?php foreach ($exams as $ex):
                        $examLabel = 'Exam ' . str_pad((string)$ex['exam_no'], 2, '0', STR_PAD_LEFT);
                        $subjBadge = $ex['subject'] === 'Math'
                            ? 'bg-sky-100 text-sky-700'
                            : 'bg-purple-100 text-purple-700';
                        $typeBadge = $ex['exam_type'] === 'MCQ'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700';
                    ?>
                        <tr class="hover:bg-slate-50/80 transition">
                            <td class="px-6 py-4 font-semibold text-slate-900 whitespace-nowrap"><?= $examLabel ?></td>
                            <td class="px-6 py-4 whitespace-nowrap">
                                <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold <?= $subjBadge ?>">
                                    <?= htmlspecialchars($ex['subject'], ENT_QUOTES, 'UTF-8') ?>
                                </span>
                            </td>
                            <td class="px-6 py-4 text-slate-700 font-medium">
                                <?= htmlspecialchars($ex['chapter_name'], ENT_QUOTES, 'UTF-8') ?>
                            </td>
                            <td class="px-6 py-4 whitespace-nowrap">
                                <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold <?= $typeBadge ?>">
                                    <?= htmlspecialchars($ex['exam_type'], ENT_QUOTES, 'UTF-8') ?>
                                </span>
                            </td>
                            <td class="px-6 py-4 text-slate-600 whitespace-nowrap">
                                <?= date('d M Y, h:i A', strtotime($ex['start_time'])) ?>
                            </td>
                            <td class="px-6 py-4 text-slate-600 whitespace-nowrap">
                                <?= date('d M Y, h:i A', strtotime($ex['end_time'])) ?>
                            </td>
                            <td class="px-6 py-4 text-right whitespace-nowrap space-x-2">
                                <a href="view_exam.php?exam_no=<?= (int)$ex['exam_no'] ?>"
                                   class="inline-block px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition">
                                    View Question &amp; Answer Key
                                </a>
                                <a href="grade_cq.php?exam_no=<?= (int)$ex['exam_no'] ?>"
                                   class="inline-block px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">
                                    View Results / Grade
                                </a>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        </div>
    <?php endif; ?>
</div>

    </main>
</body>
</html>
