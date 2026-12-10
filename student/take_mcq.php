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

// Single-attempt lock
$subCheck = $pdo->prepare('SELECT id FROM submissions WHERE exam_no = :exam_no AND student_id = :student_id LIMIT 1');
$subCheck->execute([':exam_no' => $examNo, ':student_id' => $studentId]);
if ($subCheck->fetch()) {
    header('Location: review_mcq.php?exam_no=' . $examNo);
    exit;
}

$examStmt = $pdo->prepare("SELECT * FROM exams WHERE exam_no = :exam_no AND exam_type = 'MCQ' LIMIT 1");
$examStmt->execute([':exam_no' => $examNo]);
$exam = $examStmt->fetch();

if (!$exam) {
    header('Location: dashboard.php');
    exit;
}

$now = time();
if ($now < strtotime($exam['start_time']) || $now > strtotime($exam['end_time'])) {
    header('Location: dashboard.php');
    exit;
}

$qStmt = $pdo->prepare('SELECT * FROM questions WHERE exam_no = :exam_no ORDER BY id ASC');
$qStmt->execute([':exam_no' => $examNo]);
$questions = $qStmt->fetchAll();

// Synced session timer
$sessionKey = 'exam_start_' . $examNo;
if (!isset($_SESSION[$sessionKey])) {
    $_SESSION[$sessionKey] = $now;
}
$elapsed          = $now - (int)$_SESSION[$sessionKey];
$totalSeconds     = (int)$exam['duration_mins'] * 60;
$remainingSeconds = max(0, $totalSeconds - $elapsed);

$examLabel = 'Exam ' . str_pad((string)$exam['exam_no'], 2, '0', STR_PAD_LEFT);

$pageTitle = $examLabel . ' — MCQ Exam';
require_once __DIR__ . '/../includes/header.php';
?>

<!-- Sticky Timer & Navigator Bar -->
<div class="sticky top-16 z-20 bg-white/95 backdrop-blur border-b border-slate-200 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 mb-6 shadow-sm">
    <div class="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
            <span class="font-bold text-slate-900"><?= $examLabel ?></span>
            <span class="text-xs text-slate-500 hidden sm:inline">
                <?= htmlspecialchars($exam['subject'], ENT_QUOTES, 'UTF-8') ?> &middot; <?= htmlspecialchars($exam['chapter_name'], ENT_QUOTES, 'UTF-8') ?>
            </span>
        </div>
        <div id="timerBadge" class="px-4 py-1.5 rounded-xl font-mono text-base font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors">
            --:--
        </div>
    </div>
</div>

<!-- Standardized Exam Header -->
<div class="bg-white rounded-2xl border border-slate-200 p-6 mb-6 shadow-sm">
    <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
            <div class="text-xs font-bold uppercase tracking-wider text-indigo-600"><?= $examLabel ?></div>
            <h1 class="text-xl font-bold text-slate-900 mt-0.5">
                <?= htmlspecialchars($exam['subject'], ENT_QUOTES, 'UTF-8') ?> &mdash; <?= htmlspecialchars($exam['chapter_name'], ENT_QUOTES, 'UTF-8') ?>
            </h1>
        </div>
        <div class="flex flex-wrap gap-4 text-xs text-slate-600">
            <span><strong>Date:</strong> <?= date('d M Y', strtotime($exam['start_time'])) ?></span>
            <span><strong>Total Questions:</strong> <?= count($questions) ?></span>
            <span><strong>Total Time:</strong> <?= (int)$exam['duration_mins'] ?> Mins</span>
        </div>
    </div>

    <!-- Question Navigator -->
    <div class="mt-5 pt-4 border-t border-slate-100">
        <div class="text-xs font-semibold text-slate-500 mb-2">Question Navigator</div>
        <div class="flex flex-wrap gap-1.5" id="qNav">
            <?php foreach ($questions as $idx => $q): ?>
                <a href="#q-<?= (int)$q['id'] ?>" data-nav-q="<?= (int)$q['id'] ?>"
                   class="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 text-xs font-semibold flex items-center justify-center hover:border-indigo-400 transition">
                    <?= $idx + 1 ?>
                </a>
            <?php endforeach; ?>
        </div>
    </div>
</div>

