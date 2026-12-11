import { Hono } from 'hono';
import { AppVariables, Env } from '../types';
import { requireAuth, requireRole } from '../middleware/auth';
import { hashPassword } from '../lib/crypto';

const teacher = new Hono<{ Bindings: Env; Variables: AppVariables }>();

teacher.use('*', requireAuth, requireRole('teacher'));

teacher.get('/dashboard', async (c) => {
  const nowIso = new Date().toISOString();
  const totalExams = await c.env.DB.prepare('SELECT COUNT(*) AS cnt FROM exams').first<{ cnt: number }>();
  const activeExams = await c.env.DB.prepare('SELECT COUNT(*) AS cnt FROM exams WHERE end_time >= ?')
    .bind(nowIso)
    .first<{ cnt: number }>();
  const pendingCq = await c.env.DB.prepare(
    'SELECT COUNT(*) AS cnt FROM submissions WHERE is_graded = 0'
  ).first<{ cnt: number }>();

  const students = await c.env.DB.prepare(
    `SELECT u.id, u.full_name, u.username, u.group_id, g.name AS group_name,
            COUNT(s.id) AS graded_count,
            COALESCE(AVG(CASE WHEN s.total_marks > 0 THEN (s.score * 100.0 / s.total_marks) ELSE NULL END), 0) AS avg_pct
     FROM users u
     LEFT JOIN student_groups g ON u.group_id = g.id
     LEFT JOIN submissions s ON u.id = s.student_id AND s.is_graded = 1
     WHERE u.role = 'student'
     GROUP BY u.id, u.full_name, u.username, u.group_id, g.name
     ORDER BY u.id ASC`
  ).all();

  const groups = await c.env.DB.prepare('SELECT id, name FROM student_groups ORDER BY id ASC').all();

  return c.json({
    stats: {
      totalExams: totalExams?.cnt ?? 0,
      activeExams: activeExams?.cnt ?? 0,
      pendingReviews: pendingCq?.cnt ?? 0,
    },
    students: students.results,
    groups: groups.results,
  });
});

teacher.get('/groups', async (c) => {
  const groups = await c.env.DB.prepare('SELECT id, name, created_at FROM student_groups ORDER BY id ASC').all();
  return c.json({ groups: groups.results });
});

teacher.post('/groups', async (c) => {
  const body = await c.req.json<{ name?: string }>().catch(() => ({} as { name?: string }));
  const name = (body.name ?? '').trim();
  if (!name) return c.json({ error: 'Group name is required.' }, 400);

  try {
    const res = await c.env.DB.prepare('INSERT INTO student_groups (name) VALUES (?)').bind(name).run();
    return c.json({ id: res.meta.last_row_id, name }, 201);
  } catch {
    return c.json({ error: 'Group already exists.' }, 409);
  }
});

teacher.get('/students', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.full_name, u.username, u.group_id, g.name AS group_name, u.created_at
     FROM users u
     LEFT JOIN student_groups g ON u.group_id = g.id
     WHERE u.role = 'student'
     ORDER BY u.id ASC`
  ).all();
  return c.json({ students: rows.results });
});

teacher.post('/students', async (c) => {
  const body = await c.req
    .json<{ full_name?: string; username?: string; password?: string; group_id?: number | null }>()
    .catch(() => ({} as { full_name?: string; username?: string; password?: string; group_id?: number | null }));

  const fullName = (body.full_name ?? '').trim();
  const username = (body.username ?? '').trim();
  const password = body.password ?? '';
  const groupId = body.group_id ?? null;

  if (!fullName || !username || password.length < 6) {
    return c.json({ error: 'Full name, username, and password (min 6 chars) are required.' }, 400);
  }

  const passwordHash = await hashPassword(password);
  try {
    const res = await c.env.DB.prepare(
      `INSERT INTO users (full_name, username, password_hash, role, group_id)
       VALUES (?, ?, ?, 'student', ?)`
    )
      .bind(fullName, username, passwordHash, groupId)
      .run();
    return c.json({ id: res.meta.last_row_id, full_name: fullName, username, group_id: groupId }, 201);
  } catch {
    return c.json({ error: 'Username already exists.' }, 409);
  }
});

teacher.patch('/students/:id', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  const body = await c.req
    .json<{ full_name?: string; username?: string; group_id?: number | null }>()
    .catch(() => ({} as { full_name?: string; username?: string; group_id?: number | null }));

  const fullName = (body.full_name ?? '').trim();
  const username = (body.username ?? '').trim();
  const groupId = body.group_id ?? null;

  if (!id || !fullName || !username) {
    return c.json({ error: 'Valid student ID, full name, and username are required.' }, 400);
  }

  try {
    await c.env.DB.prepare(
      `UPDATE users SET full_name = ?, username = ?, group_id = ? WHERE id = ? AND role = 'student'`
    )
      .bind(fullName, username, groupId, id)
      .run();
    return c.json({ ok: true });
  } catch {
    return c.json({ error: 'Username already taken.' }, 409);
  }
});

teacher.post('/students/:id/reset-password', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  const body = await c.req.json<{ new_password?: string }>().catch(() => ({} as { new_password?: string }));
  const newPass = body.new_password ?? '';

  if (!id || newPass.length < 6) {
    return c.json({ error: 'New password must be at least 6 characters.' }, 400);
  }

  const passwordHash = await hashPassword(newPass);
  await c.env.DB.prepare(`UPDATE users SET password_hash = ? WHERE id = ? AND role = 'student'`)
    .bind(passwordHash, id)
    .run();

  return c.json({ ok: true });
});

teacher.delete('/students/:id', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  if (!id) return c.json({ error: 'Invalid student ID.' }, 400);

  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM exam_timers WHERE student_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM submissions WHERE student_id = ?').bind(id),
    c.env.DB.prepare("DELETE FROM users WHERE id = ? AND role = 'student'").bind(id),
  ]);

  return c.json({ ok: true });
});

teacher.get('/exams', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT e.*, g.name AS group_name
     FROM exams e
     LEFT JOIN student_groups g ON e.group_id = g.id
     ORDER BY e.exam_no DESC`
  ).all();
  return c.json({ exams: rows.results });
});

