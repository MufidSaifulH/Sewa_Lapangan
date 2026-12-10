<?php
declare(strict_types=1);

date_default_timezone_set('Asia/Jakarta');

function database(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getenv('DB_HOST') ?: '127.0.0.1';
    $name = getenv('DB_NAME') ?: 'sewa_lapangan';
    $user = getenv('DB_USER') ?: 'root';
    $password = getenv('DB_PASSWORD') ?: '';

    $pdo = new PDO(
        "mysql:host={$host};dbname={$name};charset=utf8mb4",
        $user,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
    return $pdo;
}

function respond(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function request_data(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }

    $data = json_decode($raw, true);
    if (!is_array($data)) {
        respond(['error' => 'Format permintaan tidak valid.'], 400);
    }
    return $data;
}

function user_schema(): array
{
    static $schema = null;
    if ($schema !== null) {
        return $schema;
    }

    $columns = array_column(database()->query('SHOW COLUMNS FROM users')->fetchAll(), 'Field');
    $legacy = !in_array('nama', $columns, true);
    $schema = [
        'name' => $legacy ? 'name' : 'nama',
        'password' => $legacy ? 'password_hash' : 'password',
        'active' => $legacy ? 'is_active' : 'status',
        'customer_role' => $legacy ? 'user' : 'customer',
        'has_phone' => in_array('no_telepon', $columns, true),
    ];
    return $schema;
}

function insert_user(string $name, string $email, string $passwordHash, string $role): string
{
    $schema = user_schema();
    $columns = [$schema['name'], 'email', $schema['password'], 'role', $schema['active']];
    $values = [$name, $email, $passwordHash, $role === 'admin' ? 'admin' : $schema['customer_role'], 1];
    if ($schema['has_phone']) {
        $columns[] = 'no_telepon';
        $values[] = null;
    }

    $quotedColumns = array_map(static fn(string $column): string => '`' . $column . '`', $columns);
    $statement = database()->prepare(
        'INSERT INTO users (' . implode(', ', $quotedColumns) . ') VALUES (' .
        implode(', ', array_fill(0, count($values), '?')) . ')'
    );
    $statement->execute($values);
    return (string) database()->lastInsertId();
}

function current_user(): ?array
{
    if (!isset($_SESSION['user']['id']) || !valid_id($_SESSION['user']['id'])) {
        return null;
    }

    $schema = user_schema();
    $statement = database()->prepare(
        'SELECT id, `' . $schema['name'] . '` AS nama, email, role FROM users WHERE id = ? AND `' . $schema['active'] . '` = 1'
    );
    $statement->execute([$_SESSION['user']['id']]);
    $user = $statement->fetch();
    if (!$user) {
        unset($_SESSION['user']);
        return null;
    }

    $_SESSION['user'] = [
        'id' => (string) $user['id'],
        'name' => $user['nama'],
        'email' => $user['email'],
        'role' => $user['role'] === 'admin' ? 'admin' : 'user',
    ];
    return $_SESSION['user'];
}

function require_role(string $role): array
{
    $user = current_user();
    if (!$user || $user['role'] !== $role) {
        respond(['error' => 'Sesi tidak valid atau akses tidak diizinkan.'], 401);
    }
    return $user;
}

function valid_id(mixed $value): bool
{
    return (is_string($value) || is_int($value))
        && ctype_digit((string) $value)
        && (int) $value > 0;
}
