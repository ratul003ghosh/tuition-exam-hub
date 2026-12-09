<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('student');

$studentId = current_user_id();
$examNo    = (int)($_GET['exam_no'] ?? 0);

if ($examNo <= 0) {
    header('Location: dashboard.php');
    exit;
}

$stmt = $pdo->prepare(
    'SELECT e.*, s.answers_json, s.score, s.total_marks, s.submitted_at
     FROM exams e
     JOIN submissions s ON e.exam_no = s.exam_no
     WHERE e.exam_no = :exam_no AND s.student_id = :student_id
     LIMIT 1'
);
$stmt->execute([':exam_no' => $examNo, ':student_id' => $studentId]);
$record = $stmt->fetch();

if (!$record) {
    header('Location: dashboard.php');
    exit;
}

$qStmt = $pdo->prepare('SELECT * FROM questions WHERE exam_no = :exam_no ORDER BY id ASC');
$qStmt->execute([':exam_no' => $examNo]);
$questions = $qStmt->fetchAll();

$studentAnswers = json_decode((string)$record['answers_json'], true) ?: [];
$examLabel      = 'Exam ' . str_pad((string)$record['exam_no'], 2, '0', STR_PAD_LEFT);
$pct            = (float)$record['total_marks'] > 0
    ? ((float)$record['score'] / (float)$record['total_marks']) * 100
    : 0;

$pageTitle = $examLabel . ' — Result & Review';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="mb-6">
    <a href="dashboard.php" class="text-sm font-medium text-slate-600 hover:text-slate-900">&larr; Back to Dashboard</a>
</div>

<!-- Score Badge Header -->
<div class="bg-white rounded-2xl border border-slate-200 p-6 mb-8 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
    <div>
        <div class="text-xs font-bold uppercase tracking-wider text-indigo-600"><?= $examLabel ?> &middot; Result</div>
        <h1 class="text-2xl font-bold text-slate-900 mt-1">
            <?= htmlspecialchars($record['subject'], ENT_QUOTES, 'UTF-8') ?> &mdash; <?= htmlspecialchars($record['chapter_name'], ENT_QUOTES, 'UTF-8') ?>
        </h1>
        <p class="text-xs text-slate-500 mt-1">
            Submitted on <?= date('d M Y, h:i A', strtotime($record['submitted_at'])) ?>
        </p>
    </div>

    <div class="px-6 py-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-center shrink-0">
        <div class="text-xs font-semibold uppercase tracking-wider text-indigo-600">Final Score</div>
        <div class="text-3xl font-bold text-indigo-900 mt-0.5">
            <?= number_format((float)$record['score'], 1) ?> / <?= number_format((float)$record['total_marks'], 1) ?>
        </div>
        <div class="text-xs font-semibold text-indigo-700 mt-0.5"><?= number_format($pct, 1) ?>%</div>
    </div>
</div>

<!-- Question-by-Question Review -->
<div class="space-y-5">
    <?php foreach ($questions as $idx => $q):
        $qid        = (int)$q['id'];
        $selected   = $studentAnswers[$qid] ?? '';
        $correct    = trim((string)$q['correct_answer']);
        $isCorrect  = ($selected !== '' && strcasecmp($selected, $correct) === 0);
        $cardBorder = $isCorrect ? 'border-emerald-200' : 'border-rose-200';
        $selBadge   = $isCorrect
            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
            : 'bg-rose-100 text-rose-800 border-rose-300';
    ?>
        <div class="bg-white rounded-2xl border <?= $cardBorder ?> p-6 shadow-sm">
            <div class="flex items-start justify-between gap-4 mb-3">
                <div class="font-semibold text-slate-900">
                    <span class="text-indigo-600 mr-2">Q<?= $idx + 1 ?>.</span>
                    <?= nl2br(htmlspecialchars($q['question_text'], ENT_QUOTES, 'UTF-8')) ?>
                </div>
                <span class="shrink-0 text-xs font-bold px-2.5 py-1 rounded-lg <?= $isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700' ?>">
                    <?= $isCorrect ? '+' . (int)$q['marks'] : '0' ?> / <?= (int)$q['marks'] ?>
                </span>
            </div>

            <div class="mt-3 flex flex-wrap items-center gap-3 text-sm">
                <div class="px-3.5 py-1.5 rounded-lg border <?= $selBadge ?> font-medium">
                    Your Answer: <strong><?= $selected !== '' ? htmlspecialchars($selected, ENT_QUOTES, 'UTF-8') : 'Not Answered' ?></strong>
                </div>

                <div class="px-3.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 font-medium">
                    Correct Answer: <strong><?= htmlspecialchars($correct, ENT_QUOTES, 'UTF-8') ?></strong>
                </div>
            </div>
        </div>
    <?php endforeach; ?>
</div>

    </main>
</body>
</html>
