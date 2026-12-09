<?php
declare(strict_types=1);

require __DIR__ . '/config.php';

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$name = trim((string) getenv('ADMIN_NAME'));
$email = strtolower(trim((string) getenv('ADMIN_EMAIL')));
$password = (string) getenv('ADMIN_PASSWORD');
if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 12) {
    fwrite(STDERR, "Set ADMIN_NAME, ADMIN_EMAIL, dan ADMIN_PASSWORD (minimal 12 karakter) sebelum menjalankan skrip ini.\n");
    exit(1);
}

try {
    $statement = database()->prepare(
        "INSERT INTO users (nama, email, password, no_telepon, role, status) VALUES (?, ?, ?, NULL, 'admin', 1)"
    );
    $statement->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
    fwrite(STDOUT, "Akun admin berhasil dibuat untuk {$email}.\n");
} catch (PDOException $error) {
    if ($error->getCode() === '23000') {
        fwrite(STDERR, "Email tersebut sudah terdaftar.\n");
        exit(1);
    }
    throw $error;
}
