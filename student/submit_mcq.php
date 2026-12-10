<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/auth_guard.php';

require_role('student');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: dashboard.php');
    exit;
}

verify_csrf();

$studentId = current_user_id();
$examNo    = (int)($_POST['exam_no'] ?? 0);
$answers   = $_POST['answers'] ?? [];

if ($examNo <= 0 || !is_array($answers)) {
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

$qStmt = $pdo->prepare('SELECT id, correct_answer, marks FROM questions WHERE exam_no = :exam_no ORDER BY id ASC');
$qStmt->execute([':exam_no' => $examNo]);
$questions = $qStmt->fetchAll();

$score      = 0.0;
$totalMarks = 0.0;
$cleanAns   = [];

foreach ($questions as $q) {
    $qid        = (int)$q['id'];
    $marks      = (float)$q['marks'];
    $totalMarks += $marks;

    $selected = isset($answers[$qid]) ? trim((string)$answers[$qid]) : '';
    $cleanAns[$qid] = $selected;

    if ($selected !== '' && strcasecmp($selected, trim((string)$q['correct_answer'])) === 0) {
        $score += $marks;
    }
}

$insertStmt = $pdo->prepare(
    'INSERT INTO submissions (exam_no, student_id, answers_json, score, total_marks, is_graded)
     VALUES (:exam_no, :student_id, :answers_json, :score, :total_marks, 1)'
);
$insertStmt->execute([
    ':exam_no'      => $examNo,
    ':student_id'   => $studentId,
    ':answers_json' => json_encode($cleanAns, JSON_UNESCAPED_UNICODE),
    ':score'        => $score,
    ':total_marks'  => $totalMarks,
]);

unset($_SESSION['exam_start_' . $examNo]);

header('Location: review_mcq.php?exam_no=' . $examNo);
exit;
