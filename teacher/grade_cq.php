<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('teacher');

$examNo = (int)($_GET['exam_no'] ?? $_POST['exam_no'] ?? 0);
$saved  = false;

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['submission_id'])) {
    verify_csrf();
    $subId  = (int)$_POST['submission_id'];
    $qMarks = $_POST['q_marks'] ?? [];
    $score  = 0.0;

    foreach ($qMarks as $m) {
        $score += max(0.0, (float)$m);
    }

    $upd = $pdo->prepare('UPDATE submissions SET score = :score, is_graded = 1 WHERE id = :id');
    $upd->execute([':score' => $score, ':id' => $subId]);
    $saved = true;
}

$cqExams = $pdo->query("SELECT exam_no, subject, chapter_name FROM exams WHERE exam_type = 'CQ' ORDER BY exam_no DESC")->fetchAll();
if ($examNo <= 0 && !empty($cqExams)) {
    $examNo = (int)$cqExams[0]['exam_no'];
}

$questions   = [];
$submissions = [];

if ($examNo > 0) {
    $qStmt = $pdo->prepare('SELECT * FROM questions WHERE exam_no = :exam_no ORDER BY id ASC');
    $qStmt->execute([':exam_no' => $examNo]);
    $questions = $qStmt->fetchAll();

    $sStmt = $pdo->prepare(
        'SELECT s.*, u.full_name, u.username
         FROM submissions s
         JOIN users u ON s.student_id = u.id
         WHERE s.exam_no = :exam_no
         ORDER BY s.submitted_at ASC'
    );
    $sStmt->execute([':exam_no' => $examNo]);
    $submissions = $sStmt->fetchAll();
}

$pageTitle = 'Grade CQ Submissions';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
    <div>
        <h1 class="text-2xl font-bold text-slate-900">Grade CQ Submissions</h1>
        <p class="text-sm text-slate-500 mt-1">Review student answers side-by-side with your Model Answer and publish marks.</p>
    </div>
    <a href="dashboard.php" class="text-sm font-medium text-slate-600 hover:text-slate-900">&larr; Back to Dashboard</a>
</div>

<?php if ($saved): ?>
    <div class="mb-6 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
        <strong>Published!</strong> Marks saved and official solution unlocked for the student.
    </div>
<?php endif; ?>

<!-- Exam Selector -->
<form method="GET" class="bg-white rounded-2xl border border-slate-200 p-5 mb-6 shadow-sm flex flex-wrap items-center gap-4">
    <label class="text-sm font-semibold text-slate-700">Select CQ Exam:</label>
    <select name="exam_no" onchange="this.form.submit()"
            class="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500">
        <?php foreach ($cqExams as $ce):
            $lbl = 'Exam ' . str_pad((string)$ce['exam_no'], 2, '0', STR_PAD_LEFT) . ' — ' . $ce['subject'] . ': ' . $ce['chapter_name'];
        ?>
            <option value="<?= (int)$ce['exam_no'] ?>" <?= (int)$ce['exam_no'] === $examNo ? 'selected' : '' ?>>
                <?= htmlspecialchars($lbl, ENT_QUOTES, 'UTF-8') ?>
            </option>
        <?php endforeach; ?>
    </select>
</form>

<?php if (empty($submissions)): ?>
    <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        No CQ submissions found for this exam yet.
    </div>
<?php else: ?>
    <div class="space-y-8">
        <?php foreach ($submissions as $sub):
            $decoded = json_decode((string)$sub['answers_json'], true) ?: [];
            $textAns = $decoded['text'] ?? [];
            $files   = $decoded['files'] ?? [];
        ?>
            <form method="POST" class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
                <?= csrf_field() ?>
                <input type="hidden" name="exam_no" value="<?= $examNo ?>">
                <input type="hidden" name="submission_id" value="<?= (int)$sub['id'] ?>">

                <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <h2 class="text-lg font-bold text-slate-900">
                            <?= htmlspecialchars($sub['full_name'], ENT_QUOTES, 'UTF-8') ?>
                            <span class="text-xs font-normal text-slate-400">@<?= htmlspecialchars($sub['username'], ENT_QUOTES, 'UTF-8') ?></span>
                        </h2>
                        <p class="text-xs text-slate-500">Submitted: <?= date('d M Y, h:i A', strtotime($sub['submitted_at'])) ?></p>
                    </div>
                    <span class="px-3 py-1 rounded-full text-xs font-semibold <?= (int)$sub['is_graded'] === 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700' ?>">
                        <?= (int)$sub['is_graded'] === 1 ? 'Graded: ' . $sub['score'] . ' / ' . $sub['total_marks'] : 'Pending Review' ?>
                    </span>
                </div>

                <?php if (!empty($files)): ?>
                    <div class="rounded-xl bg-indigo-50/60 border border-indigo-200 p-4 text-sm">
                        <strong class="text-indigo-900">Uploaded Handwritten Script:</strong>
                        <?php foreach ($files as $f): ?>
                            <a href="../uploads/submissions/<?= urlencode($f) ?>" target="_blank"
                               class="ml-2 text-indigo-600 font-semibold underline">
                                <?= htmlspecialchars($f, ENT_QUOTES, 'UTF-8') ?>
                            </a>
                        <?php endforeach; ?>
                    </div>
                <?php endif; ?>

                <div class="space-y-5">
                    <?php foreach ($questions as $idx => $q):
                        $qid = (int)$q['id'];
                    ?>
                        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 rounded-xl border border-slate-200 p-4 bg-slate-50/40">
                            <div>
                                <div class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    CQ <?= $idx + 1 ?> &middot; Student's Answer
                                </div>
                                <p class="text-sm text-slate-800 whitespace-pre-line bg-white rounded-lg border border-slate-200 p-3 min-h-[80px]">
                                    <?= htmlspecialchars((string)($textAns[$qid] ?? 'No text answer provided.'), ENT_QUOTES, 'UTF-8') ?>
                                </p>
                            </div>
                            <div>
                                <div class="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">
                                    Teacher's Model Answer (Max <?= (int)$q['marks'] ?> marks)
                                </div>
                                <p class="text-sm text-slate-800 whitespace-pre-line bg-emerald-50/50 rounded-lg border border-emerald-200 p-3 min-h-[80px]">
                                    <?= htmlspecialchars($q['correct_answer'], ENT_QUOTES, 'UTF-8') ?>
                                </p>
                                <div class="mt-3 flex items-center gap-2">
                                    <label class="text-xs font-semibold text-slate-700">Award Marks:</label>
                                    <input type="number" step="0.5" min="0" max="<?= (int)$q['marks'] ?>"
                                           name="q_marks[]" value="<?= (int)$sub['is_graded'] === 1 ? '' : '0' ?>" required
                                           placeholder="0 - <?= (int)$q['marks'] ?>"
                                           class="w-24 px-3 py-1.5 rounded-lg border border-slate-300 text-sm">
                                </div>
                            </div>
                        </div>
                    <?php endforeach; ?>
                </div>

                <div class="flex justify-end">
                    <button type="submit"
                            class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition">
                        Publish Marks &amp; Unlock Solution
                    </button>
                </div>
            </form>
        <?php endforeach; ?>
    </div>
<?php endif; ?>

    </main>
</body>
</html>
