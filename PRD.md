# Product Requirements Document (PRD): Pilketos

**Sistem Pemilihan Ketua OSIS Berbasis Web (High Concurrency & Lightweight)**

---

## 1. Ringkasan Proyek (Executive Summary)

**Pilketos** adalah aplikasi web untuk pelaksanaan Pemilihan Ketua OSIS di lingkungan sekolah secara digital, cepat, aman, dan transparan.

Tantangan utama sistem *e-voting* sekolah adalah **lonjakan trafik sesaat (*traffic spike*)**—misalnya 500 hingga 1.500 siswa mengakses dan melakukan *voting* secara bersamaan dalam rentang waktu singkat. Pilketos dirancang dengan arsitektur *lightweight* agar dapat berjalan lancar di server spesifikasi rendah (misalnya VPS 1 vCPU / 1GB RAM atau PC/Mini PC lokal sekolah) tanpa mengalami *downtime* atau *database lock*.

---

## 2. Tech Stack & Arsitektur Teknis

* **Backend:** Node.js (direkomendasikan menggunakan **Fastify** atau **Express** dengan optimasi minimal middleware).
* **Database:** **SQLite** (menggunakan library `better-sqlite3` karena sifatnya yang *synchronous* dan jauh lebih cepat dibanding *async driver* biasa di Node.js untuk beban baca/tulis lokal).
* **Frontend:** React.js (Vite) + Tailwind CSS (dibangun menjadi *static bundle* agar ringan dan bisa disajikan langsung atau via Nginx/Caddy).
* **Komunikasi Real-time (Opsional):** Server-Sent Events (SSE) atau *Polling* berinterval untuk halaman *Live Count* (jauh lebih hemat memori dibanding WebSocket untuk skenario satu arah).

---

## 3. Strategi High Concurrency & Server Ringan

Untuk memastikan Node.js + SQLite sanggup melayani ribuan permintaan bersamaan dengan mulus, berikut adalah aturan teknis wajib yang diterapkan:

### A. Optimasi SQLite

Saat inisialisasi koneksi database, wajib menjalankan *PRAGMA* berikut:

```sql
PRAGMA journal_mode = WAL;          -- Mengizinkan baca (read) dan tulis (write) berjalan bersamaan
PRAGMA synchronous = NORMAL;        -- Aman dari crash OS & jauh lebih cepat dari FULL
PRAGMA busy_timeout = 5000;         -- Menunggu hingga 5 detik jika DB sedang menulis (mencegah error SQLITE_BUSY)
PRAGMA cache_size = -64000;         -- Menggunakan RAM 64MB untuk cache halaman DB
PRAGMA temp_store = MEMORY;         -- Menyimpan temporary table di RAM
```

### B. Optimasi Backend (Node.js)

1. **In-Memory Caching untuk Data Statis:** Daftar kandidat (nama, visi, misi, foto) di-*cache* di memori RAM aplikasi (atau langsung di-bundle/cache browser). Permintaan ke endpoint `GET /api/candidates` tidak boleh memukul database SQLite berulang kali.
2. **Stateless Authentication (JWT):** Gunakan JWT (JSON Web Token) ringan agar server tidak perlu menyimpan sesi pengguna di RAM atau melakukan query ke database hanya untuk cek status login.
3. **Single Atomic Transaction untuk Voting:** Proses pencatatan suara dan pengubahan status "sudah memilih" harus dilakukan dalam **1 transaksi database (`db.transaction()`)** untuk mencegah *race condition* atau *double voting*.
4. **Kompresi & Static Assets:** Foto kandidat harus dikompresi ke format `.webp` (ukuran maksimal < 100KB per foto) dan di-*cache* dengan header `Cache-Control` agresif di sisi klien.

### C. Optimasi Frontend (React + Tailwind)

1. **Payload Minimal:** Ukuran bundle JavaScript dijaga sekecil mungkin (minimalkan penggunaan library berat).
2. **Proteksi Double-Submit:** Tombol "Pilih Kandidat" langsung dinonaktifkan (*disabled*) saat diklik pertama kali untuk mencegah *request* ganda dari sisi pengguna.
3. **Live Count Throttling:** Halaman *Quick Count* panitia tidak melakukan query `COUNT(*)` setiap kali ada suara masuk. Server melakukan *cache* hasil perhitungan suara selama 3–5 detik di memori, lalu mengirimkannya ke klien.

---

## 4. Peran Pengguna (User Roles)

1. **Pemilih (Siswa/Guru):**
   * Login menggunakan NIS/NIP dan Token unik (sekali pakai).
   * Melihat daftar pasangan calon, visi, dan misi.
   * Memberikan 1 suara (tidak dapat diubah setelah dikirim).
   * Menerima bukti/konfirmasi berhasil memilih dan otomatis *logout*.
2. **Admin / Panitia Pemilihan:**
   * Login dengan kredensial khusus admin.
   * Mengelola data pemilih (Import CSV, generate token massal).
   * Mengelola data pasangan calon (tambah, edit, upload foto).
   * Membuka dan menutup sesi pemilihan (*toggle switch*).
   * Melihat *dashboard* monitoring (total suara masuk, tingkat partisipasi per kelas) dan *Live Count*.
   * Mengekspor laporan hasil pemilihan (CSV/PDF).

---

## 5. Kebutuhan Fungsional (Functional Requirements)

