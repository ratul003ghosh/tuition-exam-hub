CREATE DATABASE IF NOT EXISTS `ssc_exam_portal` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `ssc_exam_portal`;

-- 1. Users table
CREATE TABLE IF NOT EXISTS `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `full_name` VARCHAR(100) NOT NULL,
    `username` VARCHAR(50) NOT NULL UNIQUE,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('teacher', 'student') NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Exams table
CREATE TABLE IF NOT EXISTS `exams` (
    `exam_no` INT AUTO_INCREMENT PRIMARY KEY,
    `subject` ENUM('Math', 'English') NOT NULL,
    `chapter_name` VARCHAR(150) NOT NULL,
    `exam_type` ENUM('MCQ', 'CQ') NOT NULL,
    `start_time` DATETIME NOT NULL,
    `end_time` DATETIME NOT NULL,
    `duration_mins` INT DEFAULT 40,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Questions table
CREATE TABLE IF NOT EXISTS `questions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `exam_no` INT NOT NULL,
    `q_type` ENUM('MCQ', 'TF', 'CQ') NOT NULL,
    `question_text` TEXT NOT NULL,
    `opt_a` VARCHAR(255) NULL,
    `opt_b` VARCHAR(255) NULL,
    `opt_c` VARCHAR(255) NULL,
    `opt_d` VARCHAR(255) NULL,
    `correct_answer` TEXT NOT NULL,
    `marks` INT DEFAULT 1,
    CONSTRAINT `fk_questions_exam` FOREIGN KEY (`exam_no`) REFERENCES `exams`(`exam_no`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Submissions table
CREATE TABLE IF NOT EXISTS `submissions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `exam_no` INT NOT NULL,
    `student_id` INT NOT NULL,
    `answers_json` LONGTEXT NOT NULL,
    `score` DECIMAL(5,2) DEFAULT 0.00,
    `total_marks` DECIMAL(5,2) DEFAULT 0.00,
    `is_graded` TINYINT(1) DEFAULT 0,
    `submitted_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_submissions_exam` FOREIGN KEY (`exam_no`) REFERENCES `exams`(`exam_no`) ON DELETE CASCADE,
    CONSTRAINT `fk_submissions_student` FOREIGN KEY (`student_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    UNIQUE KEY `uq_exam_student` (`exam_no`, `student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default accounts (teacher / admin123, student1..student4 / pass123)
INSERT INTO `users` (`full_name`, `username`, `password_hash`, `role`) VALUES
('SSC Teacher', 'teacher', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'teacher'),
('Student One', 'student1', '$2y$10$TKh8H1.PfQx37YgCzwiKb.KjNyWgaHb9cbcoQgdIVFlYg7B77UdFm', 'student'),
('Student Two', 'student2', '$2y$10$TKh8H1.PfQx37YgCzwiKb.KjNyWgaHb9cbcoQgdIVFlYg7B77UdFm', 'student'),
('Student Three', 'student3', '$2y$10$TKh8H1.PfQx37YgCzwiKb.KjNyWgaHb9cbcoQgdIVFlYg7B77UdFm', 'student'),
('Student Four', 'student4', '$2y$10$TKh8H1.PfQx37YgCzwiKb.KjNyWgaHb9cbcoQgdIVFlYg7B77UdFm', 'student')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`), `role` = VALUES(`role`);
