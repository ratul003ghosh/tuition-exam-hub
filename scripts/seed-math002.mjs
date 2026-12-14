#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const isRemote = process.argv.includes('--remote');
const esc = (s) => String(s).replace(/'/g, "''");

const start = new Date().toISOString();
const end = '2026-12-20T17:59:59.000Z'; // 20.12.26 23:59:59 Asia/Dhaka (+06:00)

const mcqs = [
  ['a + 1/a = 2 হলে, নিচের কোনটি সত্য নয়?', 'a² + 1/a² = 2', 'a⁵ + 1/a⁵ = 2', 'a - 1/a = 2', 'সবগুলো', 'C'],
  ['a + b + c = 0 হলে, নিচের কোনটি সত্য নয়?', 'a³ + b³ + c³ = 3abc', 'a² + b² + c² = -2(ab + bc + ca)', '(a + b)³ = c³, যেখানে c ≠ 0', 'সবগুলো', 'C'],
  ['f(x) = x³ - 7x + 6 বহুপদীর ক্ষেত্রে, নিচের কোনটি সত্য নয়?', '(x - 1) একটি উৎপাদক', '(x + 2) একটি উৎপাদক', '(x + 3) একটি উৎপাদক', 'সবগুলো', 'B'],
  ['বীজগাণিতিক নিয়ম বিবেচনা করো। নিচের কোনটি সত্য নয়?', 'সকল ধনাত্মক a, b এর জন্য √(a² + b²) = a + b', 'a ≠ b এবং ab ≠ 0 হলে (a - b)³ = a³ - b³', 'x² + 4 কে বাস্তব সহগবিশিষ্ট দুটি একঘাত উৎপাদকে প্রকাশ করা যায়', 'সবগুলো', 'D'],
  ['x + y = 7 এবং xy = 10 হলে, নিচের কোনটি সত্য নয়?', 'x² + y² = 29', '(x - y)² = 9', 'x - y এর মান কেবল 3', 'সবগুলো', 'C'],
  ['x - 1/x = 1 হলে, নিচের কোনটি সত্য নয়?', 'x² + 1/x² = 3', 'x³ - 1/x³ = 2', '(x + 1/x)² = 5', 'সবগুলো', 'B'],
  ['উৎপাদকে বিশ্লেষণের ক্ষেত্রে, নিচের কোনটি সত্য নয়?', 'a³ + 8 = (a + 2)(a² + 2a + 4)', 'x² - 5x + 6 = (x - 2)(x - 3)', 'x⁴ + x² + 1 = (x² + x + 1)(x² - x + 1)', 'সবগুলো', 'A'],
  ['P(x) = 2x³ + x² - 5x + 2 হলে, নিচের কোনটি সত্য নয়?', '(x - 2), P(x) এর একটি উৎপাদক', '(2x - 1), P(x) এর একটি উৎপাদক', 'P(x) কে (x + 1) দ্বারা ভাগ করলে ভাগশেষ 6', 'সবগুলো', 'A'],
  ['একটি পণ্যের দাম প্রথমে ২০% বাড়ানো হলো, পরে ২০% কমানো হলো। নিচের কোনটি সত্য নয়?', 'শেষ দাম আসল দামের চেয়ে ৪% কম', 'আসল দাম ১০০ টাকা হলে শেষ দাম ৯৬ টাকা', 'আগে ২০% কমিয়ে পরে ২০% বাড়ালে শেষ দাম ভিন্ন হতো', 'সবগুলো', 'C'],
  ['একটি কাজ রনি একা ১০ দিনে এবং সুমি একা ১৫ দিনে করতে পারে। নিচের কোনটি সত্য নয়?', 'দুজনে একত্রে কাজটি ১২.৫ দিনে করবে', 'দুজনে একত্রে ১ দিনে কাজটির ১/২৫ অংশ করবে', 'দুজনে একত্রে ৩ দিনে কাজটির এক-তৃতীয়াংশ করবে', 'সবগুলো', 'D'],
];

const cqs = [
  ['সৃজনশীল ১:\nx² = 5 + 2√6, p = √5 - √3\n(ক) উৎপাদকে বিশ্লেষণ করো: 16a² + 1/(16a²) - 2 + 16a - 1/a (২)\n(খ) প্রমাণ করো যে, (x⁶ - 1)/x³ - √2((x⁴ + 1)/x²) = 12√2 (৪)\n(গ) p³ - 8/p³ এর মান নির্ণয় করো। (৪)', 'Teacher manual grading'],
  ['সৃজনশীল ২:\nx⁴ + x²y² + y⁴ = 27, x² + xy + y² = 9 এবং l = 3ᵐ + 3^(1-m)\n(ক) p⁴ + p² - 2 কে উৎপাদকে বিশ্লেষণ করো। (২)\n(খ) প্রমাণ করো যে, 3xy(x² + y²) = 54 (৪)\n(গ) l = 4 হলে m এর মান নির্ণয় করো। (৪)', 'Teacher manual grading'],
  ['সৃজনশীল ৩:\n(i) a² - 2√6a + 1 = 0 এবং (ii) x - 5 = 2√6\n(ক) 4b² + 1/(4b²) - 2 + 4b - 1/b কে উৎপাদকে বিশ্লেষণ করো। (২)\n(খ) প্রমাণ করো যে, x√x - 1/(x√x) = 22√2 (৪)\n(গ) দেখাও যে, (a¹⁰ + 1)/a⁵ = 922√6 (৪)', 'Teacher manual grading'],
  ['সৃজনশীল ৪:\n(i) p² + q² = ⁴√64  (ii) p² - q² = ⁴√81  (iii) (a + 2) + 1/(a + 2) = 5\n(ক) উৎপাদকে বিশ্লেষণ করো: x⁴ + 64 (২)\n(খ) 8p²q²(p⁴ + q⁴) এর মান নির্ণয় করো। (৪)\n(গ) (iii) নং উদ্দীপকের আলোকে দেখাও যে, (a + 2)⁵ + 1/(a + 2)⁵ = 2525 (৪)', 'Teacher manual grading'],
];

let sql = `INSERT INTO exams (subject, chapter_name, exam_type, exam_mode, total_marks, group_id, start_time, end_time, duration_mins)
VALUES ('Math', 'math002 (MCQ): অধ্যায় ৩ — বীজগাণিতিক রাশি (৩.১–৩.৫)', 'MCQ', 'FORM', 10, NULL, '${start}', '${end}', 12);\n`;

for (const [q, a, b, c, d, ans] of mcqs) {
  sql += `INSERT INTO questions (exam_no, q_type, question_text, opt_a, opt_b, opt_c, opt_d, correct_answer, marks)
VALUES ((SELECT MAX(exam_no) FROM exams), 'MCQ', '${esc(q)}', '${esc(a)}', '${esc(b)}', '${esc(c)}', '${esc(d)}', '${esc(ans)}', 1);\n`;
}

sql += `INSERT INTO exams (subject, chapter_name, exam_type, exam_mode, total_marks, group_id, start_time, end_time, duration_mins)
VALUES ('Math', 'math002 (CQ): অধ্যায় ৩ — বীজগাণিতিক রাশি (৩.১–৩.৫)', 'CQ', 'FORM', 40, NULL, '${start}', '${end}', 120);\n`;

for (const [q, ans] of cqs) {
  sql += `INSERT INTO questions (exam_no, q_type, question_text, correct_answer, marks)
VALUES ((SELECT MAX(exam_no) FROM exams), 'CQ', '${esc(q)}', '${esc(ans)}', 10);\n`;
}

const tmpFile = join(tmpdir(), `seed-math002-${Date.now()}.sql`);
writeFileSync(tmpFile, sql, 'utf8');

try {
  execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['wrangler', 'd1', 'execute', 'exam-platform-db', isRemote ? '--remote' : '--local', '--file', tmpFile],
    { stdio: 'inherit', shell: process.platform === 'win32' }
  );
  console.log(`math002 seeded (${isRemote ? 'remote' : 'local'} D1): MCQ (10m, 12 min) + CQ (40m, 120 min), open until 20.12.26.`);
} finally {
  try { unlinkSync(tmpFile); } catch {}
}
