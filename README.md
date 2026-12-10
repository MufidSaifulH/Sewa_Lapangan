# Sewa_Lapangan
Tugas Project PPW_2

## Menjalankan aplikasi

Aplikasi memakai PHP 8.1 atau lebih baru, MySQL 8.0.16 atau lebih baru, serta ekstensi PHP `pdo_mysql` dan `mbstring`. Halaman harus dibuka melalui server PHP; **Live Server VS Code (port 5500) tidak menjalankan PHP** dan tidak dapat mengakses API.

1. Impor [sewa_lapangan.sql](./sewa_lapangan.sql) melalui phpMyAdmin atau terminal:

   ```sh
   mysql -u root -p < sewa_lapangan.sql
   ```

2. Dari folder proyek, atur koneksi database jika nilai bawaan (`127.0.0.1`, database `sewa_lapangan`, user `root`, kata sandi kosong) berbeda, lalu jalankan server:

   Jika PHP sudah ada di `PATH`, jalankan:

   ```powershell
   php -S 127.0.0.1:8000
   ```

   Jika memakai XAMPP dan perintah `php` tidak ditemukan:

   ```powershell
   & "C:\xampp\php\php.exe" -S 127.0.0.1:8000
   ```

   Koneksi bawaan memakai MySQL `127.0.0.1`, database `sewa_lapangan`, user `root`, dan kata sandi kosong. Atur environment variable `DB_HOST`, `DB_NAME`, `DB_USER`, dan `DB_PASSWORD` sebelum server dijalankan jika konfigurasi MySQL berbeda. Buka **`http://127.0.0.1:8000/`**, bukan alamat port 5500.

3. Buat akun administrator satu kali dari terminal lain. Ganti nilainya sendiri; kata sandi minimal 12 karakter dan tidak disimpan di source code:

   ```powershell
   $env:ADMIN_NAME = "Administrator"
   $env:ADMIN_EMAIL = "admin@example.com"
   $env:ADMIN_PASSWORD = "kata-sandi-admin-yang-kuat"
   php api/create-admin.php
   ```

   Jika memakai XAMPP, ganti perintah terakhir dengan `& "C:\xampp\php\php.exe" api/create-admin.php`. Skrip ini hanya dapat dijalankan melalui PHP CLI. Login dengan email dan kata sandi yang dipakai saat membuat akun tersebut.

## Penyimpanan data

Data akun, lapangan, jadwal, ketersediaan, pemesanan, pembayaran, dan pemeliharaan dibaca dan ditulis melalui `api/index.php` ke delapan tabel sesuai BAB 4 laporan: `users`, `lapangan`, `jam_operasional`, `jadwal_lapangan`, `ketersediaan`, `pemesanan`, `pembayaran`, dan `pemeliharaan`. Kata sandi disimpan menggunakan `password_hash`; autentikasi dan role divalidasi di server, sedangkan sesi login menggunakan cookie sesi PHP (bukan penyimpanan browser).

Jika database lama masih memakai tabel `fields`, `bookings`, atau `payment_settings`, impor ulang `sewa_lapangan.sql` setelah mencadangkan data lama. Skrip menggunakan tabel berbahasa Indonesia sesuai laporan dan tidak menggunakan tabel pengaturan pembayaran terpisah.

Konfigurasi database diambil dari environment variable `DB_HOST`, `DB_NAME`, `DB_USER`, dan `DB_PASSWORD`. Jangan menaruh kredensial database di file yang dipublikasikan. Untuk deployment, gunakan web server PHP dan HTTPS.


## Struktur

- `index.html` — Satu-satunya halaman masuk dan daftar.
- `admin/` — Dashboard admin, pengelolaan lapangan, pemesanan, pelanggan, dan laporan.
- `user/` — Daftar lapangan, detail/pemesanan, panduan, riwayat transaksi, bukti reservasi, dan pengelolaan profil pelanggan.
- `assets/` — Skrip dan gaya bersama.