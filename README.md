# SSC Tuition Exam Portal (`tuition-exam-hub`)

A modern, role-isolated Tuition Exam Portal built for an SSC teacher (Math & English) and 4 students.

## Key Features
- **Strict Role & Session Isolation:** Teacher (`teacher/`) and Student (`student/`) routes are protected by `includes/auth_guard.php`, with student queries strictly scoped to their own `student_id`.
- **40-Minute Synced MCQ / True-False Engine:** Session-synced countdown timer (`$_SESSION['exam_start_' . $exam_no]`) that persists across page refreshes, auto-submits at `00:00`, and grades instantly against `questions.correct_answer`.
- **Time-Gated CQ Room & Anti-Screenshot Layer:** Enforces `Asia/Dhaka` `start_time` / `end_time` gates, disables text selection/printing/copy shortcuts, blurs on tab switch, and renders a repeating diagonal **Dynamic Watermark Overlay** with the student's name, username, exam number, and timestamp.
- **Teacher Grading & Solution Reveal:** Teachers review typed CQ answers and handwritten script uploads side-by-side with the Model Answer, then publish marks to unlock the official solution for that student.
- **Security Hardening:** Password hashing (`password_hash` / `password_verify`), Change Password page (`auth/change_password.php`), randomized upload filenames (`bin2hex(random_bytes(16))`), and `uploads/.htaccess` blocking directory listing and PHP script execution.

## Tech Stack
- **Backend:** PHP 8+ (PDO with prepared statements)
- **Database:** MySQL / MariaDB
- **Frontend:** HTML5, Tailwind CSS (CDN), Vanilla JavaScript

## Local Setup Instructions
1. **Import Database:** Import `database.sql` into MySQL/MariaDB (creates `ssc_exam_portal` with 4 normalized tables).
2. **Configure DB Connection:** Copy `config/db.example.php` to `config/db.php` and update your database credentials (`config/db.php` is ignored by Git).
3. **Seed Default Accounts:** Run `setup_users.php` once in your browser or CLI (`php setup_users.php`) to ensure all 5 accounts have valid `password_hash()` hashes, then **delete `setup_users.php`** before deploying live.
4. **Launch:** Open `index.php` in your browser.

## Default Test Credentials

| Role | Username | Password |
| :--- | :--- | :--- |
| Teacher | `teacher` | `admin123` |
| Student 1 | `student1` | `pass123` |
| Student 2 | `student2` | `pass123` |
| Student 3 | `student3` | `pass123` |
| Student 4 | `student4` | `pass123` |

## Live Deployment Security Notes
- **Delete `setup_users.php`** immediately after seeding the database.
- Change all default passwords using **Change Password** (`auth/change_password.php`).
- Ensure `config/db.php` is never committed to version control.
- Verify Apache `AllowOverride` is enabled so `uploads/.htaccess` blocks directory indexing and script execution.
