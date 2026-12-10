<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('student');

$studentId = current_user_id();
$examNo    = (int)($_GET['exam_no'] ?? $_POST['exam_no'] ?? 0);

if ($examNo <= 0) {
    header('Location: dashboard.php');
    exit;
}

// Single-attempt lock
$subCheck = $pdo->prepare('SELECT id FROM submissions WHERE exam_no = :exam_no AND student_id = :student_id LIMIT 1');
$subCheck->execute([':exam_no' => $examNo, ':student_id' => $studentId]);
if ($subCheck->fetch()) {
    header('Location: review_cq.php?exam_no=' . $examNo);
    exit;
}

$examStmt = $pdo->prepare("SELECT * FROM exams WHERE exam_no = :exam_no AND exam_type = 'CQ' LIMIT 1");
$examStmt->execute([':exam_no' => $examNo]);
$exam = $examStmt->fetch();

if (!$exam) {
    header('Location: dashboard.php');
    exit;
}

$now       = time();
$startTime = strtotime($exam['start_time']);
$endTime   = strtotime($exam['end_time']);
$examLabel = 'Exam ' . str_pad((string)$exam['exam_no'], 2, '0', STR_PAD_LEFT);
$error     = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    if ($now < $startTime || $now > $endTime) {
        $error = 'Submission window is closed.';
    } else {
        $qStmt = $pdo->prepare('SELECT id, marks FROM questions WHERE exam_no = :exam_no ORDER BY id ASC');
        $qStmt->execute([':exam_no' => $examNo]);
        $questions = $qStmt->fetchAll();

        $textAnswers = $_POST['answers'] ?? [];
        $savedText   = [];
        $savedFiles  = [];
        $totalMarks  = 0.0;

        $uploadDir = __DIR__ . '/../uploads/submissions/';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0755, true);
        }

        foreach ($questions as $q) {
            $qid = (int)$q['id'];
            $totalMarks += (float)$q['marks'];
            $savedText[$qid] = trim((string)($textAnswers[$qid] ?? ''));
        }

        if (isset($_FILES['submission_file']) && $_FILES['submission_file']['error'] === UPLOAD_ERR_OK) {
            $tmpName  = $_FILES['submission_file']['tmp_name'];
            $origName = basename($_FILES['submission_file']['name']);
            $ext      = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
            $allowed  = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];

            if (in_array($ext, $allowed, true) && $_FILES['submission_file']['size'] <= 10 * 1024 * 1024) {
                $newName = sprintf('exam%d_student%d_%s.%s', $examNo, $studentId, bin2hex(random_bytes(16)), $ext);
                if (move_uploaded_file($tmpName, $uploadDir . $newName)) {
                    $savedFiles[] = $newName;
                }
            } else {
                $error = 'Invalid file type or size (max 10MB; JPG, PNG, WEBP, PDF allowed).';
            }
        }

        if ($error === null) {
            $payload = json_encode(['text' => $savedText, 'files' => $savedFiles], JSON_UNESCAPED_UNICODE);
            $ins = $pdo->prepare(
                'INSERT INTO submissions (exam_no, student_id, answers_json, score, total_marks, is_graded)
                 VALUES (:exam_no, :student_id, :answers_json, 0, :total_marks, 0)'
            );
            $ins->execute([
                ':exam_no'      => $examNo,
                ':student_id'   => $studentId,
                ':answers_json' => $payload,
                ':total_marks'  => $totalMarks,
            ]);

            header('Location: review_cq.php?exam_no=' . $examNo);
            exit;
        }
    }
}

$pageTitle = $examLabel . ' — CQ Exam';
require_once __DIR__ . '/../includes/header.php';

if ($now < $startTime): ?>
    <div class="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm mt-8">
        <div class="text-xs font-bold uppercase tracking-wider text-amber-600 mb-2"><?= $examLabel ?></div>
        <h1 class="text-2xl font-bold text-slate-900">Exam Not Started Yet</h1>
        <p class="text-sm text-slate-600 mt-3">
            This Creative Question exam will unlock on:<br>
            <strong class="text-slate-900 text-base"><?= date('d M Y, h:i A', $startTime) ?></strong>
        </p>
        <a href="dashboard.php" class="inline-block mt-6 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold">
            &larr; Back to Dashboard
        </a>
    </div>
    </main></body></html>
    <?php exit;
endif;

if ($now > $endTime): ?>
    <div class="max-w-lg mx-auto bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-sm mt-8">
        <div class="text-xs font-bold uppercase tracking-wider text-rose-600 mb-2"><?= $examLabel ?></div>
        <h1 class="text-2xl font-bold text-slate-900">Deadline Passed</h1>
        <p class="text-sm text-slate-600 mt-3">
            The submission deadline (<?= date('d M Y, h:i A', $endTime) ?>) has passed.
        </p>
        <a href="dashboard.php" class="inline-block mt-6 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold">
            &larr; Back to Dashboard
        </a>
    </div>
    </main></body></html>
    <?php exit;
endif;

