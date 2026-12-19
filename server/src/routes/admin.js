import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db, statements } from '../db.js';
import {
  generateVoterToken,
  hashVoterToken,
  encryptVoterToken,
  decryptVoterToken,
  verifyPassword
} from '../auth.js';
import {
  getStatsCached,
  getSettingsCached,
  invalidateCandidatesCache,
  invalidateSettingsCache,
  invalidateStatsCache
} from '../cache.js';
import { config } from '../config.js';

const ALLOWED_IMAGE_EXT = new Set(['.webp', '.jpg', '.jpeg', '.png']);
const ALLOWED_STATUS = new Set(['BELUM_MULAI', 'BERLANGSUNG', 'SELESAI']);

function deleteLocalUpload(photoUrl) {
  if (!photoUrl || typeof photoUrl !== 'string' || !photoUrl.startsWith('/uploads/')) {
    return false;
  }
  const filename = path.basename(photoUrl);
  if (!filename || filename === '.' || filename === '..') return false;
  const targetPath = path.join(config.uploadsDir, filename);
  if (!targetPath.startsWith(config.uploadsDir + path.sep)) return false;
  try {
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
      return true;
    }
  } catch {
    // Abaikan jika file sudah tidak ada / gagal dihapus
  }
  return false;
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',' || ch === ';') {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current.trim());
  return result;
}

