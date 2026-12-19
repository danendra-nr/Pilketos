import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from './config.js';

// Pastikan direktori data dan uploads tersedia
fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
fs.mkdirSync(config.uploadsDir, { recursive: true });

export const db = new Database(config.dbPath);

// Optimasi SQLite wajib sesuai PRD untuk High Concurrency
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('busy_timeout = 5000');
db.pragma('cache_size = -64000');
db.pragma('temp_store = MEMORY');
db.pragma('foreign_keys = ON');

// Inisialisasi skema database sesuai PRD
db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS candidates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number INTEGER UNIQUE NOT NULL,
    leader_name TEXT NOT NULL,
    vice_leader_name TEXT NOT NULL,
    photo_url TEXT,
    vision TEXT,
    mission TEXT
  );

  CREATE TABLE IF NOT EXISTS voters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nis TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    class_name TEXT NOT NULL,
    token_hash TEXT NOT NULL,
    token_encrypted TEXT,
    has_voted INTEGER DEFAULT 0,
    voted_at DATETIME
  );

  CREATE INDEX IF NOT EXISTS idx_voters_nis ON voters(nis);
  CREATE INDEX IF NOT EXISTS idx_voters_class ON voters(class_name);
  CREATE INDEX IF NOT EXISTS idx_voters_has_voted ON voters(has_voted);

  -- Tabel Suara (Anonim - tidak ada voter_id untuk menjaga asas Rahasia)
  CREATE TABLE IF NOT EXISTS votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    candidate_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (candidate_id) REFERENCES candidates(id)
  );
  CREATE INDEX IF NOT EXISTS idx_votes_candidate_id ON votes(candidate_id);
`);

// Migrasi aman untuk database lama yang belum memiliki kolom token_encrypted
const voterCols = db.prepare('PRAGMA table_info(voters)').all();
if (!voterCols.some((c) => c.name === 'token_encrypted')) {
  db.exec('ALTER TABLE voters ADD COLUMN token_encrypted TEXT');
}

// Default settings jika belum ada
const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
insertSetting.run('election_status', 'BERLANGSUNG');
insertSetting.run('election_title', 'Pemilihan Ketua & Wakil Ketua OSIS');
insertSetting.run('school_name', 'SMA Negeri 1 Nusantara');
insertSetting.run('election_period', 'Masa Bakti 2026/2027');

// Prepared statements yang sering dipakai (reuse untuk performa maksimal)
export const statements = {
  getVoterByNis: db.prepare('SELECT id, nis, name, class_name, token_hash, has_voted, voted_at FROM voters WHERE nis = ?'),
  getVoterById: db.prepare('SELECT id, nis, name, class_name, has_voted, voted_at FROM voters WHERE id = ?'),
  markVoterVoted: db.prepare(
    'UPDATE voters SET has_voted = 1, voted_at = CURRENT_TIMESTAMP WHERE id = ? AND has_voted = 0'
  ),
  insertVote: db.prepare('INSERT INTO votes (candidate_id) VALUES (?)'),
  getCandidateById: db.prepare('SELECT id, order_number, leader_name, vice_leader_name, photo_url, vision, mission FROM candidates WHERE id = ?'),
  getAllCandidates: db.prepare('SELECT id, order_number, leader_name, vice_leader_name, photo_url, vision, mission FROM candidates ORDER BY order_number ASC'),
  getAllSettings: db.prepare('SELECT key, value FROM settings'),
  upsertSetting: db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
  getAdminByUsername: db.prepare('SELECT id, username, password_hash FROM admins WHERE username = ?')
};

/**
 * Transaksi atomik voting:
 * Mencegah double-voting & race condition dengan single transaction better-sqlite3.
 */
export const castVoteTransaction = db.transaction((voterId, candidateId) => {
  const candidate = statements.getCandidateById.get(candidateId);
  if (!candidate) {
    const err = new Error('Kandidat tidak ditemukan');
    err.statusCode = 404;
    throw err;
  }

  const result = statements.markVoterVoted.run(voterId);
  if (result.changes === 0) {
    const err = new Error('Anda sudah menggunakan hak suara sebelumnya');
    err.statusCode = 409;
    throw err;
  }

  statements.insertVote.run(candidateId);
  return true;
});