$qStmt = $pdo->prepare('SELECT id, question_text, marks FROM questions WHERE exam_no = :exam_no ORDER BY id ASC');
$qStmt->execute([':exam_no' => $examNo]);
$questions = $qStmt->fetchAll();

$watermarkText = sprintf(
    '%s (@%s) | %s | %s',
    $_SESSION['full_name'] ?? 'Student',
    $_SESSION['username'] ?? '',
    $examLabel,
    date('d M Y H:i')
);
?>

<style>
    .protected-paper {
        user-select: none;
        -webkit-user-select: none;
        position: relative;
        overflow: hidden;
    }
    @media print {
        body { display: none !important; }
    }
</style>

<!-- Warning Toast & Focus Counter -->
<div class="flex flex-wrap items-center justify-between gap-3 mb-6">
    <div>
        <div class="text-xs font-bold uppercase tracking-wider text-indigo-600"><?= $examLabel ?> &middot; CQ</div>
        <h1 class="text-2xl font-bold text-slate-900">
            <?= htmlspecialchars($exam['subject'], ENT_QUOTES, 'UTF-8') ?> &mdash; <?= htmlspecialchars($exam['chapter_name'], ENT_QUOTES, 'UTF-8') ?>
        </h1>
        <p class="text-xs text-slate-500 mt-1">Deadline: <?= date('d M Y, h:i A', $endTime) ?></p>
    </div>
    <div class="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
        Tab/Focus Warnings: <span id="warnCount">0</span>
    </div>
</div>

<div id="toastAlert" class="hidden fixed bottom-5 right-5 z-50 bg-rose-600 text-white px-4 py-3 rounded-xl shadow-lg text-sm font-semibold">
    Action blocked: Screenshots, copying, and printing are disabled during the exam.
</div>

<?php if ($error): ?>
    <div class="mb-6 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
        <?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?>
    </div>
<?php endif; ?>

<form method="POST" enctype="multipart/form-data" class="space-y-6">
    <?= csrf_field() ?>
    <input type="hidden" name="exam_no" value="<?= $examNo ?>">

    <!-- Protected Question Paper with Dynamic Watermark -->
    <div id="questionPaper" class="protected-paper bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 transition-all">
        <!-- Repeating Diagonal Watermark Overlay -->
        <div aria-hidden="true"
             class="pointer-events-none fixed inset-0 z-50 flex flex-wrap items-center justify-center gap-16 opacity-[0.07] -rotate-12 select-none overflow-hidden">
            <?php for ($w = 0; $w < 12; $w++): ?>
                <span class="text-sm font-bold text-slate-900 whitespace-nowrap">
                    <?= htmlspecialchars($watermarkText, ENT_QUOTES, 'UTF-8') ?>
                </span>
            <?php endfor; ?>
        </div>

        <?php foreach ($questions as $idx => $q): ?>
            <div class="border-b border-slate-100 pb-6 last:border-b-0 last:pb-0">
                <div class="flex items-start justify-between gap-4 mb-3">
                    <div class="font-semibold text-slate-900">
                        <span class="text-indigo-600 mr-2">CQ <?= $idx + 1 ?>.</span>
                        <?= nl2br(htmlspecialchars($q['question_text'], ENT_QUOTES, 'UTF-8')) ?>
                    </div>
                    <span class="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                        <?= (int)$q['marks'] ?> marks
                    </span>
                </div>

                <textarea name="answers[<?= (int)$q['id'] ?>]" rows="5"
                          placeholder="Type your answer here (or upload handwritten script below)..."
                          class="w-full mt-2 px-4 py-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"></textarea>
            </div>
        <?php endforeach; ?>
    </div>

    <!-- Handwritten Script Upload -->
    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <label class="block text-sm font-semibold text-slate-900 mb-1">Upload Handwritten Script (Optional)</label>
        <p class="text-xs text-slate-500 mb-3">Accepted formats: JPG, PNG, WEBP, or PDF (max 10MB).</p>
        <input type="file" name="submission_file" accept=".jpg,.jpeg,.png,.webp,.pdf"
               class="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100">
    </div>

    <div class="flex justify-end">
        <button type="submit"
                class="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-sm shadow-indigo-200 transition">
            Submit CQ
        </button>
    </div>
</form>

<script>
const paper     = document.getElementById('questionPaper');
const warnEl    = document.getElementById('warnCount');
const toast     = document.getElementById('toastAlert');
let warnings    = 0;

function showToast() {
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3000);
}

document.addEventListener('contextmenu', e => { e.preventDefault(); showToast(); });

document.addEventListener('keydown', e => {
    if (e.key === 'PrintScreen') {
        navigator.clipboard?.writeText('').catch(() => {});
        showToast();
    }
    if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'u', 's', 'p'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        showToast();
    }
});

function triggerBlur() {
    warnings++;
    warnEl.textContent = warnings;
    paper.style.filter = 'blur(8px)';
}

function clearBlur() {
    paper.style.filter = 'none';
}

document.addEventListener('visibilitychange', () => {
    if (document.hidden) triggerBlur();
    else clearBlur();
});
window.addEventListener('blur', triggerBlur);
window.addEventListener('focus', clearBlur);
</script>

    </main>
</body>
</html>
