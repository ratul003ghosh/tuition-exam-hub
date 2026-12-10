<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('teacher');

$error = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $subject      = $_POST['subject'] ?? '';
    $chapterName  = trim($_POST['chapter_name'] ?? '');
    $examType     = $_POST['exam_type'] ?? '';
    $startRaw     = $_POST['start_time'] ?? '';
    $endRaw       = $_POST['end_time'] ?? '';
    $durationMins = max(1, (int)($_POST['duration_mins'] ?? 40));
    $questions    = $_POST['questions'] ?? [];

    if (!in_array($subject, ['Math', 'English'], true)) {
        $error = 'Please select a valid subject (Math or English).';
    } elseif ($chapterName === '') {
        $error = 'Chapter Name is required.';
    } elseif (!in_array($examType, ['MCQ', 'CQ'], true)) {
        $error = 'Please select a valid exam type (MCQ or CQ).';
    } elseif ($startRaw === '' || $endRaw === '') {
        $error = 'Start Time and Deadline (End Time) are required.';
    } elseif (empty($questions) || !is_array($questions)) {
        $error = 'Please add at least one question.';
    } else {
        $startTime = date('Y-m-d H:i:s', strtotime($startRaw));
        $endTime   = date('Y-m-d H:i:s', strtotime($endRaw));

        if (strtotime($endTime) <= strtotime($startTime)) {
            $error = 'Deadline (End Time) must be after Start Time.';
        }
    }

    if ($error === null) {
        try {
            $pdo->beginTransaction();

            $examStmt = $pdo->prepare(
                'INSERT INTO exams (subject, chapter_name, exam_type, start_time, end_time, duration_mins)
                 VALUES (:subject, :chapter_name, :exam_type, :start_time, :end_time, :duration_mins)'
            );
            $examStmt->execute([
                ':subject'       => $subject,
                ':chapter_name'  => $chapterName,
                ':exam_type'     => $examType,
                ':start_time'    => $startTime,
                ':end_time'      => $endTime,
                ':duration_mins' => $durationMins,
            ]);

            $examNo = (int)$pdo->lastInsertId();

            $qStmt = $pdo->prepare(
                'INSERT INTO questions (exam_no, q_type, question_text, opt_a, opt_b, opt_c, opt_d, correct_answer, marks)
                 VALUES (:exam_no, :q_type, :question_text, :opt_a, :opt_b, :opt_c, :opt_d, :correct_answer, :marks)'
            );

            foreach ($questions as $q) {
                $qText = trim($q['question_text'] ?? '');
                if ($qText === '') {
                    throw new RuntimeException('All questions must have question text.');
                }

                $qType = $examType === 'CQ' ? 'CQ' : ($q['q_type'] ?? 'MCQ');
                if (!in_array($qType, ['MCQ', 'TF', 'CQ'], true)) {
                    throw new RuntimeException('Invalid question type.');
                }

                $marks = max(1, (int)($q['marks'] ?? ($qType === 'CQ' ? 10 : 1)));
                $optA = $qType === 'MCQ' ? trim($q['opt_a'] ?? '') : null;
                $optB = $qType === 'MCQ' ? trim($q['opt_b'] ?? '') : null;
                $optC = $qType === 'MCQ' ? trim($q['opt_c'] ?? '') : null;
                $optD = $qType === 'MCQ' ? trim($q['opt_d'] ?? '') : null;
                $correct = trim($q['correct_answer'] ?? '');

                if ($correct === '') {
                    throw new RuntimeException('Every question must have a correct or model answer.');
                }

                $qStmt->execute([
                    ':exam_no'        => $examNo,
                    ':q_type'         => $qType,
                    ':question_text'  => $qText,
                    ':opt_a'          => $optA,
                    ':opt_b'          => $optB,
                    ':opt_c'          => $optC,
                    ':opt_d'          => $optD,
                    ':correct_answer' => $correct,
                    ':marks'          => $marks,
                ]);
            }

            $pdo->commit();
            header('Location: view_exam.php?exam_no=' . $examNo . '&created=1');
            exit;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            $error = $e->getMessage();
        }
    }
}

$defaultStart = date('Y-m-d\TH:i');
$defaultEnd   = date('Y-m-d\TH:i', strtotime('+40 minutes'));

$pageTitle = 'Create Exam';
require_once __DIR__ . '/../includes/header.php';
?>

