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

function app_status(string $status): string
{
    return match ($status) {
        'Disetujui', 'Berhasil' => 'confirmed',
        'Dibatalkan' => 'cancelled',
        'Ditolak' => 'rejected',
        default => 'pending',
    };
}

function hari_indo(string $date): string
{
    $days = ['Sunday' => 'Minggu', 'Monday' => 'Senin', 'Tuesday' => 'Selasa',
        'Wednesday' => 'Rabu', 'Thursday' => 'Kamis', 'Friday' => 'Jumat', 'Saturday' => 'Sabtu'];
    return $days[date('l', strtotime($date))] ?? 'Senin';
}

try {
    $pdo = database();

    if ($action === 'session' && $method === 'GET') {
        respond(['user' => current_user()]);
    }

    if ($action === 'register' && $method === 'POST') {
        $nama = trim((string) ($data['name'] ?? ''));
        $email = strtolower(trim((string) ($data['email'] ?? '')));
        $password = (string) ($data['password'] ?? '');
        if (mb_strlen($nama) < 2 || mb_strlen($nama) > 100
            || !filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 100
            || strlen($password) < 8) {
            respond(['error' => 'Periksa nama, email, dan kata sandi (minimal 8 karakter).'], 422);
        }
        $id = insert_user($nama, $email, password_hash($password, PASSWORD_DEFAULT), 'user');
        $user = ['id' => $id, 'name' => $nama, 'email' => $email, 'role' => 'user'];
        session_regenerate_id(true);
        $_SESSION['user'] = $user;
        respond(['user' => $user], 201);
    }

    if ($action === 'login' && $method === 'POST') {
        $email = strtolower(trim((string) ($data['email'] ?? '')));
        $password = (string) ($data['password'] ?? '');
        $schema = user_schema();
        $statement = $pdo->prepare(
            'SELECT id, `' . $schema['name'] . '` AS nama, email, `' . $schema['password'] . '` AS password, role FROM users WHERE email = ? AND `' . $schema['active'] . '` = 1'
        );
        $statement->execute([$email]);
        $record = $statement->fetch();
        if (!$record || !password_verify($password, $record['password'])) {
            respond(['error' => 'Email atau kata sandi tidak sesuai.'], 401);
        }
        $role = $record['role'] === 'admin' ? 'admin' : 'user';
        $user = ['id' => (string) $record['id'], 'name' => $record['nama'], 'email' => $record['email'], 'role' => $role];
        session_regenerate_id(true);
        $_SESSION['user'] = $user;
        respond(['user' => $user]);
    }

    if ($action === 'logout' && $method === 'POST') {
        $_SESSION = [];
        session_destroy();
        respond(['success' => true]);
    }

    if ($action === 'profile' && $method === 'GET') {
        $user = require_role('user');
        respond(['profile' => [
            'name' => $user['name'],
            'email' => $user['email'],
        ]]);
    }

    if ($action === 'profile' && $method === 'PUT') {
        $user = require_role('user');
        $nameValue = $data['name'] ?? null;
        $emailValue = $data['email'] ?? null;
        $currentPassword = $data['currentPassword'] ?? '';
        $newPassword = $data['newPassword'] ?? '';
        if (!is_string($nameValue) || !is_string($emailValue)
            || !is_string($currentPassword) || !is_string($newPassword)) {
            respond(['error' => 'Data profil tidak valid.'], 422);
        }
        $name = trim($nameValue);
        $email = strtolower(trim($emailValue));
        if (mb_strlen($name) < 2 || mb_strlen($name) > 60) {
            respond(['error' => 'Nama pengguna harus terdiri dari 2 sampai 60 karakter.'], 422);
        }
        if (mb_strlen($email) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            respond(['error' => 'Masukkan alamat email yang valid.'], 422);
        }
        if ($newPassword !== '' && strlen($newPassword) < 8) {
            respond(['error' => 'Kata sandi baru harus terdiri dari minimal 8 karakter.'], 422);
        }
        if ($newPassword !== '' && $currentPassword === '') {
            respond(['error' => 'Masukkan kata sandi saat ini untuk mengubah kata sandi.'], 422);
        }
        if ($newPassword === '' && $currentPassword !== '') {
            respond(['error' => 'Isi kata sandi baru untuk mengubah kata sandi.'], 422);
        }

        $schema = user_schema();
        $account = $pdo->prepare(
            'SELECT `' . $schema['password'] . '` AS password FROM users WHERE id = ? AND `' . $schema['active'] . '` = 1'
        );
        $account->execute([$user['id']]);
        $passwordHash = $account->fetchColumn();
        if ($passwordHash === false) {
            respond(['error' => 'Akun tidak ditemukan. Silakan masuk kembali.'], 401);
        }
        if ($newPassword !== '' && !password_verify($currentPassword, (string) $passwordHash)) {
            respond(['error' => 'Kata sandi saat ini tidak sesuai.'], 422);
        }

        $duplicateEmail = $pdo->prepare('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1');
        $duplicateEmail->execute([$email, $user['id']]);
        if ($duplicateEmail->fetchColumn() !== false) {
            respond(['error' => 'Email tersebut sudah digunakan.'], 409);
        }

        $updates = [
            '`' . $schema['name'] . '` = ?',
            'email = ?',
        ];
        $values = [$name, $email];
        if ($newPassword !== '') {
            $updates[] = '`' . $schema['password'] . '` = ?';
            $values[] = password_hash($newPassword, PASSWORD_DEFAULT);
        }
        $values[] = $user['id'];
        $statement = $pdo->prepare('UPDATE users SET ' . implode(', ', $updates) . ' WHERE id = ?');
        $statement->execute($values);

        $_SESSION['user']['name'] = $name;
        $_SESSION['user']['email'] = $email;
        respond(['profile' => ['name' => $name, 'email' => $email]]);
    }

    if ($action === 'payment-settings' && $method === 'GET') {
        if (!current_user()) respond(['error' => 'Sesi tidak valid atau akses tidak diizinkan.'], 401);
        $statement = $pdo->query(
            'SELECT qris_image, bank_name, account_number, account_holder
             FROM payment_settings WHERE id = 1'
        );
        $row = $statement->fetch() ?: [];
        respond(['settings' => [
            'qrisImage' => $row['qris_image'] ?? '',
            'bankName' => $row['bank_name'] ?? '',
            'accountNumber' => $row['account_number'] ?? '',
            'accountName' => $row['account_holder'] ?? '',
        ]]);
    }

    if ($action === 'payment-settings' && $method === 'POST') {
        require_role('admin');
        $qrisImage = $data['qrisImage'] ?? '';
        $removeQris = $data['removeQris'] ?? false;
        $bankName = trim((string) ($data['bankName'] ?? ''));
        $accountNumber = trim((string) ($data['accountNumber'] ?? ''));
        $accountHolder = trim((string) ($data['accountName'] ?? ''));
        if (!is_string($qrisImage) || !is_bool($removeQris)
            || mb_strlen($bankName) > 80 || mb_strlen($accountNumber) > 50
            || mb_strlen($accountHolder) > 100) {
            respond(['error' => 'Data pengaturan pembayaran tidak valid.'], 422);
        }
        $hasBankDetails = $bankName !== '' || $accountNumber !== '' || $accountHolder !== '';
        if ($hasBankDetails && ($bankName === '' || $accountNumber === '' || $accountHolder === '')) {
            respond(['error' => 'Isi bank, nomor rekening, dan nama pemilik secara lengkap.'], 422);
        }

        if ($qrisImage !== '') {
            if (!preg_match('/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/', $qrisImage, $matches)) {
                respond(['error' => 'Format QRIS harus PNG, JPG, atau WebP.'], 422);
            }
            $imageData = base64_decode($matches[1], true);
            if ($imageData === false || strlen($imageData) > 1024 * 1024) {
                respond(['error' => 'Ukuran QRIS maksimal 1 MB.'], 422);
            }
        } elseif (!$removeQris) {
            $existing = $pdo->query('SELECT qris_image FROM payment_settings WHERE id = 1')->fetchColumn();
            $qrisImage = $existing === false ? '' : (string) $existing;
        }

        $statement = $pdo->prepare(
            'INSERT INTO payment_settings (id, qris_image, bank_name, account_number, account_holder)
             VALUES (1, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE qris_image=VALUES(qris_image), bank_name=VALUES(bank_name),
                 account_number=VALUES(account_number), account_holder=VALUES(account_holder)'
        );
        $statement->execute([$removeQris ? null : $qrisImage, $bankName, $accountNumber, $accountHolder]);
        respond(['settings' => [
            'qrisImage' => $removeQris ? '' : $qrisImage,
            'bankName' => $bankName,
            'accountNumber' => $accountNumber,
            'accountName' => $accountHolder,
        ]]);
    }

    if ($action === 'fields' && $method === 'GET') {
        $statement = $pdo->query(
            "SELECT id, nama_lapangan, jenis_olahraga, deskripsi, harga_per_jam, lokasi, fasilitas, foto
             FROM lapangan WHERE status <> 'Dihapus'"
            . ' ORDER BY id'
        );
        $fields = [];
        foreach ($statement->fetchAll() as $row) {
            $fields[] = [
                'id' => (string) $row['id'],
                'name' => $row['nama_lapangan'],
                'sport' => $row['jenis_olahraga'],
                'type' => 'Lapangan olahraga',
                'location' => $row['lokasi'] ?? '',
                'facilities' => $row['fasilitas'] ?? '',
                'price' => (float) $row['harga_per_jam'],
                'openTime' => '08:00',
                'closeTime' => '22:00',
                'description' => $row['deskripsi'] ?? '',
                'photo' => $row['foto'] ? '../' . ltrim($row['foto'], '/') : '',
            ];
        }
        respond(['fields' => $fields]);
    }

    if ($action === 'fields' && $method === 'POST') {
        require_role('admin');
        $id = $data['id'] ?? null;
        $name = trim((string) ($data['name'] ?? ''));
        $sport = trim((string) ($data['sport'] ?? ''));
        $location = trim((string) ($data['location'] ?? ''));
        $facilities = trim((string) ($data['facilities'] ?? ''));
        $price = filter_var($data['price'] ?? null, FILTER_VALIDATE_FLOAT);
        $description = trim((string) ($data['description'] ?? ''));
        $photo = (string) ($data['photo'] ?? '');
        if (!($id === null || valid_id($id)) || $name === '' || mb_strlen($name) > 100
            || $sport === '' || mb_strlen($sport) > 50 || mb_strlen($location) > 150
            || mb_strlen($facilities) > 65535
            || $price === false || $price <= 0 || mb_strlen($description) > 65535
            || mb_strlen($photo) > 1500000) {
            respond(['error' => 'Data lapangan tidak valid.'], 422);
        }
        if (str_starts_with($photo, 'data:image/')) {
            if (!preg_match('/^data:image\/(?:jpeg|png|gif|webp);base64,([A-Za-z0-9+\/=]+)$/', $photo, $matches)) {
                respond(['error' => 'Format foto lapangan tidak didukung.'], 422);
            }
            $binary = base64_decode($matches[1], true);
            if ($binary === false || strlen($binary) > 1024 * 1024) {
                respond(['error' => 'Ukuran foto lapangan maksimal 1 MB.'], 422);
            }
            $uploadDirectory = dirname(__DIR__) . '/assets/uploads';
            if (!is_dir($uploadDirectory) && !mkdir($uploadDirectory, 0775, true)) {
                respond(['error' => 'Folder penyimpanan foto tidak dapat dibuat.'], 500);
            }
            $extension = match (true) {
                str_starts_with($photo, 'data:image/png') => 'png',
                str_starts_with($photo, 'data:image/gif') => 'gif',
                str_starts_with($photo, 'data:image/webp') => 'webp',
                default => 'jpg',
            };
            $filename = 'lapangan-' . bin2hex(random_bytes(8)) . '.' . $extension;
            if (!file_put_contents($uploadDirectory . '/' . $filename, $binary)) {
                respond(['error' => 'Foto lapangan tidak dapat disimpan.'], 500);
            }
            $photo = 'assets/uploads/' . $filename;
        }
        if ($id === null) {
            $statement = $pdo->prepare(
                'INSERT INTO lapangan (nama_lapangan, jenis_olahraga, deskripsi, harga_per_jam, lokasi, fasilitas, foto, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $statement->execute([$name, $sport, $description, $price, $location ?: null, $facilities, $photo ?: null, 'Aktif']);
        } else {
            $statement = $pdo->prepare(
                'UPDATE lapangan SET nama_lapangan=?, jenis_olahraga=?, deskripsi=?, harga_per_jam=?, lokasi=?, fasilitas=?, foto=?, status=? WHERE id=?'
            );
            $statement->execute([$name, $sport, $description, $price, $location ?: null, $facilities, $photo ?: null, 'Aktif', $id]);
        }
        respond(['success' => true]);
    }

    if ($action === 'fields' && $method === 'DELETE') {
        require_role('admin');
        $id = $data['id'] ?? null;
        if (!valid_id($id)) respond(['error' => 'ID lapangan tidak valid.'], 422);
        $pdo->beginTransaction();
        $exists = $pdo->prepare('SELECT id FROM lapangan WHERE id=? FOR UPDATE');
        $exists->execute([$id]);
        if (!$exists->fetchColumn()) {
            $pdo->rollBack();
            respond(['error' => 'Lapangan tidak ditemukan.'], 404);
        }
        $bookings = $pdo->prepare('SELECT id FROM pemesanan WHERE lapangan_id=? LIMIT 1');
        $bookings->execute([$id]);
        $hasBookings = $bookings->fetchColumn() !== false;
        $maintenance = $pdo->prepare('SELECT id FROM pemeliharaan WHERE lapangan_id=? LIMIT 1');
        $maintenance->execute([$id]);
        $hasHistory = $hasBookings || $maintenance->fetchColumn() !== false;
        if ($hasHistory) {
            $archive = $pdo->prepare("UPDATE lapangan SET status='Dihapus' WHERE id=?");
            $archive->execute([$id]);
            $pdo->commit();
            respond(['success' => true, 'archived' => true]);
        }
        $deleteAvailability = $pdo->prepare('DELETE FROM ketersediaan WHERE lapangan_id=?');
        $deleteAvailability->execute([$id]);
        $deleteSchedules = $pdo->prepare('DELETE FROM jadwal_lapangan WHERE lapangan_id=?');
        $deleteSchedules->execute([$id]);
        $statement = $pdo->prepare('DELETE FROM lapangan WHERE id=?');
        $statement->execute([$id]);
        $pdo->commit();
        respond(['success' => true]);
    }

    if ($action === 'slots' && $method === 'GET') {
        $fieldId = $_GET['fieldId'] ?? '';
        $date = $_GET['date'] ?? '';
        $dateObject = DateTime::createFromFormat('!Y-m-d', $date);
        if (!valid_id($fieldId) || !$dateObject || $dateObject->format('Y-m-d') !== $date) {
            respond(['error' => 'Lapangan atau tanggal tidak valid.'], 422);
        }
        $field = $pdo->prepare("SELECT id, harga_per_jam FROM lapangan WHERE id=? AND status <> 'Dihapus'");
        $field->execute([$fieldId]);
        $lapangan = $field->fetch();
        if (!$lapangan) respond(['error' => 'Lapangan tidak ditemukan atau sedang tidak tersedia.'], 404);

        $hari = hari_indo($date);
        $operasional = $pdo->prepare('SELECT id, jam_buka, jam_tutup FROM jam_operasional WHERE hari=? AND status=1');
        $operasional->execute([$hari]);
        $jam = $operasional->fetch();
        if (!$jam) {
            $jam = ['id' => null, 'jam_buka' => '08:00:00', 'jam_tutup' => '22:00:00'];
        }

        $open = (int) substr($jam['jam_buka'], 0, 2) * 60;
        $close = (int) substr($jam['jam_tutup'], 0, 2) * 60;
        $today = date('Y-m-d');
        $current = (int) date('H') * 60 + (int) date('i');

        $booked = $pdo->prepare(
            "SELECT jam_mulai, jam_selesai FROM pemesanan WHERE lapangan_id=? AND tanggal_pemesanan=?
             AND status_pemesanan NOT IN ('Dibatalkan', 'Ditolak')"
        );
        $booked->execute([$fieldId, $date]);
        $occupied = [];
        foreach ($booked->fetchAll() as $row) {
            $start = (int) substr($row['jam_mulai'], 0, 2) * 60 + (int) substr($row['jam_mulai'], 3, 2);
            $end = (int) substr($row['jam_selesai'], 0, 2) * 60 + (int) substr($row['jam_selesai'], 3, 2);
            for ($m = $start; $m < $end; $m += 60) $occupied[$m] = true;
        }
        $slots = [];
        for ($m = $open; $m + 60 <= $close; $m += 60) {
            $time = sprintf('%02d:%02d', intdiv($m, 60), $m % 60);
            $expired = $date < $today || ($date === $today && $m <= $current);
            $busy = isset($occupied[$m]);
            $slots[] = ['time' => $time, 'available' => !$expired && !$busy,
                'reason' => $expired ? 'sudah lewat' : ($busy ? 'sudah dipesan' : '')];
        }
        respond(['slots' => $slots]);
    }

    if ($action === 'bookings' && $method === 'GET') {
        $user = current_user();
        if (!$user) respond(['error' => 'Sesi tidak valid atau akses tidak diizinkan.'], 401);
        $userSchema = user_schema();
        $customerFilter = $user['role'] === 'admin' ? '' : ' WHERE p.user_id = ?';
        $statement = $pdo->prepare(
            'SELECT p.id, p.kode_pemesanan AS reservation_code, p.lapangan_id, l.nama_lapangan AS field_name,
                    u.`' . $userSchema['name'] . '` AS customer_name, u.email AS customer_email,
                    p.tanggal_pemesanan AS booking_date, p.jam_mulai AS start_time,
                    p.jam_selesai AS end_time,
                    p.durasi AS duration_hours, p.total_harga AS total_harga,
                    p.status_pemesanan, p.created_at,
                    (SELECT metode_pembayaran FROM pembayaran
                     WHERE pemesanan_id = p.id ORDER BY id DESC LIMIT 1) AS payment_method
             FROM pemesanan p
             JOIN lapangan l ON l.id=p.lapangan_id
             JOIN users u ON u.id=p.user_id
             ' . $customerFilter . '
             ORDER BY p.created_at DESC'
        );
        $statement->execute($user['role'] === 'admin' ? [] : [$user['id']]);
        $bookings = [];
        foreach ($statement->fetchAll() as $row) {
            $bookings[] = [
                'id' => (string) $row['id'],
                'code' => $row['reservation_code'],
                'fieldId' => (string) $row['lapangan_id'],
                'fieldName' => $row['field_name'],
                'customerName' => $row['customer_name'],
                'customerEmail' => $row['customer_email'],
                'date' => $row['booking_date'],
                'time' => substr($row['start_time'], 0, 5),
                'endTime' => substr($row['end_time'], 0, 5),
                'duration' => (int) $row['duration_hours'],
                'price' => (float) $row['total_harga'],
                'status' => app_status($row['status_pemesanan']),
                'paymentMethod' => $row['payment_method'],
                'createdAt' => $row['created_at'],
            ];
        }
        respond(['bookings' => $bookings]);
    }

    if ($action === 'bookings' && $method === 'POST') {
        $user = require_role('user');
        $fieldId = $data['fieldId'] ?? null;
        $date = (string) ($data['date'] ?? '');
        $time = (string) ($data['time'] ?? '');
        $duration = filter_var($data['duration'] ?? 1, FILTER_VALIDATE_INT);
        $dateObject = DateTime::createFromFormat('!Y-m-d', $date);
        if (!valid_id($fieldId) || !$dateObject || $dateObject->format('Y-m-d') !== $date
            || $date < date('Y-m-d') || !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $time)
            || $duration === false || $duration < 1 || $duration > 14) {
            respond(['error' => 'Tanggal, jam, atau durasi pemesanan tidak valid.'], 422);
        }
        $pdo->beginTransaction();
        $field = $pdo->prepare("SELECT nama_lapangan, harga_per_jam FROM lapangan WHERE id=? AND status <> 'Dihapus' FOR UPDATE");
        $field->execute([$fieldId]);
        $lapangan = $field->fetch();
        if (!$lapangan) {
            $pdo->rollBack();
            respond(['error' => 'Lapangan tidak tersedia.'], 404);
        }
        $start = (int) substr($time, 0, 2) * 60 + (int) substr($time, 3, 2);
        $endMinutes = $start + (int) $duration * 60;
        $endTime = sprintf('%02d:%02d:00', intdiv($endMinutes, 60), $endMinutes % 60);
        $hari = hari_indo($date);
        $operasional = $pdo->prepare('SELECT id, jam_buka, jam_tutup FROM jam_operasional WHERE hari=? AND status=1');
        $operasional->execute([$hari]);
        $jam = $operasional->fetch();
        $jamBuka = $jam ? $jam['jam_buka'] : '08:00:00';
        $jamTutup = $jam ? $jam['jam_tutup'] : '22:00:00';
        if ($time < substr($jamBuka, 0, 5) || $endTime > $jamTutup) {
            $pdo->rollBack();
            respond(['error' => 'Jam pemesanan berada di luar jam operasional.'], 422);
        }
        $conflict = $pdo->prepare(
            "SELECT id FROM pemesanan WHERE lapangan_id=? AND tanggal_pemesanan=?
             AND status_pemesanan NOT IN ('Dibatalkan', 'Ditolak')
             AND jam_mulai < ? AND jam_selesai > ? LIMIT 1"
        );
        $conflict->execute([$fieldId, $date, $endTime, $time]);
        if ($conflict->fetch()) {
            $pdo->rollBack();
            respond(['error' => 'Slot tersebut sudah dipesan.'], 409);
        }
        if (!$jam) {
            $insertJam = $pdo->prepare('INSERT INTO jam_operasional (hari, jam_buka, jam_tutup, status) VALUES (?, ?, ?, 1)');
            $insertJam->execute([$hari, $jamBuka, $jamTutup]);
            $operasionalId = (int) $pdo->lastInsertId();
        } else {
            $operasionalId = (int) $jam['id'];
        }
        $jadwal = $pdo->prepare(
            'SELECT id FROM jadwal_lapangan WHERE lapangan_id=? AND jam_operasional_id=? AND tanggal=?'
        );
        $jadwal->execute([$fieldId, $operasionalId, $date]);
        $jadwalRow = $jadwal->fetch();
        if ($jadwalRow) {
            $jadwalId = (int) $jadwalRow['id'];
        } else {
            $insertJadwal = $pdo->prepare(
                'INSERT INTO jadwal_lapangan (lapangan_id, jam_operasional_id, tanggal, jam_mulai, jam_selesai, keterangan) VALUES (?, ?, ?, ?, ?, ?)'
            );
            $insertJadwal->execute([$fieldId, $operasionalId, $date, $jamBuka, $jamTutup, 'Jadwal pemesanan']);
            $jadwalId = (int) $pdo->lastInsertId();
        }
        $ketersediaan = $pdo->prepare(
            'SELECT id FROM ketersediaan WHERE jadwal_lapangan_id=? AND lapangan_id=? AND tanggal=?'
        );
        $ketersediaan->execute([$jadwalId, $fieldId, $date]);
        $ketersediaanRow = $ketersediaan->fetch();
        if ($ketersediaanRow) {
            $ketersediaanId = (int) $ketersediaanRow['id'];
        } else {
            $insertKetersediaan = $pdo->prepare(
                "INSERT INTO ketersediaan (jadwal_lapangan_id, lapangan_id, tanggal, status_ketersediaan) VALUES (?, ?, ?, 'Tersedia')"
            );
            $insertKetersediaan->execute([$jadwalId, $fieldId, $date]);
            $ketersediaanId = (int) $pdo->lastInsertId();
        }
        $kode = 'PES-' . date('Ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 8));
        $total = (float) $lapangan['harga_per_jam'] * (int) $duration;
        $insert = $pdo->prepare(
            'INSERT INTO pemesanan (kode_pemesanan, user_id, lapangan_id, ketersediaan_id, tanggal_pemesanan, jam_mulai, jam_selesai, durasi, total_harga, status_pemesanan)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $insert->execute([$kode, $user['id'], $fieldId, $ketersediaanId, $date, $time, $endTime, $duration, $total, 'Menunggu konfirmasi']);
        $bookingId = $pdo->lastInsertId();
        $pdo->commit();
        respond(['booking' => [
            'id' => (string) $bookingId, 'code' => $kode, 'fieldId' => (string) $fieldId, 'fieldName' => $lapangan['nama_lapangan'],
            'customerName' => $user['name'], 'customerEmail' => $user['email'],
            'date' => $date, 'time' => $time, 'endTime' => substr($endTime, 0, 5),
            'duration' => (int) $duration,
            'price' => $total, 'status' => 'pending', 'createdAt' => date('Y-m-d H:i:s'),
        ]], 201);
    }

    if ($action === 'payment-method' && $method === 'POST') {
        $user = require_role('user');
        $bookingId = $data['bookingId'] ?? null;
        $paymentMethod = $data['paymentMethod'] ?? '';
        if (!valid_id($bookingId) || !in_array($paymentMethod, ['qris', 'transfer', 'simulasi'], true)
            || ($data['paid'] ?? false) !== true) {
            respond(['error' => 'Pilih metode pembayaran dan konfirmasikan bahwa pembayaran simulasi telah dilakukan.'], 422);
        }

        $pdo->beginTransaction();
        $booking = $pdo->prepare('SELECT id, total_harga, status_pemesanan FROM pemesanan WHERE id=? AND user_id=? FOR UPDATE');
        $booking->execute([$bookingId, $user['id']]);
        $record = $booking->fetch();
        if (!$record) {
            $pdo->rollBack();
            respond(['error' => 'Pemesanan tidak ditemukan untuk akun ini.'], 404);
        }
        if (in_array($record['status_pemesanan'], ['Dibatalkan', 'Ditolak'], true)) {
            $pdo->rollBack();
            respond(['error' => 'Pemesanan ini sudah tidak dapat dibayar.'], 409);
        }

        $payment = $pdo->prepare('SELECT id FROM pembayaran WHERE pemesanan_id=? ORDER BY id DESC LIMIT 1');
        $payment->execute([$bookingId]);
        $paymentId = $payment->fetchColumn();
        if ($paymentId !== false) {
            $savePayment = $pdo->prepare(
                "UPDATE pembayaran SET metode_pembayaran=?, status_pembayaran='Berhasil',
                 tanggal_pembayaran=CURRENT_TIMESTAMP WHERE id=?"
            );
            $savePayment->execute([$paymentMethod, $paymentId]);
        } else {
            $savePayment = $pdo->prepare(
                "INSERT INTO pembayaran (pemesanan_id, metode_pembayaran, jumlah_pembayaran, tanggal_pembayaran, status_pembayaran)
                 VALUES (?, ?, ?, CURRENT_TIMESTAMP, 'Berhasil')"
            );
            $savePayment->execute([$bookingId, $paymentMethod, $record['total_harga']]);
        }
        $updateBooking = $pdo->prepare("UPDATE pemesanan SET status_pemesanan='Disetujui' WHERE id=?");
        $updateBooking->execute([$bookingId]);
        $pdo->commit();
        respond(['success' => true]);
    }

    if ($action === 'customers' && $method === 'GET') {
        require_role('admin');
        $schema = user_schema();
        $statement = $pdo->prepare(
            'SELECT id, `' . $schema['name'] . '` AS nama, email, created_at FROM users WHERE role=? ORDER BY created_at DESC'
        );
        $statement->execute([$schema['customer_role']]);
        $customers = array_map(static fn(array $row): array => [
            'id' => (string) $row['id'], 'name' => $row['nama'],
            'email' => $row['email'], 'createdAt' => $row['created_at'],
        ], $statement->fetchAll());
        respond(['customers' => $customers]);
    }

    respond(['error' => 'Aksi tidak ditemukan.'], 404);
} catch (PDOException $error) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) $pdo->rollBack();
    error_log($error->getMessage());
    if ($error->getCode() === '42S02') {
        respond(['error' => 'Struktur tabel belum sesuai. Impor ulang sewa_lapangan.sql.'], 500);
    }
    if ($error->getCode() === '42S22') {
        respond(['error' => 'Kolom database belum sesuai. Cadangkan data, lalu perbarui skema database.'], 500);
    }
    if ($error->getCode() === '23000') respond(['error' => 'Data sudah digunakan atau masih memiliki riwayat terkait.'], 409);
    respond(['error' => 'Database tidak dapat memproses permintaan.'], 500);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) $pdo->rollBack();
    error_log($error->getMessage());
    respond(['error' => 'Permintaan tidak dapat diproses.'], 500);
}
