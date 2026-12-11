import { Hono } from 'hono';
import { AppVariables, Env } from '../types';
import { requireAuth, requireRole } from '../middleware/auth';
import { gradeSubmission, QuestionRow } from '../lib/grading';

const student = new Hono<{ Bindings: Env; Variables: AppVariables }>();

student.use('*', requireAuth, requireRole('student'), async (c, next) => {
  await next();
  c.header('Cache-Control', 'private, no-store');
});

student.get('/dashboard', async (c) => {
  const user = c.get('user');
  const rows = await c.env.DB.prepare(
    `SELECT e.*, g.name AS group_name,
            s.id AS submission_id, s.score, s.total_marks, s.is_graded, s.needs_review, s.submitted_at
     FROM exams e
     LEFT JOIN student_groups g ON e.group_id = g.id
     LEFT JOIN submissions s ON e.exam_no = s.exam_no AND s.student_id = ?
     WHERE e.group_id IS NULL OR ? IS NULL OR e.group_id = ?
     ORDER BY e.exam_no DESC`
  )
    .bind(user.id, user.group_id, user.group_id)
    .all();

  return c.json({
    user,
    exams: rows.results,
  });
});

student.get('/exams/:id', async (c) => {
  const user = c.get('user');
  const examNo = parseInt(c.req.param('id'), 10);

  const existing = await c.env.DB.prepare(
    'SELECT id FROM submissions WHERE exam_no = ? AND student_id = ?'
  )
    .bind(examNo, user.id)
    .first();

  if (existing) {
    return c.json({ error: 'Already submitted', alreadySubmitted: true }, 409);
  }

  const exam = await c.env.DB.prepare(
    `SELECT * FROM exams WHERE exam_no = ? AND (group_id IS NULL OR ? IS NULL OR group_id = ?)`
  )
    .bind(examNo, user.group_id, user.group_id)
    .first<{
      exam_no: number;
      subject: string;
      chapter_name: string;
      exam_type: string;
      start_time: string;
      end_time: string;
      duration_mins: number;
    }>();

  if (!exam) return c.json({ error: 'Exam not found.' }, 404);

  const now = Date.now();
  if (now < Date.parse(exam.start_time)) {
    return c.json({ error: 'Exam has not started yet.', start_time: exam.start_time }, 403);
  }
  if (now > Date.parse(exam.end_time)) {
    return c.json({ error: 'Exam deadline has passed.', end_time: exam.end_time }, 403);
  }

  // Server-synced timer in D1
  let timer = await c.env.DB.prepare(
    'SELECT started_at FROM exam_timers WHERE exam_no = ? AND student_id = ?'
  )
    .bind(examNo, user.id)
    .first<{ started_at: string }>();

  if (!timer) {
    const startedAt = new Date(now).toISOString();
    await c.env.DB.prepare(
      'INSERT INTO exam_timers (exam_no, student_id, started_at) VALUES (?, ?, ?)'
    )
      .bind(examNo, user.id, startedAt)
      .run();
    timer = { started_at: startedAt };
  }

  const elapsedSec = Math.floor((now - Date.parse(timer.started_at)) / 1000);
  const remainingSeconds = Math.max(0, exam.duration_mins * 60 - elapsedSec);

  // Never expose correct_answer or acceptable_answers_json
  const questions = await c.env.DB.prepare(
    `SELECT id, exam_no, q_type, question_text, opt_a, opt_b, opt_c, opt_d, marks
     FROM questions WHERE exam_no = ? ORDER BY id ASC`
  )
    .bind(examNo)
    .all();

  return c.json({
    exam,
    remainingSeconds,
    questions: questions.results,
  });
});

