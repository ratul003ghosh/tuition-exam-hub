<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('student');

$studentId = current_user_id();

$stmt = $pdo->prepare(
    'SELECT e.*,
            s.id AS submission_id,
            s.score,
            s.total_marks,
            s.is_graded,
            s.submitted_at
     FROM exams e
     LEFT JOIN submissions s
       ON e.exam_no = s.exam_no AND s.student_id = :student_id
     ORDER BY e.exam_no DESC'
);
$stmt->execute([':student_id' => $studentId]);
$allExams = $stmt->fetchAll();

$now = time();
$liveExams = [];
$upcomingExams = [];
$completedExams = [];

foreach ($allExams as $ex) {
    if ($ex['submission_id'] !== null) {
        $completedExams[] = $ex;
    } elseif (strtotime($ex['start_time']) <= $now && strtotime($ex['end_time']) >= $now) {
        $liveExams[] = $ex;
    } elseif (strtotime($ex['start_time']) > $now) {
        $upcomingExams[] = $ex;
    }
}

$pageTitle = 'Student Dashboard';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="mb-8">
    <h1 class="text-2xl font-bold text-slate-900">Student Dashboard</h1>
    <p class="text-sm text-slate-500 mt-1">Your personal SSC Math &amp; English exams and results.</p>
</div>

<!-- 1. Live / Available Exams -->
<section class="mb-10">
    <div class="flex items-center gap-2 mb-4">
        <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
        <h2 class="text-lg font-semibold text-slate-900">Live / Available Exams</h2>
    </div>

    <?php if (empty($liveExams)): ?>
        <div class="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
            No live exams available right now.
        </div>
    <?php else: ?>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            <?php foreach ($liveExams as $ex):
                $examLabel = 'Exam ' . str_pad((string)$ex['exam_no'], 2, '0', STR_PAD_LEFT);
                $takeUrl   = $ex['exam_type'] === 'MCQ'
                    ? 'take_mcq.php?exam_no=' . (int)$ex['exam_no']
                    : 'take_cq.php?exam_no=' . (int)$ex['exam_no'];
            ?>
                <div class="bg-white rounded-2xl border border-emerald-200 p-6 shadow-sm flex flex-col justify-between">
                    <div>
                        <div class="flex items-center justify-between gap-2 mb-2">
                            <span class="text-xs font-bold uppercase tracking-wider text-indigo-600"><?= $examLabel ?></span>
                            <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                                <?= htmlspecialchars($ex['subject'], ENT_QUOTES, 'UTF-8') ?> &middot; <?= htmlspecialchars($ex['exam_type'], ENT_QUOTES, 'UTF-8') ?>
                            </span>
                        </div>
                        <h3 class="text-lg font-semibold text-slate-900">
                            <?= htmlspecialchars($ex['chapter_name'], ENT_QUOTES, 'UTF-8') ?>
                        </h3>
                        <p class="text-xs text-slate-500 mt-2">
                            Deadline: <?= date('d M Y, h:i A', strtotime($ex['end_time'])) ?> &middot; <?= (int)$ex['duration_mins'] ?> mins
                        </p>
                    </div>
                    <div class="mt-5">
                        <a href="<?= $takeUrl ?>"
                           class="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition">
                            Start Exam Now &rarr;
                        </a>
                    </div>
                </div>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>
</section>

<!-- 2. Upcoming Scheduled Exams -->
<section class="mb-10">
    <h2 class="text-lg font-semibold text-slate-900 mb-4">Upcoming Scheduled Exams</h2>

    <?php if (empty($upcomingExams)): ?>
        <div class="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
            No upcoming exams scheduled.
        </div>
    <?php else: ?>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            <?php foreach ($upcomingExams as $ex):
                $examLabel = 'Exam ' . str_pad((string)$ex['exam_no'], 2, '0', STR_PAD_LEFT);
            ?>
                <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm opacity-90">
                    <div class="flex items-center justify-between gap-2 mb-2">
                        <span class="text-xs font-bold uppercase tracking-wider text-slate-500"><?= $examLabel ?></span>
                        <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                            <?= htmlspecialchars($ex['subject'], ENT_QUOTES, 'UTF-8') ?> &middot; <?= htmlspecialchars($ex['exam_type'], ENT_QUOTES, 'UTF-8') ?>
                        </span>
                    </div>
                    <h3 class="text-base font-semibold text-slate-900">
                        <?= htmlspecialchars($ex['chapter_name'], ENT_QUOTES, 'UTF-8') ?>
                    </h3>
                    <p class="text-xs text-slate-500 mt-2">
                        Releases on: <strong><?= date('d M Y, h:i A', strtotime($ex['start_time'])) ?></strong>
                    </p>
                    <div class="mt-4">
                        <span class="inline-flex items-center justify-center w-full px-4 py-2 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold cursor-not-allowed">
                            Locked until start time
                        </span>
                    </div>
                </div>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>
</section>

<!-- 3. Completed Exams & Results -->
<section>
    <h2 class="text-lg font-semibold text-slate-900 mb-4">Completed Exams &amp; Results</h2>

    <?php if (empty($completedExams)): ?>
        <div class="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
            You have not completed any exams yet.
        </div>
    <?php else: ?>
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                            <th class="px-6 py-3.5">Exam</th>
                            <th class="px-6 py-3.5">Subject</th>
                            <th class="px-6 py-3.5">Chapter</th>
                            <th class="px-6 py-3.5">Score</th>
                            <th class="px-6 py-3.5 text-right">Action</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200 text-sm">
                        <?php foreach ($completedExams as $ex):
                            $examLabel = 'Exam ' . str_pad((string)$ex['exam_no'], 2, '0', STR_PAD_LEFT);
                            $reviewUrl = $ex['exam_type'] === 'MCQ'
                                ? 'review_mcq.php?exam_no=' . (int)$ex['exam_no']
                                : 'review_cq.php?exam_no=' . (int)$ex['exam_no'];
                        ?>
                            <tr class="hover:bg-slate-50/80">
                                <td class="px-6 py-4 font-semibold text-slate-900 whitespace-nowrap"><?= $examLabel ?></td>
                                <td class="px-6 py-4 whitespace-nowrap"><?= htmlspecialchars($ex['subject'], ENT_QUOTES, 'UTF-8') ?></td>
                                <td class="px-6 py-4 text-slate-700"><?= htmlspecialchars($ex['chapter_name'], ENT_QUOTES, 'UTF-8') ?></td>
                                <td class="px-6 py-4 font-semibold whitespace-nowrap">
                                    <?php if ((int)$ex['is_graded'] === 1): ?>
                                        <span class="text-emerald-700"><?= number_format((float)$ex['score'], 1) ?> / <?= number_format((float)$ex['total_marks'], 1) ?></span>
                                    <?php else: ?>
                                        <span class="text-amber-600">Pending Review</span>
                                    <?php endif; ?>
                                </td>
                                <td class="px-6 py-4 text-right whitespace-nowrap">
                                    <a href="<?= $reviewUrl ?>"
                                       class="inline-block px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition">
                                        Review Answers
                                    </a>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </div>
    <?php endif; ?>
</section>

    </main>
</body>
</html>
