import { db, statements } from './db.js';
import { config } from './config.js';

/**
 * In-memory cache untuk mengurangi query ke SQLite saat traffic spike.
 * - candidates: tidak punya TTL, di-invalidate saat admin mengubah data paslon.
 * - settings: tidak punya TTL, di-invalidate saat admin mengubah pengaturan sesi.
 * - stats: TTL 3-5 detik (config.statsCacheTtlMs) untuk halaman Live Count / Quick Count.
 */
let cachedCandidates = null;
let cachedCandidatesJson = null;
let cachedSettings = null;
let cachedStats = null;
let cachedStatsExpiresAt = 0;

export function getCandidatesCached() {
  if (cachedCandidates === null) {
    cachedCandidates = statements.getAllCandidates.all();
    cachedCandidatesJson = JSON.stringify({ candidates: cachedCandidates });
  }
  return cachedCandidates;
}

export function getCandidatesJsonCached() {
  if (cachedCandidatesJson === null) {
    getCandidatesCached();
  }
  return cachedCandidatesJson;
}

export function invalidateCandidatesCache() {
  cachedCandidates = null;
  cachedCandidatesJson = null;
  invalidateStatsCache();
}

export function getSettingsCached() {
  if (cachedSettings === null) {
    const rows = statements.getAllSettings.all();
    const map = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }
    cachedSettings = map;
  }
  return cachedSettings;
}

export function invalidateSettingsCache() {
  cachedSettings = null;
}

export function getStatsCached(force = false) {
  const now = Date.now();
  if (!force && cachedStats !== null && now < cachedStatsExpiresAt) {
    return cachedStats;
  }

  const totalVoters = db.prepare('SELECT COUNT(*) AS count FROM voters').get().count;
  const totalVoted = db.prepare('SELECT COUNT(*) AS count FROM voters WHERE has_voted = 1').get().count;
  const totalVotesCast = db.prepare('SELECT COUNT(*) AS count FROM votes').get().count;

  const candidateRows = db
    .prepare(
      `SELECT
        c.id,
        c.order_number,
        c.leader_name,
        c.vice_leader_name,
        c.photo_url,
        COUNT(v.id) AS votes
      FROM candidates c
      LEFT JOIN votes v ON v.candidate_id = c.id
      GROUP BY c.id
      ORDER BY c.order_number ASC`
    )
    .all();

  const classRows = db
    .prepare(
      `SELECT
        class_name,
        COUNT(*) AS total,
        SUM(CASE WHEN has_voted = 1 THEN 1 ELSE 0 END) AS voted
      FROM voters
      GROUP BY class_name
      ORDER BY class_name ASC`
    )
    .all();

  const turnoutPercent = totalVoters > 0 ? Number(((totalVoted / totalVoters) * 100).toFixed(2)) : 0;

  const results = candidateRows.map((c) => ({
    id: c.id,
    order_number: c.order_number,
    leader_name: c.leader_name,
    vice_leader_name: c.vice_leader_name,
    photo_url: c.photo_url,
    votes: c.votes,
    percentage: totalVotesCast > 0 ? Number(((c.votes / totalVotesCast) * 100).toFixed(2)) : 0
  }));

  const participationByClass = classRows.map((row) => ({
    class_name: row.class_name,
    total: row.total,
    voted: row.voted || 0,
    remaining: row.total - (row.voted || 0),
    percentage: row.total > 0 ? Number((((row.voted || 0) / row.total) * 100).toFixed(2)) : 0
  }));

  cachedStats = {
    updated_at: new Date().toISOString(),
    cache_ttl_ms: config.statsCacheTtlMs,
    settings: getSettingsCached(),
    summary: {
      total_voters: totalVoters,
      total_voted: totalVoted,
      total_remaining: Math.max(0, totalVoters - totalVoted),
      total_votes_cast: totalVotesCast,
      turnout_percent: turnoutPercent
    },
    results,
    participation_by_class: participationByClass
  };

  cachedStatsExpiresAt = now + config.statsCacheTtlMs;
  return cachedStats;
}

export function invalidateStatsCache() {
  cachedStats = null;
  cachedStatsExpiresAt = 0;
}