student.post('/exams/:id/submit', async (c) => {
  const user = c.get('user');
  const examNo = parseInt(c.req.param('id'), 10);

  const existing = await c.env.DB.prepare(
    'SELECT id FROM submissions WHERE exam_no = ? AND student_id = ?'
  )
    .bind(examNo, user.id)
    .first();

  if (existing) {
    return c.json({ error: 'Duplicate submission rejected.' }, 409);
  }

  const exam = await c.env.DB.prepare(
    `SELECT * FROM exams WHERE exam_no = ? AND (group_id IS NULL OR ? IS NULL OR group_id = ?)`
  )
    .bind(examNo, user.group_id, user.group_id)
    .first<{ start_time: string; end_time: string }>();

  if (!exam) return c.json({ error: 'Exam not found.' }, 404);

  const now = Date.now();
  if (now < Date.parse(exam.start_time) || now > Date.parse(exam.end_time) + 60_000) {
    return c.json({ error: 'Submission window is closed.' }, 403);
  }

  const body = await c.req
    .json<{ answers?: Record<string, string> }>()
    .catch(() => ({} as { answers?: Record<string, string> }));
  const answers = body.answers ?? {};

  const qRows = await c.env.DB.prepare(
    `SELECT id, q_type, correct_answer, acceptable_answers_json, marks
     FROM questions WHERE exam_no = ? ORDER BY id ASC`
  )
    .bind(examNo)
    .all<QuestionRow>();

  const result = gradeSubmission(qRows.results, answers);

  await c.env.DB.prepare(
    `INSERT INTO submissions (exam_no, student_id, answers_json, score, total_marks, needs_review, is_graded)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      examNo,
      user.id,
      JSON.stringify(answers),
      result.score,
      result.totalMarks,
      result.needsReview ? 1 : 0,
      result.isGraded ? 1 : 0
    )
    .run();

  return c.json({
    score: result.score,
    totalMarks: result.totalMarks,
    isGraded: result.isGraded,
    needsReview: result.needsReview,
  });
});

student.get('/exams/:id/review', async (c) => {
  const user = c.get('user');
  const examNo = parseInt(c.req.param('id'), 10);

  const sub = await c.env.DB.prepare(
    `SELECT s.*, e.subject, e.chapter_name, e.exam_type
     FROM submissions s
     JOIN exams e ON s.exam_no = e.exam_no
     WHERE s.exam_no = ? AND s.student_id = ?`
  )
    .bind(examNo, user.id)
    .first<{
      answers_json: string;
      score: number;
      total_marks: number;
      is_graded: number;
      submitted_at: string;
      subject: string;
      chapter_name: string;
      exam_type: string;
    }>();

  if (!sub) {
    const pastExam = await c.env.DB.prepare(
      `SELECT exam_no, subject, chapter_name, exam_type, end_time
       FROM exams
       WHERE exam_no = ? AND (group_id IS NULL OR ? IS NULL OR group_id = ?)`
    )
      .bind(examNo, user.group_id, user.group_id)
      .first<{ exam_no: number; subject: string; chapter_name: string; exam_type: string; end_time: string }>();

    if (pastExam && Date.parse(pastExam.end_time) < Date.now()) {
      const questions = await c.env.DB.prepare(
        'SELECT id, q_type, question_text, opt_a, opt_b, opt_c, opt_d, marks FROM questions WHERE exam_no = ? ORDER BY id ASC'
      )
        .bind(examNo)
        .all();

      return c.json({
        waiting: false,
        archiveOnly: true,
        submission: {
          subject: pastExam.subject,
          chapter_name: pastExam.chapter_name,
          exam_type: pastExam.exam_type,
        },
        questions: questions.results,
      });
    }

    return c.json({ error: 'Submission not found.' }, 404);
  }

  if (sub.is_graded === 0) {
    return c.json({
      waiting: true,
      submission: {
        subject: sub.subject,
        chapter_name: sub.chapter_name,
        exam_type: sub.exam_type,
        submitted_at: sub.submitted_at,
        is_graded: 0,
      },
    });
  }

  const questions = await c.env.DB.prepare(
    'SELECT id, q_type, question_text, opt_a, opt_b, opt_c, opt_d, correct_answer, marks FROM questions WHERE exam_no = ? ORDER BY id ASC'
  )
    .bind(examNo)
    .all();

  return c.json({
    waiting: false,
    submission: {
      ...sub,
      answers: JSON.parse(sub.answers_json || '{}'),
    },
    questions: questions.results,
  });
});

student.get('/activity', async (c) => {
  const user = c.get('user');
  const timers = await c.env.DB.prepare(
    `SELECT t.exam_no, t.started_at, e.subject, e.chapter_name
     FROM exam_timers t
     JOIN exams e ON t.exam_no = e.exam_no
     WHERE t.student_id = ?
     ORDER BY t.started_at DESC`
  )
    .bind(user.id)
    .all<{ exam_no: number; started_at: string; subject: string; chapter_name: string }>();

  const subs = await c.env.DB.prepare(
    `SELECT s.exam_no, s.submitted_at, s.is_graded, s.score, s.total_marks, e.subject, e.chapter_name
     FROM submissions s
     JOIN exams e ON s.exam_no = e.exam_no
     WHERE s.student_id = ?
     ORDER BY s.submitted_at DESC`
  )
    .bind(user.id)
    .all<{
      exam_no: number;
      submitted_at: string;
      is_graded: number;
      score: number;
      total_marks: number;
      subject: string;
      chapter_name: string;
    }>();

  const events: Array<{ type: string; exam_no: number; title: string; timestamp: string; detail: string }> = [];
  for (const t of timers.results) {
    events.push({
      type: 'started',
      exam_no: t.exam_no,
      title: `Started Exam ${String(t.exam_no).padStart(2, '0')} (${t.subject})`,
      timestamp: t.started_at,
      detail: t.chapter_name,
    });
  }
  for (const s of subs.results) {
    events.push({
      type: s.is_graded ? 'graded' : 'submitted',
      exam_no: s.exam_no,
      title: s.is_graded
        ? `Result Published: Exam ${String(s.exam_no).padStart(2, '0')} (${s.score}/${s.total_marks})`
        : `Submitted Exam ${String(s.exam_no).padStart(2, '0')} (${s.subject})`,
      timestamp: s.submitted_at,
      detail: s.chapter_name,
    });
  }

  events.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  return c.json({ events });
});

export default student;
