<?php
declare(strict_types=1);

require_once __DIR__ . '/config/db.php';

$users = [
    ['full_name' => 'SSC Teacher',   'username' => 'teacher',  'password' => 'admin123', 'role' => 'teacher'],
    ['full_name' => 'Student One',   'username' => 'student1', 'password' => 'pass123',  'role' => 'student'],
    ['full_name' => 'Student Two',   'username' => 'student2', 'password' => 'pass123',  'role' => 'student'],
    ['full_name' => 'Student Three', 'username' => 'student3', 'password' => 'pass123',  'role' => 'student'],
    ['full_name' => 'Student Four',  'username' => 'student4', 'password' => 'pass123',  'role' => 'student'],
];

$stmt = $pdo->prepare(
    'INSERT INTO users (full_name, username, password_hash, role)
     VALUES (:full_name, :username, :password_hash, :role)
     ON DUPLICATE KEY UPDATE
        full_name = VALUES(full_name),
        password_hash = VALUES(password_hash),
        role = VALUES(role)'
);

foreach ($users as $u) {
    $stmt->execute([
        ':full_name'     => $u['full_name'],
        ':username'      => $u['username'],
        ':password_hash' => password_hash($u['password'], PASSWORD_DEFAULT),
        ':role'          => $u['role'],
    ]);
}

echo "Seeded/reset 5 default users successfully (teacher / admin123, student1..student4 / pass123).";
