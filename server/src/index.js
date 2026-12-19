import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import compress from '@fastify/compress';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';

import { config } from './config.js';
import { db } from './db.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

const fastify = Fastify({
  logger: config.nodeEnv === 'production' ? { level: 'warn' } : { level: 'info' },
  trustProxy: true
});

// Plugins minimal untuk performa tinggi
await fastify.register(cors, {
  origin: true,
  credentials: true
});

await fastify.register(compress, {
  global: true,
  threshold: 1024
});

await fastify.register(rateLimit, {
  global: false
});

await fastify.register(jwt, {
  secret: config.jwtSecret
});

await fastify.register(multipart, {
  limits: {
    fileSize: 2 * 1024 * 1024 // Maks 2MB untuk CSV import; foto dibatasi 512KB di handler
  }
});

// Decorator autentikasi stateless (JWT — tanpa query DB/session di RAM)
fastify.decorate('authenticateVoter', async function (request, reply) {
  try {
    await request.jwtVerify();
    if (request.user?.role !== 'voter') {
      return reply.code(403).send({ error: 'Akses ditolak.' });
    }
  } catch {
    return reply.code(401).send({ error: 'Sesi login tidak valid atau sudah berakhir.' });
  }
});

fastify.decorate('authenticateAdmin', async function (request, reply) {
  try {
    await request.jwtVerify();
    if (request.user?.role !== 'admin') {
      return reply.code(403).send({ error: 'Akses khusus panitia/admin.' });
    }
  } catch {
    return reply.code(401).send({ error: 'Silakan login sebagai admin terlebih dahulu.' });
  }
});

// Health check
fastify.get('/api/health', async () => ({
  status: 'ok',
  uptime: Math.floor(process.uptime()),
  timestamp: new Date().toISOString()
}));

// Static files: foto kandidat dengan aggressive Cache-Control sesuai PRD
await fastify.register(fastifyStatic, {
  root: config.uploadsDir,
  prefix: '/uploads/',
  decorateReply: false,
  maxAge: '30d',
  immutable: true,
  setHeaders(res) {
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
  }
});

// API routes
await fastify.register(publicRoutes);
await fastify.register(adminRoutes);

// Serve static bundle frontend (React Vite) jika sudah dibuild
if (fs.existsSync(config.clientDistDir)) {
  await fastify.register(fastifyStatic, {
    root: config.clientDistDir,
    prefix: '/',
    decorateReply: true,
    setHeaders(res, filePath) {
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else {
        res.setHeader('Cache-Control', 'no-cache');
      }
    }
  });

  fastify.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/') || request.url.startsWith('/uploads/')) {
      return reply.code(404).send({ error: 'Endpoint tidak ditemukan.' });
    }
    return reply.sendFile('index.html');
  });
}

// Graceful shutdown
const closeGracefully = async () => {
  const forceExit = setTimeout(() => {
    db.close();
    process.exit(0);
  }, 2000);
  forceExit.unref?.();
  try {
    fastify.server.closeAllConnections?.();
    await fastify.close();
  } finally {
    db.close();
    process.exit(0);
  }
};

process.on('SIGINT', closeGracefully);
process.on('SIGTERM', closeGracefully);

try {
  await fastify.listen({ port: config.port, host: config.host });
  console.log(`\n🚀 Pilketos server berjalan di http://localhost:${config.port}`);
  console.log(`   SQLite WAL mode aktif: ${config.dbPath}\n`);
} catch (err) {
  fastify.log.error(err);
  process.exit(1);
}
