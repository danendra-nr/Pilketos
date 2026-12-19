import crypto from 'node:crypto';
import { config } from './config.js';

const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Tanpa karakter ambigu (0/O, 1/I)

/**
 * Generate token login acak 6 karakter yang mudah dibaca & diketik siswa.
 */
export function generateVoterToken(length = 6) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += TOKEN_ALPHABET[bytes[i] % TOKEN_ALPHABET.length];
  }
  return out;
}

/**
 * Hash token pemilih menggunakan HMAC-SHA256 deterministik + pepper.
 * Sangat cepat untuk menangani lonjakan 500-1500 login bersamaan di server 1 vCPU
 * tanpa membebani CPU seperti bcrypt/scrypt per request, namun tetap tidak menyimpan token plaintext.
 */
export function hashVoterToken(token) {
  return crypto
    .createHmac('sha256', config.tokenPepper)
    .update(String(token).trim().toUpperCase())
    .digest('hex');
}

/**
 * Timing-safe comparison untuk token hash.
 */
export function verifyVoterToken(token, storedHash) {
  const computed = Buffer.from(hashVoterToken(token), 'hex');
  const stored = Buffer.from(String(storedHash || ''), 'hex');
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

/**
 * Key AES-256-GCM diturunkan dari TOKEN_PEPPER untuk enkripsi token yang hanya bisa
 * didekripsi oleh endpoint khusus admin (tidak pernah disimpan plaintext di SQLite).
 */
const TOKEN_ENC_KEY = crypto.createHash('sha256').update(`pilketos-aes:${config.tokenPepper}`).digest();

export function encryptVoterToken(token) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', TOKEN_ENC_KEY, iv);
  const plain = String(token).trim().toUpperCase();
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptVoterToken(payload) {
  if (!payload || typeof payload !== 'string') return '';
  const parts = payload.split(':');
  if (parts.length !== 3) return '';
  try {
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const encrypted = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', TOKEN_ENC_KEY, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

/**
 * Hash password admin menggunakan scrypt + random salt.
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Verifikasi password admin menggunakan scrypt + timingSafeEqual.
 */
export function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const key = Buffer.from(keyHex, 'hex');
  if (derived.length !== key.length) return false;
  return crypto.timingSafeEqual(derived, key);
}
