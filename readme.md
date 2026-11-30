# Jurnal Ceria TK — Aplikasi Pencatatan Kegiatan & Perkembangan Siswa

Aplikasi web ringan (*mobile-friendly*) berbasis **HTML, CSS, dan Vanilla JavaScript** dengan arsitektur **3 Tab Google Sheets & Google Drive** sebagai database terpusat dan penyimpanan foto otomatis.

## Arsitektur 3 Tab Google Sheets

1. **`DataSiswa`** (`NIS` | `Nama Anak` | `Kelas`) — Master data siswa. Saat guru memilih nama anak di aplikasi, **NIS** dan **Kelas** terisi otomatis.
2. **`DaftarKegiatan`** (`Nama Kegiatan`) — Master daftar kegiatan harian sebagai saran otomatis di form input (guru tetap bisa mengetik kegiatan baru secara manual).
3. **`DataKegiatan`** — Menyimpan hasil pencatatan lengkap dengan **Kode Kegiatan unik** (`KEG-YYYYMMDD-XXXX`) dan tautan foto Google Drive yang di-rename otomatis menjadi `[NIS]_[Nama_Anak]_[Kegiatan]_[Kode].jpg`.

## Struktur Folder

```
├── index.html   # Struktur halaman antarmuka web
├── style.css    # Styling kustom & animasi
├── script.js    # Logika aplikasi & konfigurasi URL Web App
├── Code.gs      # Backend Google Apps Script (3 Tab Sheet)
└── README.md    # Dokumentasi instalasi
```

## Cara Deployment

### 1. Setup Google Sheet & Apps Script
1. Buat Google Spreadsheet baru di [sheets.google.com](https://sheets.google.com).
2. Buka menu **Ekstensi (Extensions)** -> **Apps Script**.
3. Salin seluruh isi file `Code.gs` ke editor Apps Script, lalu simpan (`Ctrl + S`).
4. Pilih fungsi `setupSpreadsheet` di toolbar atas, lalu klik **Run (Jalankan)** dan berikan izin akses (*Allow*).
   * *Otomatis terbuat 3 tab: `DataKegiatan`, `DataSiswa`, dan `DaftarKegiatan` beserta contoh isinya.*
5. Klik **Deploy** -> **New deployment** -> pilih **Web app**:
   * **Execute as:** Me
   * **Who has access:** Anyone
6. Salin **Web app URL** yang muncul.

### 2. Konfigurasi Frontend & Upload ke GitHub
1. Buka file `script.js`, tempelkan **Web app URL** Anda ke variabel `GAS_WEB_APP_URL` pada baris pertama:
   ```javascript
   const GAS_WEB_APP_URL = "https://script.google.com/macros/s/URL_ANDA/exec";
   ```
2. Untuk menambah/mengubah data siswa atau daftar kegiatan kapan saja, cukup edit langsung di tab **`DataSiswa`** dan **`DaftarKegiatan`** pada Google Spreadsheet Anda (tidak perlu mengubah kode lagi).
3. Upload file `index.html`, `style.css`, `script.js`, dan `README.md` ke repository GitHub Anda, lalu aktifkan **GitHub Pages** di menu **Settings** -> **Pages**.