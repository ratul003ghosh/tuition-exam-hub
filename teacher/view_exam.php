<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('teacher');

$examNo = (int)($_GET['exam_no'] ?? 0);
if ($examNo <= 0) {
    header('Location: dashboard.php');
    exit;
}

$examStmt = $pdo->prepare('SELECT * FROM exams WHERE exam_no = :exam_no LIMIT 1');
$examStmt->execute([':exam_no' => $examNo]);
$exam = $examStmt->fetch();

if (!$exam) {
    header('Location: dashboard.php');
    exit;
}

$qStmt = $pdo->prepare('SELECT * FROM questions WHERE exam_no = :exam_no ORDER BY id ASC');
$qStmt->execute([':exam_no' => $examNo]);
$questions = $qStmt->fetchAll();

$examLabel  = 'Exam ' . str_pad((string)$exam['exam_no'], 2, '0', STR_PAD_LEFT);
$totalMarks = array_sum(array_column($questions, 'marks'));
$created    = isset($_GET['created']);

$pageTitle = $examLabel . ' — Question & Answer Key';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 print:hidden">
    <a href="dashboard.php" class="text-sm font-medium text-slate-600 hover:text-slate-900">&larr; Back to Dashboard</a>
    <button onclick="window.print()"
            class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition">
        Print Exam Paper &amp; Key
    </button>
</div>

<?php if ($created): ?>
    <div class="mb-6 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 print:hidden">
        <strong>Saved!</strong> <?= $examLabel ?> and its answer key have been permanently archived.
    </div>
<?php endif; ?>

<div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 print:shadow-none print:border-0 print:p-0">
    <!-- Standardized Exam Header -->
    <div class="border-b-2 border-slate-900 pb-5 mb-6 text-center">
        <div class="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-1">SSC Tuition Exam Portal</div>
        <h1 class="text-2xl font-bold text-slate-900">
            <?= $examLabel ?> &mdash; <?= htmlspecialchars($exam['subject'], ENT_QUOTES, 'UTF-8') ?> (<?= htmlspecialchars($exam['exam_type'], ENT_QUOTES, 'UTF-8') ?>)
        </h1>
        <p class="text-base font-medium text-slate-700 mt-1">
            Chapter: <?= htmlspecialchars($exam['chapter_name'], ENT_QUOTES, 'UTF-8') ?>
        </p>
        <div class="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-xs text-slate-500">
            <span><strong>Date:</strong> <?= date('d M Y', strtotime($exam['start_time'])) ?></span>
            <span><strong>Time:</strong> <?= date('h:i A', strtotime($exam['start_time'])) ?> &ndash; <?= date('h:i A', strtotime($exam['end_time'])) ?></span>
            <span><strong>Duration:</strong> <?= (int)$exam['duration_mins'] ?> mins</span>
            <span><strong>Total Marks:</strong> <?= (int)$totalMarks ?></span>
        </div>
    </div>

    <!-- Questions List -->
    <div class="space-y-6">
        <?php foreach ($questions as $idx => $q): ?>
            <div class="rounded-xl border border-slate-200 p-5 break-inside-avoid">
                <div class="flex items-start justify-between gap-4 mb-3">
                    <div class="font-semibold text-slate-900">
                        <span class="mr-2 text-indigo-600">Q<?= $idx + 1 ?>.</span>
                        <?= nl2br(htmlspecialchars($q['question_text'], ENT_QUOTES, 'UTF-8')) ?>
                    </div>
                    <span class="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                        <?= (int)$q['marks'] ?> <?= (int)$q['marks'] === 1 ? 'mark' : 'marks' ?>
                    </span>
                </div>

                <?php if ($q['q_type'] === 'MCQ'): ?>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
                        <?php foreach (['A' => $q['opt_a'], 'B' => $q['opt_b'], 'C' => $q['opt_c'], 'D' => $q['opt_d']] as $letter => $optText):
                            $isCorrect = ($q['correct_answer'] === $letter);
                            $cls = $isCorrect
                                ? 'border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold'
                                : 'border-slate-200 bg-slate-50/50 text-slate-700';
                        ?>
                            <div class="px-3.5 py-2 rounded-lg border text-sm flex items-center justify-between <?= $cls ?>">
                                <span><strong><?= $letter ?>.</strong> <?= htmlspecialchars((string)$optText, ENT_QUOTES, 'UTF-8') ?></span>
                                <?php if ($isCorrect): ?>
                                    <span class="text-xs font-bold text-emerald-700">Correct</span>
                                <?php endif; ?>
                            </div>
                        <?php endforeach; ?>
                    </div>
                <?php elseif ($q['q_type'] === 'TF'): ?>
                    <div class="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-sm text-emerald-800 font-semibold">
                        Correct Answer: <?= htmlspecialchars($q['correct_answer'], ENT_QUOTES, 'UTF-8') ?>
                    </div>
                <?php else: ?>
                    <div class="mt-3 rounded-lg bg-emerald-50/70 border border-emerald-200 p-4">
                        <div class="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">Teacher's Model Answer / Solution</div>
                        <div class="text-sm text-slate-800 whitespace-pre-line"><?= htmlspecialchars($q['correct_answer'], ENT_QUOTES, 'UTF-8') ?></div>
                    </div>
                <?php endif; ?>
            </div>
        <?php endforeach; ?>
    </div>
</div>

    </main>
</body>
</html>
