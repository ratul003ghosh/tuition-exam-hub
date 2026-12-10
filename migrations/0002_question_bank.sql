PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS question_bank (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject TEXT NOT NULL CHECK (subject IN ('Math', 'English')),
    class_level TEXT NOT NULL CHECK (class_level IN ('SSC', 'HSC')),
    topic TEXT NOT NULL,
    q_type TEXT NOT NULL CHECK (q_type IN ('MCQ', 'TF', 'SHORT', 'CQ')),
    difficulty TEXT NOT NULL DEFAULT 'Medium' CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
    question_text TEXT NOT NULL,
    opt_a TEXT NULL,
    opt_b TEXT NULL,
    opt_c TEXT NULL,
    opt_d TEXT NULL,
    correct_answer TEXT NOT NULL,
    acceptable_answers_json TEXT NULL,
    subquestions_json TEXT NULL,
    explanation TEXT NULL,
    marks REAL NOT NULL DEFAULT 1.0,
    created_at TEXT NOT NULL DEFAULT (datetime('now', '+6 hours')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now', '+6 hours'))
);

CREATE INDEX IF NOT EXISTS idx_qb_subject_class ON question_bank(subject, class_level);
CREATE INDEX IF NOT EXISTS idx_qb_type_diff ON question_bank(q_type, difficulty);
