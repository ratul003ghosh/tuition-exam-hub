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
    'SELECT e.*, s.answers_json, s.score, s.total_marks, s.is_graded, s.submitted_at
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

$examLabel = 'Exam ' . str_pad((string)$record['exam_no'], 2, '0', STR_PAD_LEFT);
$pageTitle = $examLabel . ' — CQ Review';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="mb-6">
    <a href="dashboard.php" class="text-sm font-medium text-slate-600 hover:text-slate-900">&larr; Back to Dashboard</a>
</div>

<?php if ((int)$record['is_graded'] === 0): ?>
    <div class="max-w-lg mx-auto bg-white rounded-2xl border border-amber-200 p-8 text-center shadow-sm mt-8">
        <div class="text-xs font-bold uppercase tracking-wider text-amber-600 mb-2"><?= $examLabel ?></div>
        <h1 class="text-2xl font-bold text-slate-900">Submitted &mdash; Waiting for Teacher's Evaluation</h1>
        <p class="text-sm text-slate-600 mt-3">
            Your answers were received on <?= date('d M Y, h:i A', strtotime($record['submitted_at'])) ?>.
            The official Model Answer will unlock once your teacher grades your submission.
        </p>
    </div>
    </main></body></html>
    <?php exit;
endif;

$qStmt = $pdo->prepare('SELECT * FROM questions WHERE exam_no = :exam_no ORDER BY id ASC');
$qStmt->execute([':exam_no' => $examNo]);
$questions = $qStmt->fetchAll();

$decoded = json_decode((string)$record['answers_json'], true) ?: [];
$textAns = $decoded['text'] ?? [];

$watermarkText = sprintf(
    '%s (@%s) | %s | %s',
    $_SESSION['full_name'] ?? 'Student',
    $_SESSION['username'] ?? '',
    $examLabel,
    date('d M Y H:i')
);
?>

<style>
    .protected-paper { user-select: none; -webkit-user-select: none; position: relative; }
    @media print { body { display: none !important; } }
</style>

<div class="bg-white rounded-2xl border border-slate-200 p-6 mb-8 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
    <div>
        <div class="text-xs font-bold uppercase tracking-wider text-indigo-600"><?= $examLabel ?> &middot; Graded CQ</div>
        <h1 class="text-2xl font-bold text-slate-900 mt-1">
            <?= htmlspecialchars($record['subject'], ENT_QUOTES, 'UTF-8') ?> &mdash; <?= htmlspecialchars($record['chapter_name'], ENT_QUOTES, 'UTF-8') ?>
        </h1>
    </div>
    <div class="px-6 py-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center shrink-0">
        <div class="text-xs font-semibold uppercase tracking-wider text-emerald-700">Awarded Marks</div>
        <div class="text-3xl font-bold text-emerald-900 mt-0.5">
            <?= number_format((float)$record['score'], 1) ?> / <?= number_format((float)$record['total_marks'], 1) ?>
        </div>
    </div>
</div>

<div class="protected-paper space-y-6">
    <div aria-hidden="true"
         class="pointer-events-none fixed inset-0 z-50 flex flex-wrap items-center justify-center gap-16 opacity-[0.07] -rotate-12 select-none overflow-hidden">
        <?php for ($w = 0; $w < 12; $w++): ?>
            <span class="text-sm font-bold text-slate-900 whitespace-nowrap">
                <?= htmlspecialchars($watermarkText, ENT_QUOTES, 'UTF-8') ?>
            </span>
        <?php endfor; ?>
    </div>

    <?php foreach ($questions as $idx => $q):
        $qid = (int)$q['id'];
    ?>
        <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div class="font-semibold text-slate-900">
                <span class="text-indigo-600 mr-2">CQ <?= $idx + 1 ?>.</span>
                <?= nl2br(htmlspecialchars($q['question_text'], ENT_QUOTES, 'UTF-8')) ?>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <div class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Your Submitted Answer</div>
                    <div class="text-sm text-slate-800 whitespace-pre-line">
                        <?= htmlspecialchars((string)($textAns[$qid] ?? 'No text answer provided.'), ENT_QUOTES, 'UTF-8') ?>
                    </div>
                </div>

                <div class="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <div class="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">Teacher's Official Model Answer</div>
                    <div class="text-sm text-slate-800 whitespace-pre-line">
                        <?= htmlspecialchars($q['correct_answer'], ENT_QUOTES, 'UTF-8') ?>
                    </div>
                </div>
            </div>
        </div>
    <?php endforeach; ?>
</div>

<script>
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('keydown', e => {
    if (e.key === 'PrintScreen') navigator.clipboard?.writeText('').catch(() => {});
    if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'u', 's', 'p'].includes(e.key.toLowerCase())) {
        e.preventDefault();
    }
});
</script>

    </main>
</body>
</html>