<form id="mcqForm" action="submit_mcq.php" method="POST" class="space-y-6">
    <?= csrf_field() ?>
    <input type="hidden" name="exam_no" value="<?= $examNo ?>">

    <?php foreach ($questions as $idx => $q): ?>
        <div id="q-<?= (int)$q['id'] ?>" class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm scroll-mt-36">
            <div class="flex items-start justify-between gap-4 mb-4">
                <div class="font-semibold text-slate-900">
                    <span class="text-indigo-600 mr-2">Q<?= $idx + 1 ?>.</span>
                    <?= nl2br(htmlspecialchars($q['question_text'], ENT_QUOTES, 'UTF-8')) ?>
                </div>
                <span class="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                    <?= (int)$q['marks'] ?> <?= (int)$q['marks'] === 1 ? 'mark' : 'marks' ?>
                </span>
            </div>

            <?php if ($q['q_type'] === 'MCQ'): ?>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <?php foreach (['A' => $q['opt_a'], 'B' => $q['opt_b'], 'C' => $q['opt_c'], 'D' => $q['opt_d']] as $letter => $optText): ?>
                        <label class="cursor-pointer">
                            <input type="radio" name="answers[<?= (int)$q['id'] ?>]" value="<?= $letter ?>"
                                   data-qid="<?= (int)$q['id'] ?>" class="peer sr-only q-radio">
                            <div class="px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 text-sm text-slate-700 peer-checked:border-indigo-600 peer-checked:bg-indigo-50 peer-checked:text-indigo-900 peer-checked:font-semibold hover:border-slate-300 transition">
                                <span class="font-bold mr-2"><?= $letter ?>.</span>
                                <?= htmlspecialchars((string)$optText, ENT_QUOTES, 'UTF-8') ?>
                            </div>
                        </label>
                    <?php endforeach; ?>
                </div>
            <?php else: ?>
                <div class="grid grid-cols-2 gap-3 max-w-md">
                    <?php foreach (['True', 'False'] as $tfVal): ?>
                        <label class="cursor-pointer">
                            <input type="radio" name="answers[<?= (int)$q['id'] ?>]" value="<?= $tfVal ?>"
                                   data-qid="<?= (int)$q['id'] ?>" class="peer sr-only q-radio">
                            <div class="px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 text-sm text-center text-slate-700 peer-checked:border-indigo-600 peer-checked:bg-indigo-50 peer-checked:text-indigo-900 peer-checked:font-semibold hover:border-slate-300 transition">
                                <?= $tfVal ?>
                            </div>
                        </label>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </div>
    <?php endforeach; ?>

    <div class="flex justify-end pt-2">
        <button type="button" id="openConfirmBtn"
                class="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-sm shadow-indigo-200 transition">
            Submit Exam
        </button>
    </div>
</form>

<!-- Confirmation Modal -->
<div id="confirmModal" class="hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
    <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
        <h3 class="text-lg font-bold text-slate-900">Submit Exam?</h3>
        <p class="text-sm text-slate-600 mt-2">
            Once submitted, you cannot change your answers. Are you sure you want to finish?
        </p>
        <div class="mt-6 flex justify-end gap-3">
            <button type="button" id="cancelModalBtn"
                    class="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50">
                Keep Reviewing
            </button>
            <button type="button" id="confirmSubmitBtn"
                    class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">
                Yes, Submit Now
            </button>
        </div>
    </div>
</div>

<script>
let remaining = <?= $remainingSeconds ?>;
const timerBadge = document.getElementById('timerBadge');
const form       = document.getElementById('mcqForm');

function updateTimer() {
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    timerBadge.textContent = String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');

    timerBadge.classList.remove('bg-emerald-100', 'text-emerald-800', 'border-emerald-200',
                                'bg-amber-100', 'text-amber-800', 'border-amber-200',
                                'bg-rose-100', 'text-rose-800', 'border-rose-200');

    if (remaining <= 60) {
        timerBadge.classList.add('bg-rose-100', 'text-rose-800', 'border-rose-200');
    } else if (remaining <= 300) {
        timerBadge.classList.add('bg-amber-100', 'text-amber-800', 'border-amber-200');
    } else {
        timerBadge.classList.add('bg-emerald-100', 'text-emerald-800', 'border-emerald-200');
    }

    if (remaining <= 0) {
        form.submit();
        return;
    }
    remaining--;
}

updateTimer();
setInterval(updateTimer, 1000);

// Question navigator highlight
document.querySelectorAll('.q-radio').forEach(radio => {
    radio.addEventListener('change', () => {
        const navItem = document.querySelector(`[data-nav-q="${radio.dataset.qid}"]`);
        if (navItem) {
            navItem.classList.remove('bg-slate-50', 'text-slate-600', 'border-slate-200');
            navItem.classList.add('bg-indigo-600', 'text-white', 'border-indigo-600');
        }
    });
});

// Confirmation modal
const modal = document.getElementById('confirmModal');
document.getElementById('openConfirmBtn').addEventListener('click', () => modal.classList.remove('hidden'));
document.getElementById('cancelModalBtn').addEventListener('click', () => modal.classList.add('hidden'));
document.getElementById('confirmSubmitBtn').addEventListener('click', () => form.submit());
</script>

    </main>
</body>
</html>
