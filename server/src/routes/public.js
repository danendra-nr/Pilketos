import { statements, castVoteTransaction } from '../db.js';
import { verifyVoterToken } from '../auth.js';
import { getCandidatesJsonCached, getSettingsCached } from '../cache.js';

export default async function publicRoutes(fastify) {
  // Status pemilihan publik (di-cache di RAM)
  fastify.get('/api/status', async () => {
    const settings = getSettingsCached();
    return {
      status: settings.election_status || 'BELUM_MULAI',
      title: settings.election_title || 'Pemilihan Ketua & Wakil Ketua OSIS',
      school_name: settings.school_name || 'Sekolah',
      period: settings.election_period || ''
    };
  });

  // Daftar kandidat (pre-serialized JSON di RAM, nol query SQLite saat spike)
  fastify.get('/api/candidates', async (request, reply) => {
    return reply
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60')
      .send(getCandidatesJsonCached());
  });

  // Login pemilih menggunakan NIS/NIP dan Token unik
  // Dilindungi rate limiting ketat untuk mencegah brute-force token
  fastify.post(
    '/api/auth/login',
    {
      config: {
        rateLimit: {
          max: 30,
          timeWindow: '1 minute'
        }
      },
      schema: {
        body: {
          type: 'object',
          required: ['nis', 'token'],
          properties: {
            nis: { type: 'string', minLength: 1, maxLength: 50 },
            token: { type: 'string', minLength: 3, maxLength: 32 }
          }
        }
      }
    },
    async (request, reply) => {
      const settings = getSettingsCached();
      const status = settings.election_status || 'BELUM_MULAI';

      const nis = String(request.body.nis).trim();
      const token = String(request.body.token).trim().toUpperCase();

      const voter = statements.getVoterByNis.get(nis);
      if (!voter || !verifyVoterToken(token, voter.token_hash)) {
        return reply.code(401).send({
          error: 'NIS/NIP atau Token tidak valid. Periksa kembali kartu pemilih Anda.'
        });
      }

      if (voter.has_voted === 1) {
        return reply.code(403).send({
          error: 'Token ini sudah digunakan untuk memilih.',
          has_voted: true,
          voted_at: voter.voted_at
        });
      }

      if (status === 'BELUM_MULAI') {
        return reply.code(403).send({
          error: 'Sesi pemilihan belum dibuka oleh panitia.'
        });
      }

      if (status === 'SELESAI') {
        return reply.code(403).send({
          error: 'Sesi pemilihan telah berakhir.'
        });
      }

      const jwt = fastify.jwt.sign(
        {
          sub: voter.id,
          role: 'voter',
          nis: voter.nis,
          name: voter.name,
          class_name: voter.class_name
        },
        { expiresIn: '2h' }
      );

      return {
        token: jwt,
        voter: {
          id: voter.id,
          nis: voter.nis,
          name: voter.name,
          class_name: voter.class_name,
          has_voted: Boolean(voter.has_voted)
        }
      };
    }
  );

  // Kirim suara (atomik & anonim)
  fastify.post(
    '/api/vote',
    {
      preHandler: [fastify.authenticateVoter],
      schema: {
        body: {
          type: 'object',
          required: ['candidate_id'],
          properties: {
            candidate_id: { type: 'integer', minimum: 1 }
          }
        }
      }
    },
    async (request, reply) => {
      const settings = getSettingsCached();
      if ((settings.election_status || 'BELUM_MULAI') !== 'BERLANGSUNG') {
        return reply.code(403).send({
          error: 'Sesi pemilihan sedang tidak berlangsung.'
        });
      }

      const voterId = request.user.sub;
      const candidateId = request.body.candidate_id;

      try {
        castVoteTransaction(voterId, candidateId);
        return {
          success: true,
          message: 'Terima kasih! Suara Anda berhasil dicatat secara rahasia.',
          voted_at: new Date().toISOString()
        };
      } catch (err) {
        const code = err.statusCode || 500;
        return reply.code(code).send({
          error: code === 500 ? 'Terjadi kesalahan saat menyimpan suara.' : err.message
        });
      }
    }
  );
}
