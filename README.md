# SSC Tuition Exam Portal

A modern Tuition Exam Portal for an SSC teacher (Math & English) with 4 students, built with PHP, MySQL, Tailwind CSS, and Vanilla JavaScript.

## Setup
1. Import `database.sql` into MySQL.
2. Copy `config/db.example.php` to `config/db.php` and update your database credentials.
3. Run `setup_users.php` in your browser or CLI once to ensure the default accounts are seeded with valid password hashes.
4. Log in at `index.php`:
   - **Teacher:** `teacher` / `admin123`
   - **Students:** `student1`..`student4` / `pass123`
