-- Database MySQL untuk DioFid Arena.
-- Impor file ini melalui phpMyAdmin atau jalankan: mysql -u root -p < sewa_lapangan.sql
CREATE DATABASE IF NOT EXISTS sewa_lapangan
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE sewa_lapangan;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'user') NOT NULL DEFAULT 'user',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS fields (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  sport VARCHAR(50) NOT NULL,
  surface_type VARCHAR(80) NOT NULL,
  facilities VARCHAR(200) NOT NULL DEFAULT '',
  hourly_rate DECIMAL(12,2) UNSIGNED NOT NULL,
  open_time TIME NOT NULL,
  close_time TIME NOT NULL,
  description VARCHAR(300) NOT NULL,
  photo_data MEDIUMTEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_fields_name (name),
  CONSTRAINT chk_fields_hours CHECK (close_time > open_time),
  CONSTRAINT chk_fields_rate CHECK (hourly_rate > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  field_id BIGINT UNSIGNED NOT NULL,
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  duration_hours TINYINT UNSIGNED NOT NULL DEFAULT 1,
  hourly_rate_snapshot DECIMAL(12,2) UNSIGNED NOT NULL,
  status ENUM('pending', 'confirmed', 'cancelled') NOT NULL DEFAULT 'pending',
  active_slot TINYINT GENERATED ALWAYS AS (
    CASE WHEN status = 'cancelled' THEN NULL ELSE 1 END
  ) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bookings_active_slot (field_id, booking_date, start_time, active_slot),
  KEY idx_bookings_user (user_id),
  KEY idx_bookings_date_status (booking_date, status),
  CONSTRAINT fk_bookings_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_field
    FOREIGN KEY (field_id) REFERENCES fields (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_bookings_duration CHECK (duration_hours > 0),
  CONSTRAINT chk_bookings_rate CHECK (hourly_rate_snapshot > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_settings (
  id TINYINT UNSIGNED NOT NULL,
  qris_image MEDIUMTEXT NULL,
  bank_name VARCHAR(80) NOT NULL DEFAULT '',
  account_number VARCHAR(50) NOT NULL DEFAULT '',
  account_holder VARCHAR(100) NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT chk_payment_settings_singleton CHECK (id = 1)
) ENGINE=InnoDB;

INSERT IGNORE INTO payment_settings (id) VALUES (1);

-- Data awal yang mengikuti lapangan contoh di aplikasi.
INSERT INTO fields
  (name, sport, surface_type, facilities, hourly_rate, open_time, close_time, description)
VALUES
  ('Futsal A', 'Futsal', 'Indoor, rumput sintetis', 'Bola futsal, ruang ganti, toilet',
   150000, '08:00:00', '22:00:00',
   'Lapangan futsal rumput sintetis, cocok untuk pertandingan bersama teman.'),
  ('Badminton 1', 'Badminton', 'Indoor, lantai vinyl', 'Raket dan shuttlecock, ruang tunggu, toilet',
   80000, '08:00:00', '22:00:00',
   'Lapangan indoor dengan pencahayaan nyaman untuk bermain kapan saja.'),
  ('Basket Indoor', 'Basket', 'Indoor, lantai kayu', 'Bola basket, ruang ganti, toilet',
   200000, '08:00:00', '22:00:00',
   'Lapangan basket indoor dengan area bermain luas dan fasilitas penonton.')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Contoh CRUD users (ganti nilai contoh sesuai data yang ingin diuji).
-- CREATE
-- Password di aplikasi backend harus di-hash sebelum disimpan.
-- INSERT INTO users (name, email, password_hash, role)
-- VALUES ('Pelanggan Contoh', 'pelanggan@example.com', 'GANTI_DENGAN_HASH_PASSWORD', 'user');
-- READ
-- SELECT id, name, email, role, is_active, created_at FROM users ORDER BY id;
-- UPDATE
-- UPDATE users SET name = 'Nama Pelanggan Baru', is_active = 1 WHERE id = 1;
-- DELETE (akan ditolak jika akun masih memiliki riwayat pemesanan).
-- DELETE FROM users WHERE id = 1;

-- Contoh CRUD fields.
-- CREATE
-- INSERT INTO fields
--   (name, sport, surface_type, facilities, hourly_rate, open_time, close_time, description, is_active)
-- VALUES
--   ('Voli Outdoor', 'Voli', 'Outdoor, rumput', 'Bola voli, toilet',
--    100000, '07:00:00', '20:00:00', 'Lapangan voli outdoor.', 1);
-- READ
-- SELECT id, name, sport, surface_type, hourly_rate, open_time, close_time, is_active
-- FROM fields ORDER BY id;
-- UPDATE (menonaktifkan lapangan mempertahankan riwayat pesanan).
-- UPDATE fields SET hourly_rate = 175000, is_active = 0 WHERE id = 1;
-- DELETE (akan ditolak jika lapangan masih memiliki riwayat pemesanan).
-- DELETE FROM fields WHERE id = 1;

-- Contoh CRUD bookings (user_id harus merujuk users.id yang ada;
-- field_id 1-3 tersedia setelah impor pertama pada database kosong).
-- CREATE
-- INSERT INTO bookings (user_id, field_id, booking_date, start_time, hourly_rate_snapshot)
-- SELECT u.id, f.id, '2027-01-15', '08:00:00', f.hourly_rate
-- FROM users AS u
-- JOIN fields AS f ON f.id = 1
-- WHERE u.email = 'pelanggan@example.com';
-- READ
-- SELECT b.id, u.name AS customer_name, u.email, f.name AS field_name,
--        b.booking_date, b.start_time, b.duration_hours,
--        b.hourly_rate_snapshot, b.status
-- FROM bookings AS b
-- JOIN users AS u ON u.id = b.user_id
-- JOIN fields AS f ON f.id = b.field_id
-- ORDER BY b.created_at DESC;
-- UPDATE (konfirmasi atau batalkan pesanan).
-- UPDATE bookings SET status = 'confirmed' WHERE id = 1;
-- DELETE (menghapus satu transaksi secara permanen).
-- DELETE FROM bookings WHERE id = 1;