teacher.post('/exams', async (c) => {
  const body = await c.req
    .json<{
      subject?: string;
      chapter_name?: string;
      exam_type?: string;
      exam_mode?: 'PDF' | 'FORM';
      total_marks?: number;
      pdf_filename?: string;
      pdf_base64?: string;
      group_id?: number | null;
      start_time?: string;
      end_time?: string;
      duration_mins?: number;
      questions?: Array<{
        q_type: 'MCQ' | 'TF' | 'SHORT' | 'FILL_BLANK' | 'REARRANGE' | 'CQ';
        question_text: string;
        opt_a?: string | null;
        opt_b?: string | null;
        opt_c?: string | null;
        opt_d?: string | null;
        correct_answer: string;
        acceptable_answers?: string[];
        marks?: number;
      }>;
    }>()
    .catch(() => ({} as Record<string, never>));

  const subject = body.subject ?? '';
  const chapterName = (body.chapter_name ?? '').trim();
  const examMode = body.exam_mode === 'PDF' ? 'PDF' : 'FORM';
  const examType = body.exam_type ?? (examMode === 'PDF' ? 'CQ' : 'MCQ');
  const groupId = body.group_id ?? null;
  const startTime = body.start_time ?? '';
  const endTime = body.end_time ?? '';
  const durationMins = Math.max(1, Number(body.duration_mins ?? 40));
  const questions = body.questions ?? [];

  if (!['Math', 'English'].includes(subject) || !chapterName || !['MCQ', 'CQ', 'MIXED'].includes(examType)) {
    return c.json({ error: 'Invalid subject, chapter name, or exam type.' }, 400);
  }
  if (!startTime || !endTime || Date.parse(endTime) <= Date.parse(startTime)) {
    return c.json({ error: 'Valid start_time and end_time (end > start) are required.' }, 400);
  }

  if (examMode === 'PDF') {
    const totalMarks = Math.max(1, Number(body.total_marks ?? 0));
    const pdfBase64 = body.pdf_base64 ?? '';
    const pdfFilename = (body.pdf_filename ?? 'exam.pdf').trim();
    if (!pdfBase64 || pdfBase64.length > 2_100_000) {
      return c.json({ error: 'A valid PDF file (max ~1.5MB) is required for PDF-Based Examination.' }, 400);
    }

    const examRes = await c.env.DB.prepare(
      `INSERT INTO exams (subject, chapter_name, exam_type, exam_mode, total_marks, group_id, start_time, end_time, duration_mins)
       VALUES (?, ?, ?, 'PDF', ?, ?, ?, ?, ?)`
    )
      .bind(subject, chapterName, examType, totalMarks, groupId, startTime, endTime, durationMins)
      .run();

    const examNo = examRes.meta.last_row_id;
    await c.env.DB.prepare(
      'INSERT INTO exam_pdfs (exam_no, filename, content_base64) VALUES (?, ?, ?)'
    )
      .bind(examNo, pdfFilename, pdfBase64)
      .run();

    return c.json({ exam_no: examNo }, 201);
  }

  if (!Array.isArray(questions) || questions.length === 0) {
    return c.json({ error: 'At least one question is required for Form-Based Examination.' }, 400);
  }

  const computedTotal = questions.reduce((sum, q) => sum + Math.max(0.5, Number(q.marks ?? 1)), 0);

  const examRes = await c.env.DB.prepare(
    `INSERT INTO exams (subject, chapter_name, exam_type, exam_mode, total_marks, group_id, start_time, end_time, duration_mins)
     VALUES (?, ?, ?, 'FORM', ?, ?, ?, ?, ?)`
  )
    .bind(subject, chapterName, examType, computedTotal, groupId, startTime, endTime, durationMins)
    .run();

  const examNo = examRes.meta.last_row_id;

  const stmts = questions.map((q) =>
    c.env.DB.prepare(
      `INSERT INTO questions (exam_no, q_type, question_text, opt_a, opt_b, opt_c, opt_d, correct_answer, acceptable_answers_json, marks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      examNo,
      q.q_type,
      q.question_text.trim(),
      q.opt_a ?? null,
      q.opt_b ?? null,
      q.opt_c ?? null,
      q.opt_d ?? null,
      q.correct_answer.trim(),
      q.acceptable_answers ? JSON.stringify(q.acceptable_answers) : null,
      Math.max(0.5, Number(q.marks ?? 1))
    )
  );

  await c.env.DB.batch(stmts);
  return c.json({ exam_no: examNo }, 201);
});

teacher.get('/exams/:id/pdf', async (c) => {
  const examNo = parseInt(c.req.param('id'), 10);
  const pdf = await c.env.DB.prepare('SELECT filename, content_base64 FROM exam_pdfs WHERE exam_no = ?')
    .bind(examNo)
    .first<{ filename: string; content_base64: string }>();

  if (!pdf) return c.json({ error: 'PDF not found.' }, 404);
  const bin = Uint8Array.from(atob(pdf.content_base64), (ch) => ch.charCodeAt(0));
  return new Response(bin, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${pdf.filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
});

teacher.get('/exams/:id', async (c) => {
  const examNo = parseInt(c.req.param('id'), 10);
  const exam = await c.env.DB.prepare(
    `SELECT e.*, g.name AS group_name
     FROM exams e
     LEFT JOIN student_groups g ON e.group_id = g.id
     WHERE e.exam_no = ?`
  )
    .bind(examNo)
    .first();

  if (!exam) return c.json({ error: 'Exam not found.' }, 404);

  const questions = await c.env.DB.prepare('SELECT * FROM questions WHERE exam_no = ? ORDER BY id ASC')
    .bind(examNo)
    .all();

  return c.json({ exam, questions: questions.results });
});

teacher.get('/submissions', async (c) => {
  const examNo = c.req.query('exam_no');
  const query = examNo
    ? `SELECT s.*, u.full_name, u.username, e.subject, e.chapter_name, e.exam_type
       FROM submissions s
       JOIN users u ON s.student_id = u.id
       JOIN exams e ON s.exam_no = e.exam_no
       WHERE s.exam_no = ?
       ORDER BY s.submitted_at DESC`
    : `SELECT s.*, u.full_name, u.username, e.subject, e.chapter_name, e.exam_type
       FROM submissions s
       JOIN users u ON s.student_id = u.id
       JOIN exams e ON s.exam_no = e.exam_no
       ORDER BY s.is_graded ASC, s.submitted_at DESC`;

  const stmt = examNo ? c.env.DB.prepare(query).bind(parseInt(examNo, 10)) : c.env.DB.prepare(query);
  const rows = await stmt.all();
  return c.json({ submissions: rows.results });
});

teacher.post('/submissions/:id/grade', async (c) => {
  const subId = parseInt(c.req.param('id'), 10);
  const body = await c.req.json<{ score?: number }>().catch(() => ({} as { score?: number }));
  const score = Number(body.score);

  if (!subId || !Number.isFinite(score) || score < 0) {
    return c.json({ error: 'Valid submission ID and non-negative score are required.' }, 400);
  }

  await c.env.DB.prepare(
    'UPDATE submissions SET score = ?, needs_review = 0, is_graded = 1 WHERE id = ?'
  )
    .bind(score, subId)
    .run();

  return c.json({ ok: true });
});

// Question Bank CRUD (teacher-only)
teacher.get('/question-bank', async (c) => {
  const subject = c.req.query('subject');
  const classLevel = c.req.query('class_level');
  const qType = c.req.query('q_type');
  const difficulty = c.req.query('difficulty');
  const search = (c.req.query('search') ?? '').trim().toLowerCase();

  let sql = 'SELECT * FROM question_bank WHERE 1=1';
  const binds: unknown[] = [];

  if (subject && ['Math', 'English'].includes(subject)) {
    sql += ' AND subject = ?';
    binds.push(subject);
  }
  if (classLevel && ['SSC', 'HSC'].includes(classLevel)) {
    sql += ' AND class_level = ?';
    binds.push(classLevel);
  }
  if (qType && ['MCQ', 'TF', 'SHORT', 'CQ'].includes(qType)) {
    sql += ' AND q_type = ?';
    binds.push(qType);
  }
  if (difficulty && ['Easy', 'Medium', 'Hard'].includes(difficulty)) {
    sql += ' AND difficulty = ?';
    binds.push(difficulty);
  }
  if (search) {
    sql += ' AND (LOWER(question_text) LIKE ? OR LOWER(topic) LIKE ?)';
    binds.push(`%${search}%`, `%${search}%`);
  }

  sql += ' ORDER BY id DESC';
  const stmt = c.env.DB.prepare(sql);
  const rows = binds.length > 0 ? await stmt.bind(...binds).all() : await stmt.all();
  return c.json({ questions: rows.results });
});

teacher.post('/question-bank', async (c) => {
  const body = await c.req
    .json<{
      subject?: string;
      class_level?: string;
      topic?: string;
      q_type?: string;
      difficulty?: string;
      question_text?: string;
      opt_a?: string | null;
      opt_b?: string | null;
      opt_c?: string | null;
      opt_d?: string | null;
      correct_answer?: string;
      acceptable_answers?: string[];
      subquestions?: Array<{ label: string; text: string; marks: number }>;
      explanation?: string | null;
      marks?: number;
    }>()
    .catch(() => ({} as Record<string, never>));

  const subject = body.subject ?? '';
  const classLevel = body.class_level ?? '';
  const topic = (body.topic ?? '').trim();
  const qType = body.q_type ?? '';
  const difficulty = body.difficulty ?? 'Medium';
  const questionText = (body.question_text ?? '').trim();
  const correctAnswer = (body.correct_answer ?? '').trim();
  const marks = Math.max(0.5, Number(body.marks ?? 1));

  if (
    !['Math', 'English'].includes(subject) ||
    !['SSC', 'HSC'].includes(classLevel) ||
    !topic ||
    !['MCQ', 'TF', 'SHORT', 'CQ'].includes(qType) ||
    !['Easy', 'Medium', 'Hard'].includes(difficulty) ||
    !questionText ||
    !correctAnswer
  ) {
    return c.json({ error: 'All required question fields must be valid.' }, 400);
  }

  const res = await c.env.DB.prepare(
    `INSERT INTO question_bank
      (subject, class_level, topic, q_type, difficulty, question_text, opt_a, opt_b, opt_c, opt_d, correct_answer, acceptable_answers_json, subquestions_json, explanation, marks)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      subject,
      classLevel,
      topic,
      qType,
      difficulty,
      questionText,
      body.opt_a ?? null,
      body.opt_b ?? null,
      body.opt_c ?? null,
      body.opt_d ?? null,
      correctAnswer,
      body.acceptable_answers ? JSON.stringify(body.acceptable_answers) : null,
      body.subquestions ? JSON.stringify(body.subquestions) : null,
      body.explanation ?? null,
      marks
    )
    .run();

  return c.json({ id: res.meta.last_row_id }, 201);
});

teacher.patch('/question-bank/:id', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  const body = await c.req
    .json<{
      subject?: string;
      class_level?: string;
      topic?: string;
      q_type?: string;
      difficulty?: string;
      question_text?: string;
      opt_a?: string | null;
      opt_b?: string | null;
      opt_c?: string | null;
      opt_d?: string | null;
      correct_answer?: string;
      explanation?: string | null;
      marks?: number;
    }>()
    .catch(() => ({} as Record<string, never>));

  if (!id || !body.question_text?.trim() || !body.correct_answer?.trim()) {
    return c.json({ error: 'Valid question ID, text, and answer are required.' }, 400);
  }

  await c.env.DB.prepare(
    `UPDATE question_bank
     SET subject = ?, class_level = ?, topic = ?, q_type = ?, difficulty = ?,
         question_text = ?, opt_a = ?, opt_b = ?, opt_c = ?, opt_d = ?,
         correct_answer = ?, explanation = ?, marks = ?, updated_at = datetime('now', '+6 hours')
     WHERE id = ?`
  )
    .bind(
      body.subject ?? 'Math',
      body.class_level ?? 'SSC',
      (body.topic ?? 'General').trim(),
      body.q_type ?? 'MCQ',
      body.difficulty ?? 'Medium',
      body.question_text.trim(),
      body.opt_a ?? null,
      body.opt_b ?? null,
      body.opt_c ?? null,
      body.opt_d ?? null,
      body.correct_answer.trim(),
      body.explanation ?? null,
      Math.max(0.5, Number(body.marks ?? 1)),
      id
    )
    .run();

  return c.json({ ok: true });
});

teacher.delete('/question-bank/:id', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  if (!id) return c.json({ error: 'Invalid question ID.' }, 400);
  await c.env.DB.prepare('DELETE FROM question_bank WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});

export default teacher;
