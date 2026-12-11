PRAGMA foreign_keys = ON;

ALTER TABLE exams ADD COLUMN exam_mode TEXT NOT NULL DEFAULT 'FORM' CHECK (exam_mode IN ('PDF', 'FORM'));
ALTER TABLE exams ADD COLUMN total_marks REAL NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS exam_pdfs (
    exam_no INTEGER PRIMARY KEY REFERENCES exams(exam_no) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    content_base64 TEXT NOT NULL,
    uploaded_at TEXT NOT NULL DEFAULT (datetime('now', '+6 hours'))
);

CREATE TABLE IF NOT EXISTS exam_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_no INTEGER NOT NULL REFERENCES exams(exam_no) ON DELETE RESTRICT,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    started_at TEXT NOT NULL,
    deadline_at TEXT NOT NULL,
    submitted_at TEXT NULL,
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'expired')),
    saved_answers_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL DEFAULT (datetime('now', '+6 hours')),
    UNIQUE (exam_no, student_id)
);

CREATE INDEX IF NOT EXISTS idx_attempts_exam_student ON exam_attempts(exam_no, student_id);