<div class="flex items-center justify-between mb-6">
    <div>
        <h1 class="text-2xl font-bold text-slate-900">Create New Exam</h1>
        <p class="text-sm text-slate-500 mt-1">Standardized SSC exam header &amp; permanent question bank archive.</p>
    </div>
    <a href="dashboard.php" class="text-sm font-medium text-slate-600 hover:text-slate-900">&larr; Back to Dashboard</a>
</div>

<?php if ($error): ?>
    <div class="mb-6 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700" role="alert">
        <strong>Error:</strong> <?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?>
    </div>
<?php endif; ?>

<form method="POST" id="examForm" class="space-y-8">
    <?= csrf_field() ?>
    <!-- Step 1: Standardized Exam Header -->
    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h2 class="text-base font-semibold text-slate-900 mb-4">1. Exam Header Details</h2>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
                <label class="block text-sm font-medium text-slate-700 mb-1.5">Subject</label>
                <select name="subject" required
                        class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    <option value="Math">Math</option>
                    <option value="English">English</option>
                </select>
            </div>

            <div>
                <label class="block text-sm font-medium text-slate-700 mb-1.5">Chapter Name</label>
                <input type="text" name="chapter_name" required placeholder="e.g. Chapter 3: Algebraic Expressions"
                       class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500">
            </div>

            <div>
                <label class="block text-sm font-medium text-slate-700 mb-1.5">Exam Type</label>
                <select name="exam_type" id="examTypeSelect" required
                        class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    <option value="MCQ">MCQ (Objective / True-False)</option>
                    <option value="CQ">CQ (Creative / Written)</option>
                </select>
            </div>

            <div>
                <label class="block text-sm font-medium text-slate-700 mb-1.5">Start Time</label>
                <input type="datetime-local" name="start_time" value="<?= $defaultStart ?>" required
                       class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500">
            </div>

            <div>
                <label class="block text-sm font-medium text-slate-700 mb-1.5">Deadline (End Time)</label>
                <input type="datetime-local" name="end_time" value="<?= $defaultEnd ?>" required
                       class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500">
            </div>

            <div>
                <label class="block text-sm font-medium text-slate-700 mb-1.5">Duration (Minutes)</label>
                <input type="number" name="duration_mins" id="durationInput" value="40" min="1" required
                       class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500">
            </div>
        </div>
    </div>

    <!-- Step 2: Dynamic Questions Builder -->
    <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
                <h2 class="text-base font-semibold text-slate-900">2. Questions &amp; Answer Key</h2>
                <p class="text-xs text-slate-500" id="builderHint">Add up to 40 MCQ or True/False questions.</p>
            </div>
            <div class="flex flex-wrap gap-2">
                <button type="button" id="addQuestionBtn"
                        class="px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-sm font-semibold transition">
                    + Add Question
                </button>
                <button type="button" id="bulkAddBtn"
                        class="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-sm font-semibold transition">
                    + Bulk Add 40 Slots
                </button>
            </div>
        </div>

        <div id="questionsContainer" class="space-y-5"></div>
    </div>

    <div class="flex justify-end gap-3">
        <a href="dashboard.php" class="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition">
            Cancel
        </a>
        <button type="submit"
                class="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm shadow-indigo-200 transition">
            Save Exam &amp; Answer Key
        </button>
    </div>
</form>

<script>
const examTypeSelect = document.getElementById('examTypeSelect');
const durationInput  = document.getElementById('durationInput');
const container      = document.getElementById('questionsContainer');
const addBtn         = document.getElementById('addQuestionBtn');
const bulkBtn        = document.getElementById('bulkAddBtn');
const builderHint    = document.getElementById('builderHint');

let qIndex = 0;

