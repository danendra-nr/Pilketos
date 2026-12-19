# Pilketos

Sistem Pemilihan Ketua & Wakil Ketua OSIS berbasis web (*High Concurrency & Lightweight*) bertema klasik Latin (*parchment, crimson, antique gold, ink*), dibangun sesuai [PRD.md](PRD.md).

![Pratinjau Pilketos](sc.webp)

---

## Fitur Utama

### Publik & Pemilih
- **Landing Page (`/`):** Hero section dengan status sesi *real-time*, pratinjau daftar pasangan calon, tata cara memilih (`I`–`IV`), dan asas **Luber Jurdil**.
- **Halaman Login Tunggal (`/login`):** Satu tampilan bersih dengan tab switcher **Pemilih** dan **Panitia / Admin** (`/login?role=admin`), lengkap dengan tombol *show/hide password* untuk admin serta *route guard* otomatis (sudah login diarahkan ke dashboard; belum login diarahkan ke `/login`).
- **Bilik Suara Digital (`/vote`):** Kartu pasangan calon responsif (*mobile-first*) dengan nomor urut Romawi, modal Visi & Misi, modal konfirmasi pilihan, dan proteksi *double-submit*.
- **Bukti Telah Memilih:** Halaman konfirmasi setelah voting (**tanpa auto-redirect**) dengan kode bukti (`PLKT-...`) dan tombol unduh **JPG** maupun **PDF (`.pdf`)** asli.

### Dashboard Admin / Panitia (`/admin`)
Sidebar responsif dengan path URL tersendiri untuk setiap halaman:
- **`/admin/live-count` — Live Count & Statistik:** Kontrol status sesi (`BELUM_MULAI` / `BERLANGSUNG` / `SELESAI`), ringkasan DPT/suara masuk/belum memilih/partisipasi, grafik perolehan suara (*auto-refresh* 4 detik dari cache RAM), tabel partisipasi per kelas, **Reset Suara**, serta ekspor laporan:
  - **Excel (`.xlsx`)** multi-sheet (*Ringkasan*, *Hasil Paslon*, *Partisipasi Kelas*) dengan modal informasi 3 sheet sebelum mengunduh.
  - **PDF (`.pdf`)** lengkap menggunakan `jspdf` + `jspdf-autotable`.
- **`/admin/candidates` — Kelola Paslon:** CRUD lengkap berbasis modal (tambah, edit, hapus satuan, hapus semua paslon), thumbnail foto pada daftar, pratinjau foto di modal, tombol hapus foto dari form (baru terhapus dari server saat klik **Simpan Perubahan**), serta pembersihan otomatis file foto lama saat foto diganti atau paslon dihapus.
- **`/admin/voters` — Pemilih & Token:** CRUD lengkap berbasis modal (tambah, edit, reset token satuan/massal, hapus satuan, hapus semua pemilih), pencarian & filter kelas/status, import massal CSV (`nis,nama,kelas[,token]`), serta **Download / Bagikan Semua** kapan saja dengan berbagai opsi:
  - Salin Teks (format Kartu Rapi WhatsApp / Ringkas)
  - Kirim / WhatsApp (Web Share API + fallback `wa.me`)
  - Salin Link Login
  - Unduh **Excel (`.xlsx`)**
  - Unduh Kartu Token **PDF (`.pdf`)** (2 kolom × 4 baris per halaman A4)
  - Unduh Kartu Token **JPG** (satuan atau lembar grid hingga 12 kartu)
- **`/admin/settings` — Pengaturan Sesi:** Ubah status sesi, judul pemilihan, nama sekolah, dan periode/masa bakti.

---

## Tech Stack & Arsitektur