| ID | Fitur | Deskripsi | Prioritas |
| :--- | :--- | :--- | :--- |
| **F-01** | Autentikasi Pemilih | Pemilih login menggunakan `username/NIS` dan `token`. Token di-invalidasi atau ditandai terpakai setelah voting berhasil. | Tinggi |
| **F-02** | Bilik Suara Digital | Menampilkan kartu kandidat responsif (mobile-first) lengkap dengan modal visi & misi. | Tinggi |
| **F-03** | Pencatatan Suara (Voting) | Menyimpan suara secara atomik & anonim (tidak mengaitkan ID pemilih langsung ke kandidat yang dipilih demi asas Rahasia). | Tinggi |
| **F-04** | Anti Double-Voting | Constraint database (`UNIQUE` / cek `has_voted = 0` di query `UPDATE`) menjamin 1 pemilih hanya bisa masuk 1 suara. | Tinggi |
| **F-05** | Manajemen Pemilih | Import massal data siswa via file `.csv` dan cetak/ekspor daftar token. | Sedang |
| **F-06** | Manajemen Paslon | CRUD data nomor urut, nama ketua/wakil, foto, visi, dan misi. | Sedang |
| **F-07** | Kontrol Sesi | Admin dapat mengatur status pemilu (`BELUM_MULAI`, `BERLANGSUNG`, `SELESAI`). | Tinggi |
| **F-08** | Live Count & Statistik | Grafik perolehan suara real-time (ter-cache 3-5 detik) & persentase partisipasi pemilih. | Tinggi |

---

## 6. Desain Skema Database (SQLite)

Untuk menjaga asas **Luber Jurdil (Rahasia)**, tabel `voters` dan `votes` **dipisahkan** sehingga tidak ada yang bisa melacak siswa A memilih paslon mana.

```sql
-- Pengaturan sistem (status pemilihan, dll)
CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- Data Admin/Panitia
CREATE TABLE admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL
);

-- Data Kandidat / Paslon
CREATE TABLE candidates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number INTEGER UNIQUE NOT NULL,
    leader_name TEXT NOT NULL,
    vice_leader_name TEXT NOT NULL,
    photo_url TEXT,
    vision TEXT,
    mission TEXT
);

-- Data Pemilih (Siswa/Guru)
CREATE TABLE voters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nis TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    class_name TEXT NOT NULL,
    token_hash TEXT NOT NULL,         -- Token login (di-hash atau disimpan aman)
    has_voted INTEGER DEFAULT 0,      -- 0 = Belum, 1 = Sudah
    voted_at DATETIME
);

-- Index untuk mempercepat proses login
CREATE INDEX idx_voters_nis ON voters(nis);

-- Tabel Suara (Anonim - tidak ada voter_id)
CREATE TABLE votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    candidate_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (candidate_id) REFERENCES candidates(id)
);
```

---

## 7. Kontrak API Utama (REST API)

### Public / Pemilih

* `POST /api/auth/login` : Login pemilih (`nis`, `token`). Mengembalikan JWT & status `has_voted`.
* `GET /api/candidates` : Mengambil daftar kandidat (*di-cache di RAM*).
* `POST /api/vote` : *(Auth required)* Mengirim `candidate_id`. Menjalankan transaksi atomik:

  ```sql
  -- Pseudo-code transaksi di better-sqlite3
  const updateVoter = db.prepare('UPDATE voters SET has_voted = 1, voted_at = CURRENT_TIMESTAMP WHERE id = ? AND has_voted = 0');
  const insertVote = db.prepare('INSERT INTO votes (candidate_id) VALUES (?)');
  ```

  Jika `updateVoter.run(voterId).changes === 0`, gagalkan transaksi (berarti sudah memilih / *race condition* tertahan).

### Admin

* `POST /api/admin/login` : Login admin.
* `GET /api/admin/stats` : Statistik suara masuk & perolehan per kandidat (*in-memory cache 3-5 detik*).
* `POST /api/admin/voters/import` : Upload CSV data pemilih.
* `PUT /api/admin/settings` : Buka/tutup sesi pemilihan.

---

## 8. Kebutuhan Non-Fungsional (Non-Functional Requirements)

* **Performa:** Sanggup menangani minimal **500 concurrent requests** untuk endpoint `POST /api/vote` dan `GET /api/candidates` dengan *response time* rata-rata < 100ms pada server 1 vCPU / 1GB RAM.
* **Keamanan:**
  * Proteksi *Rate Limiting* pada endpoint login untuk mencegah *brute-force* token.
  * Validasi input ketat pada seluruh endpoint API.
  * Backup otomatis file `.sqlite` secara berkala (misal setiap 15 menit) selama acara berlangsung ke folder cadangan atau *cloud storage*.
* **Kompatibilitas:** Antarmuka React + Tailwind harus *Mobile-First* karena mayoritas siswa akan memilih menggunakan smartphone.

---

## 9. Rencana Pengujian Beban (Load Testing)

Sebelum hari pelaksanaan, sistem wajib diuji menggunakan *tool* seperti **k6** atau **autocannon** dengan skenario:

1. **Read Spike:** 1.000 virtual user membuka halaman login dan memuat daftar kandidat bersamaan.
2. **Write Spike:** 500 virtual user melakukan `POST /api/vote` secara serentak dalam 10 detik untuk memastikan tidak ada *error* `SQLITE_BUSY` atau suara ganda.