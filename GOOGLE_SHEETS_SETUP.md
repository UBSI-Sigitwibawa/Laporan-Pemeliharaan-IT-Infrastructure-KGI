# Integrasi Google Sheets — Laporan Pemeliharaan IT Infrastructure

## Arsitektur dan hak akses
- GitHub Pages menayangkan antarmuka.
- Google Apps Script menjadi API.
- Google Sheets menyimpan data terpusat.
- Pengunjung publik hanya dapat membaca data.
- Hanya satu akun Google yang ditetapkan sebagai administrator yang dapat menambah, mengubah, dan menghapus data.
- Jangan menyimpan data rahasia atau kredensial di repository publik.

## 1. Buat backend Apps Script
1. Login ke akun Google yang akan memiliki database.
2. Buka https://script.google.com/ lalu buat project baru.
3. Salin seluruh isi file `Code.gs` dari repository ini ke editor Apps Script.
4. Ubah `ADMIN_EMAIL` menjadi alamat Gmail administrator.
5. Buat OAuth Client ID tipe Web application di Google Cloud Console:
   - Aktifkan Google Identity Services / OAuth consent screen.
   - Tambahkan Authorized JavaScript origin: `https://ubsi-sigitwibawa.github.io`
   - Salin Client ID dan isi `GOOGLE_OAUTH_CLIENT_ID` di Code.gs.
6. Pilih fungsi `setup`, klik Run, lalu berikan izin. Fungsi ini membuat Google Spreadsheet dan tab `Laporan`. Simpan URL spreadsheet dari Execution log. Jangan bagikan akses edit spreadsheet kepada publik.

## 2. Deploy Apps Script
1. Klik Deploy > New deployment > Web app.
2. Execute as: Me.
3. Who has access: Anyone.
4. Deploy dan salin URL Web App yang berakhiran `/exec`.
5. Pastikan deployment menggunakan versi terbaru setelah setiap perubahan Code.gs.

Penting: endpoint publik memang dapat membaca data laporan. Karena itu, jangan masukkan password, detail kredensial, alamat IP sensitif, atau informasi keamanan rahasia ke kolom Event/Temuan. Kontrol akses tulis tetap diverifikasi di server berdasarkan Google ID token dan email administrator.

## 3. Hubungkan antarmuka
Pada konfigurasi JavaScript di index.html, masukkan:
- URL Web App (/exec)
- OAuth Client ID yang sama

Mode Google Sheets hanya aktif setelah kedua nilai diisi. Sebelum itu, halaman tetap dalam mode browser lokal. Setelah integrasi aktif, data lama yang tersimpan di localStorage tidak otomatis dipindahkan; ekspor CSV terlebih dahulu bila perlu, lalu impor/migrasikan secara terpisah.

## 4. Uji
- Buka URL GitHub Pages di jendela privat: data harus terlihat, tombol perubahan tidak tersedia.
- Login dengan akun administrator: tombol tambah/edit/hapus tersedia.
- Login dengan akun Google lain: tidak boleh dapat menulis.
- Uji dari browser/perangkat berbeda dan pastikan data sama.

## Catatan teknis
Pembacaan publik memakai JSONP agar kompatibel dengan GitHub Pages tanpa konfigurasi CORS. Penulisan memakai POST form ke Apps Script; server memvalidasi Google ID token dan email administrator sebelum memodifikasi Sheet.
