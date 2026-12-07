<?php
declare(strict_types=1);

require __DIR__ . '/config.php';
session_set_cookie_params([
    'httponly' => true,
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'samesite' => 'Lax',
]);
session_start();

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$data = request_data();

try {
    $pdo = database();

    if ($action === 'session' && $method === 'GET') {
        respond(['user' => current_user()]);
    }

    if ($action === 'register' && $method === 'POST') {
        $name = trim((string) ($data['name'] ?? ''));
        $email = strtolower(trim((string) ($data['email'] ?? '')));
        $password = (string) ($data['password'] ?? '');
        if (mb_strlen($name) < 2 || mb_strlen($name) > 100
            || !filter_var($email, FILTER_VALIDATE_EMAIL)
            || mb_strlen($email) > 254
            || strlen($password) < 8) {
            respond(['error' => 'Periksa nama, email, dan kata sandi (minimal 8 karakter).'], 422);
        }

        $statement = $pdo->prepare(
            "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'user')"
        );
        $statement->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
        $user = [
            'id' => (string) $pdo->lastInsertId(),
            'name' => $name,
            'email' => $email,
            'role' => 'user',
        ];
        session_regenerate_id(true);
        $_SESSION['user'] = $user;
        respond(['user' => $user], 201);
    }

    if ($action === 'login' && $method === 'POST') {
        $email = strtolower(trim((string) ($data['email'] ?? '')));
        $password = (string) ($data['password'] ?? '');
        $statement = $pdo->prepare(
            'SELECT id, name, email, password_hash, role FROM users WHERE email = ? AND is_active = 1'
        );
        $statement->execute([$email]);
        $record = $statement->fetch();
        if (!$record || !password_verify($password, $record['password_hash'])) {
            respond(['error' => 'Email atau kata sandi tidak sesuai.'], 401);
        }

        $user = [
            'id' => (string) $record['id'],
            'name' => $record['name'],
            'email' => $record['email'],
            'role' => $record['role'],
        ];
        session_regenerate_id(true);
        $_SESSION['user'] = $user;
        respond(['user' => $user]);
    }

    if ($action === 'logout' && $method === 'POST') {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();
        respond(['success' => true]);
    }

    if ($action === 'fields' && $method === 'GET') {
        $user = current_user();
        $statement = $pdo->query(
            'SELECT id, name, sport, surface_type, facilities, hourly_rate, open_time, close_time, description, photo_data, is_active FROM fields'
            . (!$user || $user['role'] !== 'admin' ? ' WHERE is_active = 1' : '')
            . ' ORDER BY id'
        );
        respond(['fields' => array_map('field_from_row', $statement->fetchAll())]);
    }

    if ($action === 'fields' && $method === 'POST') {
        require_role('admin');
        $id = $data['id'] ?? null;
        $name = trim((string) ($data['name'] ?? ''));
        $sport = trim((string) ($data['sport'] ?? ''));
        $surface = trim((string) ($data['type'] ?? ''));
        $facilities = trim((string) ($data['facilities'] ?? ''));
        $price = filter_var($data['price'] ?? null, FILTER_VALIDATE_FLOAT);
        $open = (string) ($data['openTime'] ?? '');
        $close = (string) ($data['closeTime'] ?? '');
        $description = trim((string) ($data['description'] ?? ''));
        $photo = (string) ($data['photo'] ?? '');
        $activeValue = $data['active'] ?? null;
        $active = $activeValue === true ? 1 : 0;
        if (($id !== null && !valid_id($id))
            || $name === '' || mb_strlen($name) > 80
            || $sport === '' || mb_strlen($sport) > 50
            || $surface === '' || mb_strlen($surface) > 80
            || mb_strlen($facilities) > 200
            || $price === false || $price <= 0
            || !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $open)
            || !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $close)
            || $close <= $open
            || $description === '' || mb_strlen($description) > 300
            || !is_bool($activeValue)
            || ($photo !== '' && !preg_match('/^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+\/=]+$/', $photo))
            || strlen($photo) > 1500000) {
            respond(['error' => 'Data lapangan tidak valid. Periksa kembali isian dan foto (maksimal 1 MB).'], 422);
        }

        if ($id === null) {
            $statement = $pdo->prepare(
                'INSERT INTO fields (name, sport, surface_type, facilities, hourly_rate, open_time, close_time, description, photo_data, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $statement->execute([$name, $sport, $surface, $facilities, $price, $open, $close, $description, $photo ?: null, $active]);
            $id = $pdo->lastInsertId();
        } else {
            $statement = $pdo->prepare(
                'UPDATE fields SET name = ?, sport = ?, surface_type = ?, facilities = ?, hourly_rate = ?, open_time = ?, close_time = ?, description = ?, photo_data = ?, is_active = ? WHERE id = ?'
            );
            $statement->execute([$name, $sport, $surface, $facilities, $price, $open, $close, $description, $photo ?: null, $active, $id]);
            if ($statement->rowCount() === 0) {
                $exists = $pdo->prepare('SELECT id FROM fields WHERE id = ?');
                $exists->execute([$id]);
                if (!$exists->fetch()) {
                    respond(['error' => 'Lapangan tidak ditemukan.'], 404);
                }
            }
        }
        $statement = $pdo->prepare(
            'SELECT id, name, sport, surface_type, facilities, hourly_rate, open_time, close_time, description, photo_data, is_active FROM fields WHERE id = ?'
        );
        $statement->execute([$id]);
        respond(['field' => field_from_row($statement->fetch())]);
    }

    if ($action === 'fields' && $method === 'DELETE') {
        require_role('admin');
        $id = $data['id'] ?? null;
        if (!valid_id($id)) {
            respond(['error' => 'ID lapangan tidak valid.'], 422);
        }
        $statement = $pdo->prepare('DELETE FROM fields WHERE id = ?');
        $statement->execute([$id]);
        if ($statement->rowCount() === 0) {
            respond(['error' => 'Lapangan tidak ditemukan.'], 404);
        }
        respond(['success' => true]);
    }

    if ($action === 'payment-settings' && $method === 'GET') {
        $statement = $pdo->query(
            'SELECT qris_image, bank_name, account_number, account_holder FROM payment_settings WHERE id = 1'
        );
        $settings = $statement->fetch();
        if (!$settings) {
            respond(['error' => 'Pengaturan pembayaran belum tersedia. Impor ulang sewa_lapangan.sql.'], 500);
        }
        respond(['settings' => [
            'qrisImage' => $settings['qris_image'] ?? '',
            'bankName' => $settings['bank_name'],
            'accountNumber' => $settings['account_number'],
            'accountHolder' => $settings['account_holder'],
        ]]);
    }

    if ($action === 'payment-settings' && $method === 'POST') {
        require_role('admin');
        $qrisImage = $data['qrisImage'] ?? '';
        $removeQris = $data['removeQris'] ?? false;
        $bankName = trim((string) ($data['bankName'] ?? ''));
        $accountNumber = trim((string) ($data['accountNumber'] ?? ''));
        $accountHolder = trim((string) ($data['accountHolder'] ?? ''));

        if (!is_string($qrisImage) || !is_bool($removeQris)
            || mb_strlen($bankName) > 80
            || mb_strlen($accountNumber) > 50
            || mb_strlen($accountHolder) > 100) {
            respond(['error' => 'Data pembayaran tidak valid. Periksa kembali isian.'], 422);
        }
        $hasBankDetails = $bankName !== '' || $accountNumber !== '' || $accountHolder !== '';
        if ($hasBankDetails && ($bankName === '' || $accountNumber === '' || $accountHolder === '')) {
            respond(['error' => 'Isi nama bank, nomor rekening, dan nama pemilik secara lengkap.'], 422);
        }
        if ($qrisImage !== '') {
            if (!preg_match('/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/', $qrisImage, $matches)) {
                respond(['error' => 'File QRIS harus berupa gambar JPEG, PNG, atau WebP.'], 422);
            }
            $decodedImage = base64_decode($matches[1], true);
            if ($decodedImage === false || strlen($decodedImage) > 2 * 1024 * 1024) {
                respond(['error' => 'Ukuran gambar QRIS maksimal 2 MB.'], 422);
            }
        }

        $statement = $pdo->prepare(
            'SELECT qris_image FROM payment_settings WHERE id = 1'
        );
        $statement->execute();
        $savedSettings = $statement->fetch();
        if (!$savedSettings) {
            respond(['error' => 'Tabel pengaturan pembayaran belum tersedia. Impor ulang sewa_lapangan.sql.'], 500);
        }

        $savedQris = $removeQris ? null : ($qrisImage !== '' ? $qrisImage : $savedSettings['qris_image']);
        $statement = $pdo->prepare(
            'UPDATE payment_settings SET qris_image = ?, bank_name = ?, account_number = ?, account_holder = ? WHERE id = 1'
        );
        $statement->execute([
            $savedQris,
            $bankName,
            $accountNumber,
            $accountHolder,
        ]);
        respond(['success' => true]);
    }

    if ($action === 'slots' && $method === 'GET') {
        $fieldId = $_GET['fieldId'] ?? '';
        $date = $_GET['date'] ?? '';
        $dateObject = DateTime::createFromFormat('!Y-m-d', $date);
        if (!valid_id($fieldId) || !$dateObject || $dateObject->format('Y-m-d') !== $date) {
            respond(['error' => 'Lapangan atau tanggal tidak valid.'], 422);
        }
        $statement = $pdo->prepare('SELECT open_time, close_time FROM fields WHERE id = ? AND is_active = 1');
        $statement->execute([$fieldId]);
        $field = $statement->fetch();
        if (!$field) {
            respond(['error' => 'Lapangan tidak ditemukan atau sedang tidak tersedia.'], 404);
        }

        $statement = $pdo->prepare(
            "SELECT start_time, duration_hours FROM bookings WHERE field_id = ? AND booking_date = ? AND status <> 'cancelled'"
        );
        $statement->execute([$fieldId, $date]);
        $booked = [];
        foreach ($statement->fetchAll() as $booking) {
            $start = (int) substr($booking['start_time'], 0, 2) * 60 + (int) substr($booking['start_time'], 3, 2);
            for ($offset = 0; $offset < (int) $booking['duration_hours']; $offset++) {
                $booked[$start + $offset * 60] = true;
            }
        }

        $open = (int) substr($field['open_time'], 0, 2) * 60 + (int) substr($field['open_time'], 3, 2);
        $close = (int) substr($field['close_time'], 0, 2) * 60 + (int) substr($field['close_time'], 3, 2);
        $today = date('Y-m-d');
        $currentMinutes = (int) date('H') * 60 + (int) date('i');
        $slots = [];
        for ($minutes = $open; $minutes + 60 <= $close; $minutes += 60) {
            $time = sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60);
            $expired = $date < $today || ($date === $today && $minutes <= $currentMinutes);
            $occupied = isset($booked[$minutes]);
            $slots[] = [
                'time' => $time,
                'available' => !$expired && !$occupied,
                'reason' => $expired ? 'sudah lewat' : ($occupied ? 'sudah dipesan' : ''),
            ];
        }
        respond(['slots' => $slots]);
    }

    if ($action === 'bookings' && $method === 'GET') {
        require_role('admin');
        $statement = $pdo->query(
            'SELECT b.id, b.field_id, f.name AS field_name, u.name AS customer_name, u.email AS customer_email, b.booking_date, b.start_time, b.duration_hours, b.hourly_rate_snapshot, b.status, b.created_at FROM bookings b JOIN fields f ON f.id = b.field_id JOIN users u ON u.id = b.user_id ORDER BY b.created_at DESC'
        );
        respond(['bookings' => array_map('booking_from_row', $statement->fetchAll())]);
    }

    if ($action === 'bookings' && $method === 'POST') {
        $user = require_role('user');
        $fieldId = $data['fieldId'] ?? null;
        $date = (string) ($data['date'] ?? '');
        $time = (string) ($data['time'] ?? '');
        $duration = filter_var($data['duration'] ?? 1, FILTER_VALIDATE_INT);
        $dateObject = DateTime::createFromFormat('!Y-m-d', $date);
        if (!valid_id($fieldId)
            || !$dateObject || $dateObject->format('Y-m-d') !== $date
            || $date < date('Y-m-d')
            || !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $time)
            || $duration === false || $duration < 1 || $duration > 4) {
            respond(['error' => 'Tanggal, jam, atau durasi pemesanan tidak valid.'], 422);
        }

        $startMinutes = (int) substr($time, 0, 2) * 60 + (int) substr($time, 3, 2);
        $endTime = sprintf('%02d:%02d:00', intdiv($startMinutes + $duration * 60, 60), ($startMinutes + $duration * 60) % 60);
        $pdo->beginTransaction();
        $fieldStatement = $pdo->prepare('SELECT hourly_rate, open_time, close_time FROM fields WHERE id = ? AND is_active = 1 FOR UPDATE');
        $fieldStatement->execute([$fieldId]);
        $field = $fieldStatement->fetch();
        if (!$field) {
            $pdo->rollBack();
            respond(['error' => 'Lapangan tidak tersedia. Silakan muat ulang halaman.'], 404);
        }

        $open = substr($field['open_time'], 0, 5);
        $openMinutes = (int) substr($open, 0, 2) * 60 + (int) substr($open, 3, 2);
        if ($time < $open || $endTime > $field['close_time']
            || ($startMinutes - $openMinutes) % 60 !== 0) {
            $pdo->rollBack();
            respond(['error' => 'Jam atau durasi berada di luar jam operasional lapangan.'], 422);
        }
        if ($date === date('Y-m-d') && $startMinutes <= (int) date('H') * 60 + (int) date('i')) {
            $pdo->rollBack();
            respond(['error' => 'Jam tersebut sudah lewat. Pilih jam lain.'], 409);
        }

        $conflict = $pdo->prepare(
            "SELECT id FROM bookings WHERE field_id = ? AND booking_date = ? AND status <> 'cancelled' AND start_time < ? AND ADDTIME(start_time, SEC_TO_TIME(duration_hours * 3600)) > ? LIMIT 1"
        );
        $conflict->execute([$fieldId, $date, $endTime, $time]);
        if ($conflict->fetch()) {
            $pdo->rollBack();
            respond(['error' => 'Slot tersebut sudah dipesan. Pilih jam lain.'], 409);
        }

        $insert = $pdo->prepare(
            "INSERT INTO bookings (user_id, field_id, booking_date, start_time, duration_hours, hourly_rate_snapshot, status) VALUES (?, ?, ?, ?, ?, ?, 'pending')"
        );
        $insert->execute([$user['id'], $fieldId, $date, $time, $duration, $field['hourly_rate']]);
        $bookingId = $pdo->lastInsertId();
        $pdo->commit();
        respond(['booking' => [
            'id' => (string) $bookingId,
            'fieldId' => (string) $fieldId,
            'fieldName' => '',
            'customerName' => $user['name'],
            'customerEmail' => $user['email'],
            'date' => $date,
            'time' => $time,
            'duration' => $duration,
            'price' => (float) $field['hourly_rate'] * $duration,
            'status' => 'pending',
            'createdAt' => date('Y-m-d H:i:s'),
        ]], 201);
    }

    if ($action === 'bookings' && $method === 'PUT') {
        require_role('admin');
        $id = $data['id'] ?? null;
        $status = $data['status'] ?? '';
        if (!valid_id($id) || !in_array($status, ['pending', 'confirmed', 'cancelled'], true)) {
            respond(['error' => 'ID atau status pemesanan tidak valid.'], 422);
        }

        $pdo->beginTransaction();
        $statement = $pdo->prepare('SELECT field_id, booking_date, start_time, duration_hours FROM bookings WHERE id = ? FOR UPDATE');
        $statement->execute([$id]);
        $booking = $statement->fetch();
        if (!$booking) {
            $pdo->rollBack();
            respond(['error' => 'Pemesanan tidak ditemukan.'], 404);
        }
        $lock = $pdo->prepare('SELECT id FROM fields WHERE id = ? FOR UPDATE');
        $lock->execute([$booking['field_id']]);
        if ($status !== 'cancelled') {
            $conflict = $pdo->prepare(
                "SELECT id FROM bookings WHERE field_id = ? AND booking_date = ? AND id <> ? AND status <> 'cancelled' AND start_time < ADDTIME(?, SEC_TO_TIME(? * 3600)) AND ADDTIME(start_time, SEC_TO_TIME(duration_hours * 3600)) > ? LIMIT 1"
            );
            $conflict->execute([
                $booking['field_id'],
                $booking['booking_date'],
                $id,
                $booking['start_time'],
                $booking['duration_hours'],
                $booking['start_time'],
            ]);
            if ($conflict->fetch()) {
                $pdo->rollBack();
                respond(['error' => 'Slot tersebut sudah digunakan pemesanan lain.'], 409);
            }
        }
        $update = $pdo->prepare('UPDATE bookings SET status = ? WHERE id = ?');
        $update->execute([$status, $id]);
        $pdo->commit();
        respond(['success' => true]);
    }

    if ($action === 'customers' && $method === 'GET') {
        require_role('admin');
        $statement = $pdo->query(
            "SELECT id, name, email, created_at FROM users WHERE role = 'user' ORDER BY created_at DESC"
        );
        respond(['customers' => array_map(static function (array $row): array {
            return [
                'id' => (string) $row['id'],
                'name' => $row['name'],
                'email' => $row['email'],
                'createdAt' => $row['created_at'],
            ];
        }, $statement->fetchAll())]);
    }

    respond(['error' => 'Aksi tidak ditemukan.'], 404);
} catch (PDOException $error) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($error->getMessage());
    if ($error->getCode() === '42S02') {
        respond(['error' => 'Tabel database belum lengkap. Impor ulang sewa_lapangan.sql untuk menambahkan tabel pengaturan pembayaran.'], 500);
    }
    if ($error->getCode() === '23000') {
        respond(['error' => 'Data tersebut sudah digunakan atau masih memiliki riwayat pemesanan.'], 409);
    }
    respond(['error' => 'Database tidak dapat memproses permintaan. Pastikan MySQL aktif dan konfigurasi database benar.'], 500);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($error->getMessage());
    respond(['error' => 'Permintaan tidak dapat diproses.'], 500);
}
