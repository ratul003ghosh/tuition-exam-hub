PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS student_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now', '+6 hours'))
);

INSERT OR IGNORE INTO student_groups (id, name) VALUES (1, 'SSC'), (2, 'HSC');

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('teacher', 'student')),
    group_id INTEGER NULL REFERENCES student_groups(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', '+6 hours'))
);

CREATE TABLE IF NOT EXISTS exams (
    exam_no INTEGER PRIMARY KEY AUTOINCREMENT,
    subject TEXT NOT NULL CHECK (subject IN ('Math', 'English')),
    chapter_name TEXT NOT NULL,
    exam_type TEXT NOT NULL CHECK (exam_type IN ('MCQ', 'CQ', 'MIXED')),
    group_id INTEGER NULL REFERENCES student_groups(id) ON DELETE SET NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    duration_mins INTEGER NOT NULL DEFAULT 40,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now', '+6 hours'))
);

CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_no INTEGER NOT NULL REFERENCES exams(exam_no) ON DELETE CASCADE,
    q_type TEXT NOT NULL CHECK (q_type IN ('MCQ', 'TF', 'SHORT', 'CQ')),
    question_text TEXT NOT NULL,
    opt_a TEXT NULL,
    opt_b TEXT NULL,
    opt_c TEXT NULL,
    opt_d TEXT NULL,
    correct_answer TEXT NOT NULL,
    acceptable_answers_json TEXT NULL,
    marks REAL NOT NULL DEFAULT 1.0
);

CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_no INTEGER NOT NULL REFERENCES exams(exam_no) ON DELETE RESTRICT,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    answers_json TEXT NOT NULL,
    score REAL NOT NULL DEFAULT 0.0,
    total_marks REAL NOT NULL DEFAULT 0.0,
    needs_review INTEGER NOT NULL DEFAULT 0,
    is_graded INTEGER NOT NULL DEFAULT 0,
    submitted_at TEXT NOT NULL DEFAULT (datetime('now', '+6 hours')),
    UNIQUE (exam_no, student_id)
);

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', '+6 hours'))
);

CREATE TABLE IF NOT EXISTS login_attempts (
    attempt_key TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT NULL
);

CREATE TABLE IF NOT EXISTS exam_timers (
    exam_no INTEGER NOT NULL REFERENCES exams(exam_no) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    started_at TEXT NOT NULL,
    PRIMARY KEY (exam_no, student_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    details TEXT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', '+6 hours'))
);

CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_no);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
