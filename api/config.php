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

function current_user(): ?array
{
    if (!isset($_SESSION['user']['id']) || !valid_id($_SESSION['user']['id'])) {
        return null;
    }

    $statement = database()->prepare(
        'SELECT id, name, email, role FROM users WHERE id = ? AND is_active = 1'
    );
    $statement->execute([$_SESSION['user']['id']]);
    $user = $statement->fetch();
    if (!$user) {
        unset($_SESSION['user']);
        return null;
    }

    $_SESSION['user'] = [
        'id' => (string) $user['id'],
        'name' => $user['name'],
        'email' => $user['email'],
        'role' => $user['role'],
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

function field_from_row(array $row): array
{
    return [
        'id' => (string) $row['id'],
        'name' => $row['name'],
        'sport' => $row['sport'],
        'type' => $row['surface_type'],
        'facilities' => $row['facilities'],
        'price' => (float) $row['hourly_rate'],
        'openTime' => substr($row['open_time'], 0, 5),
        'closeTime' => substr($row['close_time'], 0, 5),
        'description' => $row['description'],
        'photo' => $row['photo_data'] ?? '',
        'active' => (bool) $row['is_active'],
    ];
}

function booking_from_row(array $row): array
{
    return [
        'id' => (string) $row['id'],
        'fieldId' => (string) $row['field_id'],
        'fieldName' => $row['field_name'],
        'customerName' => $row['customer_name'],
        'customerEmail' => $row['customer_email'],
        'date' => $row['booking_date'],
        'time' => substr($row['start_time'], 0, 5),
        'duration' => (int) $row['duration_hours'],
        'price' => (float) $row['hourly_rate_snapshot'] * (int) $row['duration_hours'],
        'status' => $row['status'],
        'createdAt' => $row['created_at'],
    ];
}

function valid_id(mixed $value): bool
{
    return (is_string($value) || is_int($value))
        && ctype_digit((string) $value)
        && (int) $value > 0;
}