- **Backend:** Node.js + **Fastify** (minimal middleware, kompresi respons, *rate limiting* login).
- **Database:** **SQLite** via `better-sqlite3` (`WAL`, `synchronous=NORMAL`, `busy_timeout=5000`, `cache_size=-64000`, `temp_store=MEMORY`, `foreign_keys=ON`).
- **Frontend:** React.js (Vite) + Tailwind CSS (*static bundle*, ikon SVG kustom tanpa emoji, dynamic import / *lazy-load* untuk `jspdf`, `jspdf-autotable`, dan `xlsx` agar bundle awal tetap ringan).
- **Keamanan & Privasi:**
  - Tabel `voters` dan `votes` dipisahkan sepenuhnya (tidak ada `voter_id` di tabel suara demi asas Rahasia).
  - Transaksi atomik `db.transaction()` untuk mencegah *race condition* dan *double-voting*.
  - Stateless JWT, password admin di-hash dengan `scrypt`, token pemilih di-hash dengan HMAC-SHA256 untuk login cepat serta disimpan terenkripsi AES-256-GCM (`token_encrypted`) khusus untuk fitur download/bagikan ulang oleh admin.
  - *In-memory cache* untuk daftar kandidat, pengaturan sesi, dan statistik *Live Count* (TTL 4 detik).

---

## Konfigurasi Environment (`.env`)

Salin file contoh ke `.env` pada masing-masing folder (`server/` dan `client/`) bila belum ada:

- **`server/.env`** (referensi: `server/.env.example`)
  - `PORT` / `HOST` / `NODE_ENV` — port, host, dan mode server.
  - `JWT_SECRET` — secret acak untuk menandatangani token sesi login (JWT). Wajib diganti dengan string panjang dan acak di produksi.
  - `TOKEN_PEPPER` — secret acak yang **dibutuhkan** untuk dua hal:
    1. *Hashing* token login pemilih (`HMAC-SHA256`) agar cepat saat lonjakan login tanpa menyimpan token plaintext.
    2. Menurunkan kunci enkripsi `AES-256-GCM` untuk kolom `token_encrypted` agar admin dapat selalu mengunduh/membagikan ulang token.
    - **Penting:** jangan mengubah `TOKEN_PEPPER` setelah token dibagikan ke pemilih, karena token lama tidak akan cocok lagi dan harus dibuat ulang (*Generate Token Massal*).
  - `DB_PATH` — lokasi file database SQLite.
  - `STATS_CACHE_TTL_MS` — durasi cache RAM statistik *Live Count* (default `4000` ms).
  - `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD` — kredensial admin awal untuk script `npm run seed`.

- **`client/.env`** (referensi: `client/.env.example`)
  - `VITE_API_BASE_URL` — kosongkan jika frontend dan backend disajikan dari origin yang sama (default produksi & mode dev dengan proxy).
  - `VITE_DEV_PROXY_TARGET` — target proxy backend saat menjalankan `npm run dev:client` (default `http://localhost:3000`).

---

## Instalasi & Menjalankan

```bash
# 1. Install semua dependensi (server + client)
npm run install:all

# 2. Seed database (admin default, 3 paslon contoh, 10 pemilih contoh)
npm run seed

# 3. Build frontend menjadi static bundle
npm run build

# 4. Jalankan server produksi (API + frontend di port 3000)
npm start
```

Untuk pengembangan dengan *hot-reload*:
```bash
npm run dev:server   # Terminal 1 (http://localhost:3000)
npm run dev:client   # Terminal 2 (http://localhost:5173)
```

---

## Akun Default (Hasil Seed)

- **Admin:** `http://localhost:3000/login?role=admin`
  - Username: `admin`
  - Password: `admin12345`
- **Pemilih contoh:** `http://localhost:3000/login`
  - NIS: `2026001` | Token: `PLKT01` (daftar lengkap tersimpan di `server/data/sample-tokens.csv`)

---

## Load Testing

Setelah server berjalan (`npm start`), jalankan:
```bash
npm run loadtest
```
Pengujian mencakup:
1. **Read Spike:** 1.000 request serentak ke `GET /api/candidates` (concurrency 200).
2. **Anti Double-Voting Race Test:** 20 request `POST /api/vote` bersamaan dengan 1 token pemilih (memastikan tepat 1 suara diterima `200` dan 19 ditolak `409 Conflict`).
