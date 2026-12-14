#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const isRemote = process.argv.includes('--remote');
const esc = (s) => String(s).replace(/'/g, "''");

const start = new Date().toISOString();
const end = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const mcqs = [
  ['0.16̇ (0.16̄) সংখ্যাটিকে সাধারণ ভগ্নাংশে প্রকাশ করলে কোনটি পাওয়া যায়?', '1/5', '1/6', '2/11', '1/7', 'B'],
  ['নিচের কোনটি অমূলদ সংখ্যা?', '√18 - 3√2', '√50 / √2', '√3 + √12', '√27 / √3', 'C'],
  ['a = √5 + √2 হলে a² এর মান কোনটি?', '7 + √10', '7 + 2√10', '5 + 2√10', '7 - 2√10', 'B'],
  ['1 / (√7 - √5) এর হর মূলদ করলে কোনটি পাওয়া যায়?', '(√7 - √5)/2', '(√7 + √5)/2', '√7 + √5', '(√7 + √5)/12', 'B'],
  ['দুটি সংখ্যার মৌলিক উৎপাদকে বিশ্লেষণ: A = 2⁴ × 3² × 5 এবং B = 2² × 3³ × 7 হলে তাদের ল.সা.গু. কত?', '৩৭৮০', '৭৫৬০', '১৫১২০', '৩০২৪০', 'C'],
  ['A সেটে ৪টি উপাদান থাকলে P(A) সেটে কয়টি উপসেট থাকবে?', '৮', '১২', '১৬', '২৪', 'C'],
  ['n(A) = 22, n(B) = 19 এবং n(A ∩ B) = 8 হলে n(A ∪ B) কত?', '৩১', '৩৩', '৩৫', '৪১', 'B'],
  ['U = {1, 2, 3, ..., 12}, A = {x ∈ U : x জোড়} এবং B = {x ∈ U : 3 | x} হলে n((A ∪ B)\') কত?', '২', '৩', '৪', '৫', 'C'],
  ['n(A) = 3 এবং n(B) = 5 হলে n(A × B) কত?', '৮', '১৫', '২৫', '১২৫', 'B'],
  ['দুটি সেট A ও B-এর জন্য n(A ∩ B) = 2 হলে n(P(A) ∩ P(B)) কত?', '২', '৩', '৪', '৮', 'C'],
  ['তিনটি সেটের জন্য দেওয়া আছে: n(A)=32, n(B)=29, n(C)=25, n(A∩B)=12, n(B∩C)=10, n(A∩C)=9, n(A∩B∩C)=4। তাহলে n(A∪B∪C) কত?', '৫৭', '৫৮', '৫৯', '৬০', 'C'],
  ['A = {-2, -1, 0, 1, 2}, B = {-1, 0, 3} এবং R = {(x, y) ∈ A × B : y = x² - 1} হলে R দ্বারা নির্ধারিত f : A → B ফাংশনটি কোন ধরনের?', 'এক-এক এবং অন্তর্গত', 'এক-এক এবং সর্বব্যাপী', 'বহু-এক এবং সর্বব্যাপী', 'বহু-এক এবং অন্তর্গত', 'C'],
  ['নিচের ফাংশনটির ডোমেন কোনটি? f(x) = (x² - 9) / (x² - 5x + 6)', 'R - {3}', 'R - {2}', 'R - {2, 3}', 'R', 'C'],
  ['f(x) = 2x - 3, যেখানে A = {-1, 0, 2, 4} হলে f-এর রেঞ্জ কোনটি?', '{-5, -3, 1, 5}', '{-3, -1, 1, 3}', '{-5, -3, 2, 5}', '{-1, 0, 2, 4}', 'A'],
  ['f(x) = (x + 1)/(x - 1), যেখানে x ∈ R - {1}। ফাংশনটির রেঞ্জ কোনটি?', 'R - {0}', 'R - {1}', 'R - {-1}', 'R', 'B'],
  ['যদি g(x) = (3x + 1)/(3x - 1) হয়, তবে g(1/2) এর মান কত?', '৩', '৪', '৫', '৬', 'C'],
  ['f(x) = x² - 2 এবং g(x) = 1/(x + 1) হলে f(g(1)) এর মান কত?', '-7/4', '-3/4', '7/4', '-1/2', 'A'],
  ['f(x) = (1 + x)/(1 - x) হলে, x > 0, x ≠ 1 এর জন্য [f(2x/(1+x²)) + 1] / [f(2x/(1+x²)) - 1] এর মান কত?', '(x² + 1)/(2x)', '2x/(x² + 1)', '(x² - 1)/(2x)', '2x/(x² - 1)', 'A'],
  ['P(x) = (1 + x³ + x⁶)/x³ হলে P(2) এর মান কত?', '63/8', '71/8', '73/8', '75/8', 'C'],
  ['P(x) = (1 + x³ + x⁶)/x³, যেখানে x > 0। P(x)-এর সর্বনিম্ন মান কত?', '১', '২', '৩', '৪', 'C'],
];

const shorts = [
  ['নিচের সংখ্যাটির হর মূলদ করো: 1 / (√7 - √3)', '(√7 + √3) / 4'],
  ['প্রমাণ করো যে, 3√2 একটি অমূলদ সংখ্যা।', 'Teacher manual review'],
  ['যদি A = {-2, -1, 0, 1, 2} এবং B = {-1, 1, 3} হয়, তবে A ∩ B এবং A - B নির্ণয় করো।', 'A∩B={-1,1}, A-B={-2,0,2}'],
  ['n(A) = 3 এবং n(B) = 4 হলে n(P(A × B)) নির্ণয় করো।', '4096'],
  ['f(x) = (1 + x)/(1 - x) হলে প্রমাণ করো যে, f(-x) = 1/f(x) যেখানে x ≠ -1, 1।', 'Teacher manual review'],
  ['যেসকল সংখ্যা দ্বারা 52 সংখ্যাটিকে ভাগ করলে 10 অবশিষ্ট থাকে তাদের সেট নির্ণয় করো।', '{14, 21, 42}'],
];

const cqs = [
  ['সৃজনশীল প্রশ্ন ১ — সেট ও ভেনচিত্র: একটি বিদ্যালয়ের ১১০ জন শিক্ষার্থীর ওপর জরিপ চালিয়ে দেখা গেল, ৫৮ জন গণিত, ৫২ জন ইংরেজি এবং ৪৬ জন বিজ্ঞান পছন্দ করে। n(A∩B)=28, n(B∩C)=24, n(A∩C)=22, n(A∩B∩C)=12।\n(ক) তিনটি সেটের সংযুক্তির সূত্রটি লেখো। (১)\n(খ) অন্তত একটি বিষয় পছন্দ করে এমন শিক্ষার্থীর সংখ্যা নির্ণয় করো। (২)\n(গ) শুধু ইংরেজি পছন্দকারী এবং ঠিক দুটি বিষয় পছন্দকারী শিক্ষার্থীর সংখ্যা পৃথকভাবে নির্ণয় করো। (৩)\n(ঘ) ঠিক একটি বিষয় পছন্দকারী শিক্ষার্থীর সংখ্যা এবং কোনো বিষয়ই পছন্দ করে না এমন শিক্ষার্থীর সংখ্যা নির্ণয় করো। ভেনচিত্রের সাহায্যে দেখাও। (৪)', 'n(A∪B∪C) = 84; No subject = 26'],
  ['সৃজনশীল প্রশ্ন ২ — সম্পর্ক, ডোমেন ও রেঞ্জ: ধরা যাক, A = {x ∈ ℤ : x² < 10} এবং B = {0, 1, 4, 9}। R = {(x, y) ∈ A × B : y = x²}।\n(ক) A সেটটিকে তালিকা পদ্ধতিতে প্রকাশ করো। (২)\n(খ) R সম্পর্কটিকে তালিকা পদ্ধতিতে প্রকাশ করো। (৪)\n(গ) R-এর ডোমেন ও রেঞ্জ নির্ণয় করো। (৩)\n(ঘ) R দ্বারা নির্ধারিত f : A → B ফাংশনটি এক-এক? যুক্তিসহ বিশ্লেষণ করো। (১)', 'A={-3,-2,-1,0,1,2,3}; Not one-one'],
  ['সৃজনশীল প্রশ্ন ৩ — ফাংশন ও বীজগাণিতিক প্রমাণ: f(t) = (1+t)/(1-t) এবং g(x) = 2x/(1+x²)।\n(ক) f(0) এর মান নির্ণয় করো। (২)\n(খ) f(g(x))-কে সরল আকারে প্রকাশ করো। f(1/5) নির্ণয় করো। (৪)\n(গ) প্রমাণ করো যে, [f(g(x))+1]/[f(g(x))-1] = (x²+1)/(2x)। (৪)', 'f(0)=1; f(g(x))=((1+x)/(1-x))²'],
  ['সৃজনশীল প্রশ্ন ৪ — যৌগিক ফাংশন, ডোমেন ও সর্বনিম্ন মান: g(x) = (3x+1)/(3x-1) এবং h(t) = t² + 1/t² যেখানে t ≠ 0।\n(ক) g(x)-এর ডোমেন নির্ণয় করো। (১)\n(খ) g(0) এবং g(1) এর মান নির্ণয় করো। (২)\n(গ) g(x)-এর রেঞ্জ নির্ণয় করো। (৩)\n(ঘ) F(x) = h(g(x)) হলে F(x)-এর ডোমেন এবং সর্বনিম্ন মান নির্ণয় করো। (৪)', 'Domain R-{1/3}; Min value 2'],
  ['সৃজনশীল প্রশ্ন ৫ — বাস্তব সংখ্যা: তিনটি বাস্তব সংখ্যা p = 0.35̄, q = 1.27̄ এবং r = √7।\n(ক) p ও q-কে সদৃশ আবৃত্ত দশমিক ভগ্নাংশে প্রকাশ করো। (১)\n(খ) p + q নির্ণয় করে ফলাফলকে সাধারণ ভগ্নাংশে প্রকাশ করো। (২)\n(গ) r এবং 3-এর মধ্যে একটি মূলদ ও একটি অমূলদ সংখ্যা নির্ণয় করো। (৩)\n(ঘ) প্রমাণ করো যে, যেকোনো চারটি ক্রমিক স্বাভাবিক সংখ্যার গুণফলের সাথে 1 যোগ করলে যোগফল একটি পূর্ণবর্গ সংখ্যা হয়। (৪)', 'Paper-based proof & calculation'],
];

let sql = `INSERT INTO exams (subject, chapter_name, exam_type, group_id, start_time, end_time, duration_mins)
VALUES ('Math', 'অধ্যায় ১: বাস্তব সংখ্যা | অধ্যায় ২: সেট ও ফাংশন (Exam 001)', 'MIXED', 1, '${start}', '${end}', 120);\n`;

for (const [q, a, b, c, d, ans] of mcqs) {
  sql += `INSERT INTO questions (exam_no, q_type, question_text, opt_a, opt_b, opt_c, opt_d, correct_answer, marks)
  SELECT last_insert_rowid(), 'MCQ', '${esc(q)}', '${esc(a)}', '${esc(b)}', '${esc(c)}', '${esc(d)}', '${esc(ans)}', 1 FROM exams ORDER BY exam_no DESC LIMIT 1;\n`;
}

// Actually, last_insert_rowid() only works for the immediate next statement; use (SELECT MAX(exam_no) FROM exams)
sql = `INSERT INTO exams (subject, chapter_name, exam_type, group_id, start_time, end_time, duration_mins)
VALUES ('Math', 'অধ্যায় ১: বাস্তব সংখ্যা | অধ্যায় ২: সেট ও ফাংশন (Exam 001)', 'MIXED', 1, '${start}', '${end}', 120);\n`;

for (const [q, a, b, c, d, ans] of mcqs) {
  sql += `INSERT INTO questions (exam_no, q_type, question_text, opt_a, opt_b, opt_c, opt_d, correct_answer, marks)
VALUES ((SELECT MAX(exam_no) FROM exams), 'MCQ', '${esc(q)}', '${esc(a)}', '${esc(b)}', '${esc(c)}', '${esc(d)}', '${esc(ans)}', 1);\n`;
}
for (const [q, ans] of shorts) {
  sql += `INSERT INTO questions (exam_no, q_type, question_text, correct_answer, marks)
VALUES ((SELECT MAX(exam_no) FROM exams), 'SHORT', '${esc(q)}', '${esc(ans)}', 2);\n`;
}
for (const [q, ans] of cqs) {
  sql += `INSERT INTO questions (exam_no, q_type, question_text, correct_answer, marks)
VALUES ((SELECT MAX(exam_no) FROM exams), 'CQ', '${esc(q)}', '${esc(ans)}', 10);\n`;
}

const tmpFile = join(tmpdir(), `seed-exam-001-${Date.now()}.sql`);
writeFileSync(tmpFile, sql, 'utf8');

try {
  execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['wrangler', 'd1', 'execute', 'exam-platform-db', isRemote ? '--remote' : '--local', '--file', tmpFile],
    { stdio: 'inherit', shell: process.platform === 'win32' }
  );
  console.log(`Exam 001 seeded (${isRemote ? 'remote' : 'local'} D1): 20 MCQ + 6 Short + 5 CQ = 82 marks.`);
} finally {
  try { unlinkSync(tmpFile); } catch {}
}