function createMcqCard(idx) {
    const num = idx + 1;
    const card = document.createElement('div');
    card.className = 'question-card rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-4';
    card.innerHTML = `
        <div class="flex items-center justify-between">
            <span class="text-sm font-bold text-slate-800">Question #${num}</span>
            <div class="flex items-center gap-3">
                <select name="questions[${idx}][q_type]" class="q-type-toggle px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold">
                    <option value="MCQ">MCQ (4 Options)</option>
                    <option value="TF">True / False</option>
                </select>
                <input type="number" name="questions[${idx}][marks]" value="1" min="1" class="w-16 px-2 py-1 rounded-lg border border-slate-300 text-xs text-center" title="Marks">
                <button type="button" class="remove-q text-xs font-semibold text-rose-600 hover:underline">Remove</button>
            </div>
        </div>
        <textarea name="questions[${idx}][question_text]" rows="2" required placeholder="Enter question text..."
                  class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"></textarea>

        <div class="mcq-options grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${['A', 'B', 'C', 'D'].map(opt => `
                <label class="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
                    <input type="radio" name="questions[${idx}][correct_answer]" value="${opt}" ${opt === 'A' ? 'checked' : ''} class="text-indigo-600">
                    <span class="text-xs font-bold text-slate-500">${opt}.</span>
                    <input type="text" name="questions[${idx}][opt_${opt.toLowerCase()}]" placeholder="Option ${opt}"
                           class="w-full text-sm focus:outline-none">
                </label>
            `).join('')}
        </div>

        <div class="tf-options hidden flex items-center gap-6 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
            <span class="text-xs font-semibold text-slate-600">Correct Answer:</span>
            <label class="flex items-center gap-2 text-sm">
                <input type="radio" name="questions[${idx}][correct_answer]" value="True" disabled> True
            </label>
            <label class="flex items-center gap-2 text-sm">
                <input type="radio" name="questions[${idx}][correct_answer]" value="False" disabled> False
            </label>
        </div>
    `;

    const toggle = card.querySelector('.q-type-toggle');
    const mcqBox = card.querySelector('.mcq-options');
    const tfBox  = card.querySelector('.tf-options');

    toggle.addEventListener('change', () => {
        const isTf = toggle.value === 'TF';
        mcqBox.classList.toggle('hidden', isTf);
        tfBox.classList.toggle('hidden', !isTf);
        mcqBox.querySelectorAll('input[type="radio"]').forEach(r => r.disabled = isTf);
        tfBox.querySelectorAll('input[type="radio"]').forEach(r => r.disabled = !isTf);
        if (isTf) tfBox.querySelector('input[value="True"]').checked = true;
    });

    card.querySelector('.remove-q').addEventListener('click', () => card.remove());
    return card;
}

function createCqCard(idx) {
    const num = idx + 1;
    const card = document.createElement('div');
    card.className = 'question-card rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-3';
    card.innerHTML = `
        <div class="flex items-center justify-between">
            <span class="text-sm font-bold text-slate-800">Creative Question #${num}</span>
            <div class="flex items-center gap-3">
                <label class="text-xs text-slate-500">Marks:
                    <input type="number" name="questions[${idx}][marks]" value="10" min="1" class="w-16 px-2 py-1 rounded-lg border border-slate-300 text-xs text-center ml-1">
                </label>
                <button type="button" class="remove-q text-xs font-semibold text-rose-600 hover:underline">Remove</button>
            </div>
        </div>
        <textarea name="questions[${idx}][question_text]" rows="3" required placeholder="Enter Creative Question (stem & sub-questions)..."
                  class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"></textarea>
        <textarea name="questions[${idx}][correct_answer]" rows="3" required placeholder="Teacher's Model Answer / Solution..."
                  class="w-full px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"></textarea>
    `;
    card.querySelector('.remove-q').addEventListener('click', () => card.remove());
    return card;
}

function addQuestion() {
    const isCq = examTypeSelect.value === 'CQ';
    if (!isCq && container.children.length >= 40) {
        alert('Maximum 40 MCQ/TF questions allowed per exam.');
        return;
    }
    container.appendChild(isCq ? createCqCard(qIndex++) : createMcqCard(qIndex++));
}

function resetBuilder() {
    container.innerHTML = '';
    qIndex = 0;
    const isCq = examTypeSelect.value === 'CQ';
    bulkBtn.classList.toggle('hidden', isCq);
    if (isCq) {
        builderHint.textContent = 'Add Creative Questions along with the Teacher\'s Model Answer / Solution.';
        durationInput.value = 60;
    } else {
        builderHint.textContent = 'Add up to 40 MCQ or True/False questions.';
        durationInput.value = 40;
    }
    addQuestion();
}

examTypeSelect.addEventListener('change', resetBuilder);
addBtn.addEventListener('click', addQuestion);
bulkBtn.addEventListener('click', () => {
    const remaining = 40 - container.children.length;
    for (let i = 0; i < remaining; i++) addQuestion();
});

resetBuilder();
</script>

    </main>
</body>
</html>
