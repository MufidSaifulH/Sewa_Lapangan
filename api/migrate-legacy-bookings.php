<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/config.php';

$pdo = database();
$hasLegacyBookings = $pdo->query("SHOW TABLES LIKE 'bookings'")->fetchColumn();
if ($hasLegacyBookings === false) {
    fwrite(STDOUT, "Tidak ada tabel bookings lama; tidak ada pemesanan yang perlu dipindahkan.\n");
    exit(0);
}

$dayNames = [
    'Sunday' => 'Minggu',
    'Monday' => 'Senin',
    'Tuesday' => 'Selasa',
    'Wednesday' => 'Rabu',
    'Thursday' => 'Kamis',
    'Friday' => 'Jumat',
    'Saturday' => 'Sabtu',
];
$statusNames = [
    'pending' => 'Menunggu konfirmasi',
    'confirmed' => 'Disetujui',
    'cancelled' => 'Dibatalkan',
];
$legacyBookings = $pdo->query(
    'SELECT b.id, b.user_id, b.booking_date, b.start_time, b.duration_hours,
            b.hourly_rate_snapshot, b.status, b.created_at, f.name AS field_name
     FROM bookings b
     JOIN fields f ON f.id = b.field_id
     ORDER BY b.id'
)->fetchAll();

$findExisting = $pdo->prepare('SELECT id FROM pemesanan WHERE kode_pemesanan = ?');
$findField = $pdo->prepare('SELECT id FROM lapangan WHERE nama_lapangan = ?');
$findOperation = $pdo->prepare('SELECT id, jam_buka, jam_tutup FROM jam_operasional WHERE hari = ?');
$insertOperation = $pdo->prepare(
    'INSERT INTO jam_operasional (hari, jam_buka, jam_tutup, status) VALUES (?, ?, ?, 1)'
);
$findSchedule = $pdo->prepare(
    'SELECT id FROM jadwal_lapangan WHERE lapangan_id = ? AND jam_operasional_id = ? AND tanggal = ?'
);
$insertSchedule = $pdo->prepare(
    'INSERT INTO jadwal_lapangan
        (lapangan_id, jam_operasional_id, tanggal, jam_mulai, jam_selesai, keterangan)
     VALUES (?, ?, ?, ?, ?, ?)'
);
$findAvailability = $pdo->prepare(
    'SELECT id FROM ketersediaan WHERE jadwal_lapangan_id = ? AND lapangan_id = ? AND tanggal = ?'
);
$insertAvailability = $pdo->prepare(
    "INSERT INTO ketersediaan
        (jadwal_lapangan_id, lapangan_id, tanggal, status_ketersediaan)
     VALUES (?, ?, ?, 'Tersedia')"
);
$insertBooking = $pdo->prepare(
    'INSERT INTO pemesanan
        (kode_pemesanan, user_id, lapangan_id, ketersediaan_id, tanggal_pemesanan,
         jam_mulai, jam_selesai, durasi, total_harga, status_pemesanan, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
);

$migrated = 0;
$skipped = 0;
$pdo->beginTransaction();

try {
    foreach ($legacyBookings as $booking) {
        $code = 'LEG-' . $booking['id'];
        $findExisting->execute([$code]);
        if ($findExisting->fetchColumn() !== false) {
            $skipped++;
            continue;
        }

        $findField->execute([$booking['field_name']]);
        $fieldId = $findField->fetchColumn();
        $date = (string) $booking['booking_date'];
        $time = substr((string) $booking['start_time'], 0, 8);
        $duration = (int) $booking['duration_hours'];
        $dateObject = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
        if ($fieldId === false || !$dateObject || $duration < 1
            || !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d:00$/', $time)) {
            $skipped++;
            continue;
        }

        $startMinutes = (int) substr($time, 0, 2) * 60 + (int) substr($time, 3, 2);
        $endMinutes = $startMinutes + $duration * 60;
        if ($endMinutes > 24 * 60) {
            $skipped++;
            continue;
        }
        $legacyStatus = (string) $booking['status'];
        if (!isset($statusNames[$legacyStatus])) {
            $skipped++;
            continue;
        }

        $endTime = sprintf('%02d:%02d:00', intdiv($endMinutes, 60), $endMinutes % 60);
        $weekday = $dayNames[$dateObject->format('l')];

        $findOperation->execute([$weekday]);
        $operation = $findOperation->fetch();
        if (!$operation) {
            $insertOperation->execute([$weekday, '08:00:00', '22:00:00']);
            $operation = [
                'id' => $pdo->lastInsertId(),
                'jam_buka' => '08:00:00',
                'jam_tutup' => '22:00:00',
            ];
        }

        $findSchedule->execute([$fieldId, $operation['id'], $date]);
        $scheduleId = $findSchedule->fetchColumn();
        if ($scheduleId === false) {
            $insertSchedule->execute([
                $fieldId,
                $operation['id'],
                $date,
                $operation['jam_buka'],
                $operation['jam_tutup'],
                'Migrasi pemesanan lama',
            ]);
            $scheduleId = $pdo->lastInsertId();
        }

        $findAvailability->execute([$scheduleId, $fieldId, $date]);
        $availabilityId = $findAvailability->fetchColumn();
        if ($availabilityId === false) {
            $insertAvailability->execute([$scheduleId, $fieldId, $date]);
            $availabilityId = $pdo->lastInsertId();
        }

        $insertBooking->execute([
            $code,
            $booking['user_id'],
            $fieldId,
            $availabilityId,
            $date,
            $time,
            $endTime,
            $duration,
            (float) $booking['hourly_rate_snapshot'] * $duration,
            $statusNames[$legacyStatus],
            $booking['created_at'],
        ]);
        $migrated++;
    }

    $pdo->commit();
    fwrite(STDOUT, "Pemesanan lama dipindahkan: {$migrated}; dilewati: {$skipped}.\n");
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, "Migrasi gagal: {$error->getMessage()}\n");
    exit(1);
}