export default async function adminRoutes(fastify) {
  // Login Admin / Panitia
  fastify.post(
    '/api/admin/login',
    {
      config: {
        rateLimit: {
          max: 15,
          timeWindow: '1 minute'
        }
      },
      schema: {
        body: {
          type: 'object',
          required: ['username', 'password'],
          properties: {
            username: { type: 'string', minLength: 1, maxLength: 64 },
            password: { type: 'string', minLength: 1, maxLength: 128 }
          }
        }
      }
    },
    async (request, reply) => {
      const username = String(request.body.username).trim();
      const password = String(request.body.password);

      const admin = statements.getAdminByUsername.get(username);
      if (!admin || !verifyPassword(password, admin.password_hash)) {
        return reply.code(401).send({ error: 'Username atau password admin salah.' });
      }

      const token = fastify.jwt.sign(
        {
          sub: admin.id,
          role: 'admin',
          username: admin.username
        },
        { expiresIn: '12h' }
      );

      return {
        token,
        admin: {
          id: admin.id,
          username: admin.username
        }
      };
    }
  );

  // Semua endpoint admin di bawah ini wajib autentikasi admin
  fastify.register(async function protectedAdmin(instance) {
    instance.addHook('preHandler', fastify.authenticateAdmin);

    // Statistik & Live Count (di-cache 3-5 detik di RAM)
    instance.get('/api/admin/stats', async (request) => {
      const force = request.query?.refresh === '1';
      return getStatsCached(force);
    });

    // Server-Sent Events (SSE) untuk Live Count real-time yang hemat memori
    instance.get('/api/admin/stats/stream', async (request, reply) => {
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });

      const sendStats = () => {
        try {
          const data = getStatsCached();
          reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
        } catch {
          // Abaikan error saat stream sudah tertutup
        }
      };

      sendStats();
      const interval = setInterval(sendStats, Math.max(3000, config.statsCacheTtlMs));

      request.raw.on('close', () => {
        clearInterval(interval);
      });

      return reply;
    });

    // Ambil pengaturan sistem
    instance.get('/api/admin/settings', async () => {
      return { settings: getSettingsCached() };
    });

    // Update pengaturan / kontrol sesi pemilihan
    instance.put(
      '/api/admin/settings',
      {
        schema: {
          body: {
            type: 'object',
            properties: {
              election_status: { type: 'string' },
              election_title: { type: 'string', maxLength: 120 },
              school_name: { type: 'string', maxLength: 120 },
              election_period: { type: 'string', maxLength: 80 }
            }
          }
        }
      },
      async (request, reply) => {
        const body = request.body || {};

        if (body.election_status !== undefined && !ALLOWED_STATUS.has(body.election_status)) {
          return reply.code(400).send({
            error: 'Status pemilihan harus salah satu dari: BELUM_MULAI, BERLANGSUNG, SELESAI'
          });
        }

        const updateTx = db.transaction((entries) => {
          for (const [k, v] of entries) {
            statements.upsertSetting.run(k, String(v).trim());
          }
        });

        const entries = [];
        for (const key of ['election_status', 'election_title', 'school_name', 'election_period']) {
          if (body[key] !== undefined) {
            entries.push([key, body[key]]);
          }
        }

        if (entries.length > 0) {
          updateTx(entries);
          invalidateSettingsCache();
          invalidateStatsCache();
        }

        return { settings: getSettingsCached() };
      }
    );

    // ===== CRUD KANDIDAT / PASLON =====
    instance.get('/api/admin/candidates', async () => {
      return { candidates: statements.getAllCandidates.all() };
    });

    instance.post(
      '/api/admin/candidates',
      {
        schema: {
          body: {
            type: 'object',
            required: ['order_number', 'leader_name', 'vice_leader_name'],
            properties: {
              order_number: { type: 'integer', minimum: 1, maximum: 99 },
              leader_name: { type: 'string', minLength: 1, maxLength: 120 },
              vice_leader_name: { type: 'string', minLength: 1, maxLength: 120 },
              photo_url: { type: 'string', maxLength: 500 },
              vision: { type: 'string', maxLength: 2000 },
              mission: { type: 'string', maxLength: 4000 }
            }
          }
        }
      },
      async (request, reply) => {
        const { order_number, leader_name, vice_leader_name, photo_url = '', vision = '', mission = '' } =
          request.body;
        try {
          const info = db
            .prepare(
              `INSERT INTO candidates (order_number, leader_name, vice_leader_name, photo_url, vision, mission)
               VALUES (?, ?, ?, ?, ?, ?)`
            )
            .run(
              order_number,
              leader_name.trim(),
              vice_leader_name.trim(),
              photo_url.trim(),
              vision.trim(),
              mission.trim()
            );
          invalidateCandidatesCache();
          const candidate = statements.getCandidateById.get(info.lastInsertRowid);
          return reply.code(201).send({ candidate });
        } catch (err) {
          if (String(err.message).includes('UNIQUE')) {
            return reply.code(409).send({ error: `Nomor urut ${order_number} sudah digunakan.` });
          }
          throw err;
        }
      }
    );

    instance.put(
      '/api/admin/candidates/:id',
      {
        schema: {
          body: {
            type: 'object',
            properties: {
              order_number: { type: 'integer', minimum: 1, maximum: 99 },
              leader_name: { type: 'string', minLength: 1, maxLength: 120 },
              vice_leader_name: { type: 'string', minLength: 1, maxLength: 120 },
              photo_url: { type: 'string', maxLength: 500 },
              vision: { type: 'string', maxLength: 2000 },
              mission: { type: 'string', maxLength: 4000 }
            }
          }
        }
      },
      async (request, reply) => {
        const id = Number(request.params.id);
        const existing = statements.getCandidateById.get(id);
        if (!existing) {
          return reply.code(404).send({ error: 'Kandidat tidak ditemukan.' });
        }

        const merged = {
          order_number: request.body.order_number ?? existing.order_number,
          leader_name: (request.body.leader_name ?? existing.leader_name).trim(),
          vice_leader_name: (request.body.vice_leader_name ?? existing.vice_leader_name).trim(),
          photo_url: (request.body.photo_url ?? existing.photo_url ?? '').trim(),
          vision: (request.body.vision ?? existing.vision ?? '').trim(),
          mission: (request.body.mission ?? existing.mission ?? '').trim()
        };

        try {
          db.prepare(
            `UPDATE candidates
             SET order_number = ?, leader_name = ?, vice_leader_name = ?, photo_url = ?, vision = ?, mission = ?
             WHERE id = ?`
          ).run(
            merged.order_number,
            merged.leader_name,
            merged.vice_leader_name,
            merged.photo_url,
            merged.vision,
            merged.mission,
            id
          );
          if (existing.photo_url && existing.photo_url !== merged.photo_url) {
            deleteLocalUpload(existing.photo_url);
          }
          invalidateCandidatesCache();
          return { candidate: statements.getCandidateById.get(id) };
        } catch (err) {
          if (String(err.message).includes('UNIQUE')) {
            return reply.code(409).send({ error: `Nomor urut ${merged.order_number} sudah digunakan.` });
          }
          throw err;
        }
      }
    );

    instance.delete('/api/admin/candidates/:id', async (request, reply) => {
      const id = Number(request.params.id);
      const existing = statements.getCandidateById.get(id);
      if (!existing) {
        return reply.code(404).send({ error: 'Kandidat tidak ditemukan.' });
      }
      const voteCount = db.prepare('SELECT COUNT(*) AS count FROM votes WHERE candidate_id = ?').get(id).count;
      if (voteCount > 0) {
        return reply.code(409).send({
          error: 'Kandidat tidak dapat dihapus karena sudah memiliki suara masuk.'
        });
      }
      const info = db.prepare('DELETE FROM candidates WHERE id = ?').run(id);
      if (info.changes === 0) {
        return reply.code(404).send({ error: 'Kandidat tidak ditemukan.' });
      }
      if (existing.photo_url) {
        deleteLocalUpload(existing.photo_url);
      }
      invalidateCandidatesCache();
      return { success: true };
    });

    // Hapus semua paslon (beserta file foto & reset suara agar integritas foreign key tetap aman)
    instance.delete('/api/admin/candidates', async () => {
      const photos = db
        .prepare("SELECT photo_url FROM candidates WHERE photo_url IS NOT NULL AND photo_url != ''")
        .all()
        .map((r) => r.photo_url);

      const deleted = db.transaction(() => {
        const voteInfo = db.prepare('DELETE FROM votes').run();
        const candInfo = db.prepare('DELETE FROM candidates').run();
        db.prepare('UPDATE voters SET has_voted = 0, voted_at = NULL').run();
        return { candidates: candInfo.changes, votes: voteInfo.changes };
      })();

      for (const p of photos) {
        deleteLocalUpload(p);
      }
      invalidateCandidatesCache();
      return { success: true, deleted };
    });

    // Reset seluruh suara pemilihan (kembalikan semua pemilih ke status belum memilih)
    instance.post('/api/admin/votes/reset', async () => {
      const reset = db.transaction(() => {
        const voteInfo = db.prepare('DELETE FROM votes').run();
        const voterInfo = db.prepare('UPDATE voters SET has_voted = 0, voted_at = NULL').run();
        return { votes_deleted: voteInfo.changes, voters_reset: voterInfo.changes };
      })();
      invalidateStatsCache();
      return { success: true, ...reset };
    });

    // Upload foto kandidat (direkomendasikan .webp < 100KB sesuai PRD)
    instance.post('/api/admin/candidates/upload', async (request, reply) => {
      const file = await request.file();
      if (!file) {
        return reply.code(400).send({ error: 'File gambar tidak ditemukan.' });
      }

      const ext = path.extname(file.filename || '').toLowerCase();
      if (!ALLOWED_IMAGE_EXT.has(ext)) {
        return reply.code(400).send({
          error: 'Format file tidak didukung. Gunakan .webp (direkomendasikan), .jpg, atau .png.'
        });
      }

      const chunks = [];
      let totalSize = 0;
      for await (const chunk of file.file) {
        totalSize += chunk.length;
        if (totalSize > config.maxUploadBytes) {
          return reply.code(413).send({
            error: 'Ukuran file terlalu besar (maksimal 512KB). Kompresi ke .webp < 100KB sangat disarankan.'
          });
        }
        chunks.push(chunk);
      }

      const buffer = Buffer.concat(chunks);
      const filename = `paslon-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      const targetPath = path.join(config.uploadsDir, filename);
      fs.writeFileSync(targetPath, buffer);

      const warning =
        totalSize > config.maxPhotoSizeBytes || ext !== '.webp'
          ? 'Tips PRD: gunakan format .webp dengan ukuran < 100KB untuk performa maksimal saat traffic spike.'
          : null;

      return {
        photo_url: `/uploads/${filename}`,
        size_bytes: totalSize,
        warning
      };
    });

    // Hapus file foto kandidat dari disk (dan kosongkan photo_url di DB jika terpakai)
    instance.delete('/api/admin/candidates/upload', async (request, reply) => {
      const photoUrl = String(request.body?.photo_url || request.query?.photo_url || '').trim();
      if (!photoUrl) {
        return reply.code(400).send({ error: 'photo_url wajib diisi.' });
      }
      if (!photoUrl.startsWith('/uploads/')) {
        return reply.code(400).send({ error: 'Path foto tidak valid.' });
      }

      const fileDeleted = deleteLocalUpload(photoUrl);
      const dbUpdate = db
        .prepare("UPDATE candidates SET photo_url = '' WHERE photo_url = ?")
        .run(photoUrl);
      if (dbUpdate.changes > 0) {
        invalidateCandidatesCache();
      }

      return {
        success: true,
        file_deleted: fileDeleted,
        candidates_updated: dbUpdate.changes
      };
    });

    // ===== MANAJEMEN PEMILIH =====
    instance.get('/api/admin/voters', async (request) => {
      const search = String(request.query?.search || '').trim();
      const className = String(request.query?.class_name || '').trim();
      const status = String(request.query?.status || '').trim(); // voted | unvoted
      const page = Math.max(1, Number(request.query?.page || 1));
      const limit = Math.min(200, Math.max(10, Number(request.query?.limit || 50)));
      const offset = (page - 1) * limit;

      const conditions = [];
      const params = [];

      if (search) {
        conditions.push('(nis LIKE ? OR name LIKE ?)');
        params.push(`%${search}%`, `%${search}%`);
      }
      if (className) {
        conditions.push('class_name = ?');
        params.push(className);
      }
      if (status === 'voted') {
        conditions.push('has_voted = 1');
      } else if (status === 'unvoted') {
        conditions.push('has_voted = 0');
      }

      const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const total = db.prepare(`SELECT COUNT(*) AS count FROM voters ${whereSql}`).get(...params).count;
      const rows = db
        .prepare(
          `SELECT id, nis, name, class_name, has_voted, voted_at
           FROM voters
           ${whereSql}
           ORDER BY class_name ASC, name ASC
           LIMIT ? OFFSET ?`
        )
        .all(...params, limit, offset);

      const classes = db
        .prepare('SELECT DISTINCT class_name FROM voters ORDER BY class_name ASC')
        .all()
        .map((r) => r.class_name);

      return {
        voters: rows,
        classes,
        pagination: {
          page,
          limit,
          total,
          total_pages: Math.ceil(total / limit) || 1
        }
      };
    });

    // Ambil semua data pemilih beserta token (terdekripsi khusus admin) untuk Download / Bagikan kapan saja
    instance.get('/api/admin/voters/tokens', async (request) => {
      const className = String(request.query?.class_name || '').trim();
      const status = String(request.query?.status || '').trim(); // voted | unvoted | all

      const conditions = [];
      const params = [];
      if (className) {
        conditions.push('class_name = ?');
        params.push(className);
      }
      if (status === 'voted') {
        conditions.push('has_voted = 1');
      } else if (status === 'unvoted') {
        conditions.push('has_voted = 0');
      }

      const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const rows = db
        .prepare(
          `SELECT id, nis, name, class_name, token_encrypted, has_voted
           FROM voters
           ${whereSql}
           ORDER BY class_name ASC, name ASC`
        )
        .all(...params);

      let missingCount = 0;
      const tokens = rows.map((r) => {
        const plain = decryptVoterToken(r.token_encrypted);
        if (!plain) missingCount++;
        return {
          id: r.id,
          nis: r.nis,
          name: r.name,
          class_name: r.class_name,
          has_voted: Boolean(r.has_voted),
          token: plain || '(perlu reset)'
        };
      });

      return {
        count: tokens.length,
        missing_count: missingCount,
        tokens
      };
    });

    // Edit data pemilih (NIS/NIP, nama, kelas)
    instance.put(
      '/api/admin/voters/:id',
      {
        schema: {
          body: {
            type: 'object',
            properties: {
              nis: { type: 'string', minLength: 1, maxLength: 50 },
              name: { type: 'string', minLength: 1, maxLength: 120 },
              class_name: { type: 'string', minLength: 1, maxLength: 50 }
            }
          }
        }
      },
      async (request, reply) => {
        const id = Number(request.params.id);
        const existing = statements.getVoterById.get(id);
        if (!existing) {
          return reply.code(404).send({ error: 'Pemilih tidak ditemukan.' });
        }

        const nis = (request.body.nis ?? existing.nis).trim();
        const name = (request.body.name ?? existing.name).trim();
        const className = (request.body.class_name ?? existing.class_name).trim();

        if (!nis || !name || !className) {
          return reply.code(400).send({ error: 'NIS/NIP, nama, dan kelas wajib diisi.' });
        }

        try {
          db.prepare('UPDATE voters SET nis = ?, name = ?, class_name = ? WHERE id = ?').run(
            nis,
            name,
            className,
            id
          );
          invalidateStatsCache();
          return { voter: statements.getVoterById.get(id) };
        } catch (err) {
          if (String(err.message).includes('UNIQUE')) {
            return reply.code(409).send({ error: `NIS/NIP ${nis} sudah digunakan pemilih lain.` });
          }
          throw err;
        }
      }
    );

    // Tambah 1 pemilih & generate token otomatis
    instance.post(
      '/api/admin/voters',
      {
        schema: {
          body: {
            type: 'object',
            required: ['nis', 'name', 'class_name'],
            properties: {
              nis: { type: 'string', minLength: 1, maxLength: 50 },
              name: { type: 'string', minLength: 1, maxLength: 120 },
              class_name: { type: 'string', minLength: 1, maxLength: 50 },
              token: { type: 'string', maxLength: 32 }
            }
          }
        }
      },
      async (request, reply) => {
        const nis = request.body.nis.trim();
        const name = request.body.name.trim();
        const className = request.body.class_name.trim();
        const plainToken = request.body.token?.trim()
          ? request.body.token.trim().toUpperCase()
          : generateVoterToken(6);

        try {
          const info = db
            .prepare(
              'INSERT INTO voters (nis, name, class_name, token_hash, token_encrypted) VALUES (?, ?, ?, ?, ?)'
            )
            .run(nis, name, className, hashVoterToken(plainToken), encryptVoterToken(plainToken));
          invalidateStatsCache();
          return reply.code(201).send({
            voter: {
              id: info.lastInsertRowid,
              nis,
              name,
              class_name: className,
              has_voted: 0,
              token: plainToken
            }
          });
        } catch (err) {
          if (String(err.message).includes('UNIQUE')) {
            return reply.code(409).send({ error: `NIS/NIP ${nis} sudah terdaftar.` });
          }
          throw err;
        }
      }
    );

    // Import CSV pemilih & generate token massal
    // Mendukung multipart file CSV atau JSON body { csv: "..." }
    instance.post('/api/admin/voters/import', async (request, reply) => {
      let csvText = '';
      if (request.isMultipart()) {
        const file = await request.file();
        if (!file) {
          return reply.code(400).send({ error: 'File CSV tidak ditemukan.' });
        }
        csvText = (await file.toBuffer()).toString('utf8');
      } else {
        csvText = String(request.body?.csv || '');
      }

      const rawLines = csvText
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (rawLines.length === 0) {
        return reply.code(400).send({ error: 'Isi CSV kosong.' });
      }

      // Deteksi header
      let startIdx = 0;
      const firstCols = parseCsvLine(rawLines[0]).map((c) => c.toLowerCase());
      if (
        firstCols[0]?.includes('nis') ||
        firstCols[0]?.includes('nip') ||
        firstCols[1]?.includes('nama') ||
        firstCols[1]?.includes('name')
      ) {
        startIdx = 1;
      }

      const upsertStmt = db.prepare(`
        INSERT INTO voters (nis, name, class_name, token_hash, token_encrypted)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(nis) DO UPDATE SET
          name = excluded.name,
          class_name = excluded.class_name,
          token_hash = CASE WHEN voters.has_voted = 0 THEN excluded.token_hash ELSE voters.token_hash END,
          token_encrypted = CASE WHEN voters.has_voted = 0 THEN excluded.token_encrypted ELSE voters.token_encrypted END
      `);

      const issuedTokens = [];
      const errors = [];
      let importedCount = 0;

      const importTx = db.transaction(() => {
        for (let i = startIdx; i < rawLines.length; i++) {
          const cols = parseCsvLine(rawLines[i]);
          const nis = (cols[0] || '').trim();
          const name = (cols[1] || '').trim();
          const className = (cols[2] || '').trim();
          const providedToken = (cols[3] || '').trim().toUpperCase();

          if (!nis || !name || !className) {
            errors.push(`Baris ${i + 1}: kolom nis, nama, dan kelas wajib diisi.`);
            continue;
          }

          const token = providedToken || generateVoterToken(6);
          upsertStmt.run(nis, name, className, hashVoterToken(token), encryptVoterToken(token));
          issuedTokens.push({ nis, name, class_name: className, token });
          importedCount++;
        }
      });

      importTx();
      invalidateStatsCache();

      return {
        imported: importedCount,
        errors,
        tokens: issuedTokens
      };
    });

    // Generate ulang token 1 pemilih (hanya jika belum memilih)
    instance.post('/api/admin/voters/:id/regenerate-token', async (request, reply) => {
      const id = Number(request.params.id);
      const voter = statements.getVoterById.get(id);
      if (!voter) {
        return reply.code(404).send({ error: 'Pemilih tidak ditemukan.' });
      }
      if (voter.has_voted === 1) {
        return reply.code(409).send({ error: 'Token tidak dapat direset karena pemilih sudah memberikan suara.' });
      }
      const newToken = generateVoterToken(6);
      db.prepare('UPDATE voters SET token_hash = ?, token_encrypted = ? WHERE id = ?').run(
        hashVoterToken(newToken),
        encryptVoterToken(newToken),
        id
      );
      return {
        id: voter.id,
        nis: voter.nis,
        name: voter.name,
        class_name: voter.class_name,
        token: newToken
      };
    });

    // Generate ulang token massal untuk semua pemilih yang BELUM memilih
    instance.post('/api/admin/voters/regenerate-tokens-bulk', async () => {
      const unvoted = db
        .prepare('SELECT id, nis, name, class_name FROM voters WHERE has_voted = 0 ORDER BY class_name ASC, name ASC')
        .all();
      const updateStmt = db.prepare(
        'UPDATE voters SET token_hash = ?, token_encrypted = ? WHERE id = ? AND has_voted = 0'
      );
      const tokens = [];

      const tx = db.transaction(() => {
        for (const v of unvoted) {
          const newToken = generateVoterToken(6);
          updateStmt.run(hashVoterToken(newToken), encryptVoterToken(newToken), v.id);
          tokens.push({ nis: v.nis, name: v.name, class_name: v.class_name, token: newToken });
        }
      });

      tx();
      return {
        count: tokens.length,
        tokens
      };
    });

    // Hapus pemilih (hanya jika belum memilih)
    instance.delete('/api/admin/voters/:id', async (request, reply) => {
      const id = Number(request.params.id);
      const voter = statements.getVoterById.get(id);
      if (!voter) {
        return reply.code(404).send({ error: 'Pemilih tidak ditemukan.' });
      }
      if (voter.has_voted === 1) {
        return reply.code(409).send({ error: 'Pemilih tidak dapat dihapus karena sudah memberikan suara.' });
      }
      db.prepare('DELETE FROM voters WHERE id = ?').run(id);
      invalidateStatsCache();
      return { success: true };
    });

    // Hapus semua pemilih
    instance.delete('/api/admin/voters', async () => {
      const deleted = db.transaction(() => {
        const voterInfo = db.prepare('DELETE FROM voters').run();
        return voterInfo.changes;
      })();
      invalidateStatsCache();
      return { success: true, deleted };
    });

    // Ekspor laporan hasil pemilihan (CSV)
    instance.get('/api/admin/export/results.csv', async (request, reply) => {
      const stats = getStatsCached(true);
      const lines = [
        ['LAPORAN HASIL PEMILIHAN', stats.settings.election_title || 'Pilketos'].map(escapeCsvCell).join(','),
        ['SEKOLAH', stats.settings.school_name || ''].map(escapeCsvCell).join(','),
        ['WAKTU EKSPOR', stats.updated_at].map(escapeCsvCell).join(','),
        ['STATUS SESI', stats.settings.election_status || ''].map(escapeCsvCell).join(','),
        '',
        ['RINGKASAN PARTISIPASI'].join(','),
        ['Total Pemilih', stats.summary.total_voters].join(','),
        ['Sudah Memilih', stats.summary.total_voted].join(','),
        ['Belum Memilih', stats.summary.total_remaining].join(','),
        ['Persentase Partisipasi (%)', stats.summary.turnout_percent].join(','),
        '',
        ['No. Urut', 'Calon Ketua', 'Calon Wakil Ketua', 'Jumlah Suara', 'Persentase (%)'].join(',')
      ];

      for (const r of stats.results) {
        lines.push(
          [r.order_number, r.leader_name, r.vice_leader_name, r.votes, r.percentage]
            .map(escapeCsvCell)
            .join(',')
        );
      }

      lines.push('');
      lines.push(['PARTISIPASI PER KELAS'].join(','));
      lines.push(['Kelas', 'Total Pemilih', 'Sudah Memilih', 'Belum Memilih', 'Persentase (%)'].join(','));
      for (const c of stats.participation_by_class) {
        lines.push(
          [c.class_name, c.total, c.voted, c.remaining, c.percentage]
            .map(escapeCsvCell)
            .join(',')
        );
      }

      reply
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header('Content-Disposition', 'attachment; filename="hasil-pilketos.csv"')
        .send('\uFEFF' + lines.join('\r\n'));
    });
  });
}
