-- Database sesuai struktur BAB 4 laporan Manajemen Lapangan Olahraga.
-- Impor: mysql -u root -p < sewa_lapangan.sql
CREATE DATABASE IF NOT EXISTS sewa_lapangan
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE sewa_lapangan;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL,
  password VARCHAR(255) NOT NULL,
  no_telepon VARCHAR(15) NULL,
  role ENUM('admin', 'customer') NOT NULL DEFAULT 'customer',
  status TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS lapangan (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama_lapangan VARCHAR(100) NOT NULL,
  jenis_olahraga VARCHAR(50) NOT NULL,
  deskripsi TEXT NULL,
  harga_per_jam DECIMAL(12,2) UNSIGNED NOT NULL,
  lokasi VARCHAR(150) NULL,
  fasilitas TEXT NULL,
  foto VARCHAR(255) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Aktif',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_lapangan_nama (nama_lapangan),
  CONSTRAINT chk_lapangan_harga CHECK (harga_per_jam > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS jam_operasional (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  hari VARCHAR(15) NOT NULL,
  jam_buka TIME NOT NULL,
  jam_tutup TIME NOT NULL,
  status TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_jam_operasional_hari (hari),
  CONSTRAINT chk_jam_operasional CHECK (jam_tutup > jam_buka)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS jadwal_lapangan (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  lapangan_id INT UNSIGNED NOT NULL,
  jam_operasional_id INT UNSIGNED NOT NULL,
  tanggal DATE NOT NULL,
  jam_mulai TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  keterangan TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_jadwal_lapangan (lapangan_id, tanggal),
  CONSTRAINT fk_jadwal_lapangan
    FOREIGN KEY (lapangan_id) REFERENCES lapangan (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_jadwal_operasional
    FOREIGN KEY (jam_operasional_id) REFERENCES jam_operasional (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_jadwal_waktu CHECK (jam_selesai > jam_mulai)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ketersediaan (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  jadwal_lapangan_id INT UNSIGNED NOT NULL,
  lapangan_id INT UNSIGNED NOT NULL,
  tanggal DATE NOT NULL,
  status_ketersediaan VARCHAR(20) NOT NULL DEFAULT 'Tersedia',
  keterangan TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ketersediaan_slot (jadwal_lapangan_id, lapangan_id, tanggal),
  CONSTRAINT fk_ketersediaan_jadwal
    FOREIGN KEY (jadwal_lapangan_id) REFERENCES jadwal_lapangan (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_ketersediaan_lapangan
    FOREIGN KEY (lapangan_id) REFERENCES lapangan (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pemesanan (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  kode_pemesanan VARCHAR(30) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  lapangan_id INT UNSIGNED NOT NULL,
  ketersediaan_id INT UNSIGNED NOT NULL,
  tanggal_pemesanan DATE NOT NULL,
  jam_mulai TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  durasi INT UNSIGNED NOT NULL,
  total_harga DECIMAL(12,2) UNSIGNED NOT NULL,
  status_pemesanan VARCHAR(20) NOT NULL DEFAULT 'Menunggu konfirmasi',
  catatan_admin TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pemesanan_kode (kode_pemesanan),
  KEY idx_pemesanan_user (user_id),
  KEY idx_pemesanan_lapangan_tanggal (lapangan_id, tanggal_pemesanan),
  CONSTRAINT fk_pemesanan_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_pemesanan_lapangan
    FOREIGN KEY (lapangan_id) REFERENCES lapangan (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_pemesanan_ketersediaan
    FOREIGN KEY (ketersediaan_id) REFERENCES ketersediaan (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_pemesanan_durasi CHECK (durasi > 0),
  CONSTRAINT chk_pemesanan_waktu CHECK (jam_selesai > jam_mulai)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pembayaran (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  pemesanan_id INT UNSIGNED NOT NULL,
  metode_pembayaran VARCHAR(50) NOT NULL,
  jumlah_pembayaran DECIMAL(12,2) UNSIGNED NOT NULL,
  tanggal_pembayaran TIMESTAMP NULL,
  bukti_pembayaran VARCHAR(255) NULL,
  status_pembayaran VARCHAR(20) NOT NULL DEFAULT 'Menunggu',
  catatan_admin TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pembayaran_pemesanan (pemesanan_id),
  CONSTRAINT fk_pembayaran_pemesanan
    FOREIGN KEY (pemesanan_id) REFERENCES pemesanan (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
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

CREATE TABLE IF NOT EXISTS pemeliharaan (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  lapangan_id INT UNSIGNED NOT NULL,
  admin_id BIGINT UNSIGNED NOT NULL,
  tanggal_pemeliharaan DATE NOT NULL,
  jenis_pemeliharaan VARCHAR(100) NOT NULL,
  deskripsi TEXT NULL,
  biaya DECIMAL(12,2) UNSIGNED NOT NULL DEFAULT 0,
  status_pemeliharaan VARCHAR(20) NOT NULL DEFAULT 'Dijadwalkan',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pemeliharaan_lapangan (lapangan_id),
  CONSTRAINT fk_pemeliharaan_lapangan
    FOREIGN KEY (lapangan_id) REFERENCES lapangan (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_pemeliharaan_admin
    FOREIGN KEY (admin_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT INTO jam_operasional (hari, jam_buka, jam_tutup)
VALUES
  ('Senin', '08:00:00', '22:00:00'),
  ('Selasa', '08:00:00', '22:00:00'),
  ('Rabu', '08:00:00', '22:00:00'),
  ('Kamis', '08:00:00', '22:00:00'),
  ('Jumat', '08:00:00', '22:00:00'),
  ('Sabtu', '08:00:00', '22:00:00'),
  ('Minggu', '08:00:00', '22:00:00')
ON DUPLICATE KEY UPDATE hari = VALUES(hari);

INSERT INTO lapangan (nama_lapangan, jenis_olahraga, deskripsi, harga_per_jam, lokasi, fasilitas, foto, status)
VALUES
  ('Futsal A', 'Futsal', 'Lapangan futsal rumput sintetis untuk pertandingan bersama teman.', 150000, 'Area Utama', 'Bola futsal, ruang ganti, toilet', NULL, 'Aktif'),
  ('Badminton 1', 'Badminton', 'Lapangan indoor dengan pencahayaan nyaman.', 80000, 'Gedung Olahraga', 'Raket, shuttlecock, ruang tunggu, toilet', NULL, 'Aktif'),
  ('Basket Indoor', 'Basket', 'Lapangan basket indoor dengan area bermain luas.', 200000, 'Gedung Olahraga', 'Bola basket, ruang ganti, toilet', NULL, 'Aktif')
ON DUPLICATE KEY UPDATE nama_lapangan = VALUES(nama_lapangan);
