import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';
import { hashPassword, hashVoterToken, encryptVoterToken } from './auth.js';
import { config } from './config.js';
import { invalidateCandidatesCache, invalidateStatsCache } from './cache.js';

console.log('🌱 Menjalankan seed database Pilketos...');

// 1. Seed Admin default
const existingAdmin = db.prepare('SELECT id FROM admins WHERE username = ?').get(config.defaultAdminUsername);
if (!existingAdmin) {
  db.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)').run(
    config.defaultAdminUsername,
    hashPassword(config.defaultAdminPassword)
  );
  console.log(`✅ Admin dibuat -> username: ${config.defaultAdminUsername} | password: ${config.defaultAdminPassword}`);
} else {
  console.log(`ℹ️ Admin "${config.defaultAdminUsername}" sudah ada.`);
}

// 2. Seed Kandidat / Paslon contoh (hanya jika belum ada)
const candidateCount = db.prepare('SELECT COUNT(*) AS count FROM candidates').get().count;
if (candidateCount === 0) {
  const insertCandidate = db.prepare(`
    INSERT INTO candidates (order_number, leader_name, vice_leader_name, photo_url, vision, mission)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const sampleCandidates = [
    {
      order_number: 1,
      leader_name: 'Nadia Putri Pratama',
      vice_leader_name: 'Raka Mahendra',
      photo_url: '',
      vision:
        'Mewujudkan OSIS yang inklusif, inovatif, dan berdampak nyata bagi prestasi akademik maupun non-akademik seluruh siswa.',
      mission:
        '1. Menghidupkan kembali ruang aspirasi siswa berbasis digital yang transparan.\n2. Mengadakan festival teknologi, seni, dan olahraga antar kelas setiap semester.\n3. Memperkuat program literasi dan kelompok belajar sebaya.\n4. Mendorong kolaborasi aktif antar ekstrakurikuler.'
    },
    {
      order_number: 2,
      leader_name: 'Dimas Arya Saputra',
      vice_leader_name: 'Alya Rahmawati',
      photo_url: '',
      vision:
        'Menjadikan sekolah sebagai lingkungan belajar yang berkarakter, peduli lingkungan, dan siap menghadapi tantangan masa depan.',
      mission:
        '1. Menginisiasi gerakan sekolah hijau (kurangi plastik sekali pakai & bank sampah kelas).\n2. Meningkatkan kualitas mading digital dan media sosial OSIS.\n3. Membuka pelatihan kepemimpinan dan public speaking rutin.\n4. Menjalin kemitraan dengan alumni untuk program mentoring karier.'
    },
    {
      order_number: 3,
      leader_name: 'Farhan Hidayat',
      vice_leader_name: 'Salsa Bila Khairunnisa',
      photo_url: '',
      vision:
        'Membangun solidaritas siswa yang solid, kreatif, dan menjunjung tinggi nilai sportivitas serta gotong royong.',
      mission:
        '1. Mengoptimalkan kegiatan bakti sosial dan kepedulian siswa.\n2. Menyelenggarakan liga e-sports, futsal, dan debat pelajar yang sportif.\n3. Memastikan setiap program kerja OSIS memiliki laporan keuangan terbuka.\n4. Menyediakan kotak saran anonim untuk kenyamanan warga sekolah.'
    }
  ];

  const tx = db.transaction(() => {
    for (const c of sampleCandidates) {
      insertCandidate.run(c.order_number, c.leader_name, c.vice_leader_name, c.photo_url, c.vision, c.mission);
    }
  });
  tx();
  invalidateCandidatesCache();
  console.log('✅ 3 pasangan calon contoh berhasil ditambahkan.');
} else {
  console.log(`ℹ️ Sudah ada ${candidateCount} kandidat di database.`);
}

// 3. Seed Pemilih contoh (dengan token tetap yang mudah diuji)
const voterCount = db.prepare('SELECT COUNT(*) AS count FROM voters').get().count;
if (voterCount === 0) {
  const sampleVoters = [
    { nis: '2026001', name: 'Budi Santoso', class_name: 'X-A', token: 'PLKT01' },
    { nis: '2026002', name: 'Citra Lestari', class_name: 'X-A', token: 'PLKT02' },
    { nis: '2026003', name: 'Eko Prasetyo', class_name: 'X-B', token: 'PLKT03' },
    { nis: '2026004', name: 'Fina Amalia', class_name: 'X-B', token: 'PLKT04' },
    { nis: '2026005', name: 'Gilang Ramadhan', class_name: 'XI-IPA-1', token: 'PLKT05' },
    { nis: '2026006', name: 'Hana Safitri', class_name: 'XI-IPA-1', token: 'PLKT06' },
    { nis: '2026007', name: 'Ilham Kurniawan', class_name: 'XI-IPS-1', token: 'PLKT07' },
    { nis: '2026008', name: 'Jihan Nabila', class_name: 'XI-IPS-1', token: 'PLKT08' },
    { nis: '2026009', name: 'Kevin Wijaya', class_name: 'XII-IPA-1', token: 'PLKT09' },
    { nis: '2026010', name: 'Larasati Dewi', class_name: 'XII-IPS-1', token: 'PLKT10' }
  ];

  const insertVoter = db.prepare(
    'INSERT INTO voters (nis, name, class_name, token_hash, token_encrypted) VALUES (?, ?, ?, ?, ?)'
  );
  const tx = db.transaction(() => {
    for (const v of sampleVoters) {
      insertVoter.run(v.nis, v.name, v.class_name, hashVoterToken(v.token), encryptVoterToken(v.token));
    }
  });
  tx();

  // Simpan daftar token contoh ke file lokal untuk kemudahan pengujian
  const tokenFile = path.join(config.serverRoot, 'data', 'sample-tokens.csv');
  const csv = ['nis,nama,kelas,token', ...sampleVoters.map((v) => `${v.nis},${v.name},${v.class_name},${v.token}`)].join(
    '\n'
  );
  fs.writeFileSync(tokenFile, csv, 'utf8');
  invalidateStatsCache();
  console.log(`✅ 10 pemilih contoh dibuat. Token tersimpan di: ${tokenFile}`);
  console.log('   Contoh login pemilih -> NIS: 2026001 | Token: PLKT01');
} else {
  console.log(`ℹ️ Sudah ada ${voterCount} pemilih di database.`);
}

db.close();
console.log('✨ Seed selesai.');
