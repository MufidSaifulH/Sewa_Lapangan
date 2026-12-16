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

   Koneksi bawaan memakai MySQL `127.0.0.1`, database `sewa_lapangan`, user `root`, dan kata sandi kosong. Atur environment variable `DB_HOST`, `DB_NAME`, `DB_USER`, dan `DB_PASSWORD` sebelum server dijalankan jika konfigurasi MySQL berbeda. Buka **`http://127.0.0.1:8000/`**, bukan alamat port 5500. Jalankan perintah dari folder proyek ini; `http://localhost/Sewa_Lapangan/` bisa menunjuk ke salinan lain di document root Laragon/XAMPP.

3. Buat akun administrator satu kali dari terminal lain. Ganti nilainya sendiri; kata sandi minimal 12 karakter dan tidak disimpan di source code:

   ```powershell
   $env:ADMIN_NAME = "Administrator"
   $env:ADMIN_EMAIL = "admin@example.com"
   $env:ADMIN_PASSWORD = "kata-sandi-admin-yang-kuat"
   php api/create-admin.php
   ```

   Jika memakai XAMPP, ganti perintah terakhir dengan `& "C:\xampp\php\php.exe" api/create-admin.php`. Skrip ini hanya dapat dijalankan melalui PHP CLI. Login dengan email dan kata sandi yang dipakai saat membuat akun tersebut.

## Penyimpanan data

Data akun, lapangan, jadwal, ketersediaan, pemesanan, pembayaran, pengaturan pembayaran, dan pemeliharaan dibaca dan ditulis melalui `api/index.php` ke tabel `users`, `lapangan`, `jam_operasional`, `jadwal_lapangan`, `ketersediaan`, `pemesanan`, `pembayaran`, `payment_settings`, dan `pemeliharaan`. Kata sandi disimpan menggunakan `password_hash`; autentikasi dan role divalidasi di server, sedangkan sesi login menggunakan cookie sesi PHP (bukan penyimpanan browser).

Kode booking dibuat oleh server saat pelanggan menekan OK pada popup konfirmasi pesanan (aksi `POST bookings`), sebelum pembayaran. Kode yang sama ditampilkan pada pembayaran, riwayat pelanggan, bukti reservasi, dan daftar admin; tombol pembayaran hanya mencatat metode simulasi dan mengubah status booking menjadi diterima. Metode "Simulasi" tetap tersedia jika admin belum mengisi QRIS/rekening. Pembatalan dilakukan sebelum pesanan disimpan. Admin dapat mengelola lokasi lapangan; alamat tersebut ditampilkan sebagai peta Google Maps interaktif. Lapangan yang memiliki pemesanan atau riwayat pemeliharaan diarsipkan dari daftar agar riwayat transaksi tetap utuh; lapangan tanpa riwayat dihapus beserta jadwal kosongnya.

Metode QRIS dan rekening yang diatur dari menu admin tersimpan di tabel `payment_settings`, sehingga dapat digunakan pelanggan dari browser/perangkat lain.

Untuk memperbarui database lama tanpa menghapus tabel atau data lama, cadangkan database, impor `sewa_lapangan.sql`, lalu jalankan migrasi pemesanan lama:

```powershell
php api/migrate-legacy-bookings.php
```

Migrasi memindahkan pemesanan dari tabel `bookings` lama ke `pemesanan` satu kali dan aman dijalankan ulang. Tabel lama tetap dipertahankan.

Konfigurasi database diambil dari environment variable `DB_HOST`, `DB_NAME`, `DB_USER`, dan `DB_PASSWORD`. Jangan menaruh kredensial database di file yang dipublikasikan. Untuk deployment, gunakan web server PHP dan HTTPS.

## Sinkronisasi dengan Laragon

Folder kerja utama adalah folder proyek ini. Jika Laragon menyajikannya melalui `http://localhost/Sewa_Lapangan/`, salin perubahan satu arah dari folder proyek ke `C:\laragon\www\Sewa_Lapangan` dari PowerShell:

```powershell
$source = "C:\Users\DELL LATITUDE 7420\Documents\Pemrograman_Web\Project-PPW2\Sewa_Lapangan"
$destination = "C:\laragon\www\Sewa_Lapangan"
robocopy $source $destination /E /IS /IT /COPY:DAT /R:2 /W:1 /XD .git
if ($LASTEXITCODE -ge 8) { throw "Sinkronisasi gagal; periksa output robocopy." }
```

Perintah ini memperbarui/menyalin file dan tidak menghapus file yang hanya ada di folder tujuan. Edit hanya folder sumber agar perubahan tidak saling menimpa. Setelah sinkronisasi, muat ulang browser dengan `Ctrl+F5`.
Foto yang diunggah melalui website tersimpan di folder Laragon. Untuk menyalinnya kembali ke folder proyek, jalankan:

```powershell
$uploads = Join-Path $destination "assets\uploads"
if (Test-Path $uploads) {
  robocopy $uploads (Join-Path $source "assets\uploads") /E /IS /IT /COPY:DAT /R:2 /W:1
  if ($LASTEXITCODE -ge 8) { throw "Sinkronisasi foto gagal; periksa output robocopy." }
}
```


## Struktur

- `index.html` — Satu-satunya halaman masuk dan daftar.
- `admin/` — Dashboard admin, pengelolaan lapangan, pemesanan, pelanggan, dan laporan.
- `user/` — Daftar lapangan, detail/pemesanan, panduan, riwayat transaksi, bukti reservasi, dan pengelolaan profil pelanggan.
- `assets/` — Skrip dan gaya bersama.