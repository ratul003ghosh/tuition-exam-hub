<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Forbidden: This script can only be executed from the command line.');
}

require_once __DIR__ . '/config/db.php';

$secretsPath = __DIR__ . '/config/secrets.php';
if (!file_exists($secretsPath)) {
    exit("Error: config/secrets.php not found. Copy config/secrets.example.php to config/secrets.php first.\n");
}

$secrets = require $secretsPath;
$users   = array_merge([$secrets['teacher']], $secrets['students']);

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

echo "Seeded/updated " . count($users) . " users successfully.\n";
echo "Teacher account -> username: {$secrets['teacher']['username']} | password: {$secrets['teacher']['password']}\n";
