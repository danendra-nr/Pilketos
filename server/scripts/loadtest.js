/**
 * Script Pengujian Beban (Load Testing) sederhana tanpa dependensi eksternal.
 * Menguji:
 *  1. Read Spike: permintaan serentak ke GET /api/candidates
 *  2. Write Spike: simulasi voting serentak / race-condition test
 *
 * Cara pakai:
 *   BASE_URL=http://localhost:3000 node scripts/loadtest.js
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const CONCURRENCY = Number(process.env.CONCURRENCY || 200);
const TOTAL_REQUESTS = Number(process.env.TOTAL_REQUESTS || 1000);

async function runReadSpike() {
  console.log(`\n🔥 [1/2] Read Spike: ${TOTAL_REQUESTS} request ke GET /api/candidates (concurrency: ${CONCURRENCY})`);
  const latencies = [];
  let ok = 0;
  let fail = 0;
  let nextIdx = 0;
  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const i = nextIdx++;
      if (i >= TOTAL_REQUESTS) break;
      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE_URL}/api/candidates`);
        await res.arrayBuffer();
        const dt = performance.now() - t0;
        latencies.push(dt);
        if (res.ok) ok++;
        else fail++;
      } catch {
        fail++;
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const elapsed = (performance.now() - startedAt) / 1000;
  latencies.sort((a, b) => a - b);

  const avg = latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1);
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const rps = ok / (elapsed || 1);

  console.log(`   Selesai dalam ${elapsed.toFixed(2)}s | OK: ${ok} | Gagal: ${fail}`);
  console.log(`   Throughput: ${rps.toFixed(0)} req/s | Avg: ${avg.toFixed(1)}ms | P95: ${p95.toFixed(1)}ms`);
}

async function runDoubleVoteRaceTest() {
  const testNis = process.env.TEST_NIS || '2026010';
  const testToken = process.env.TEST_TOKEN || 'PLKT10';

  console.log(`\n🛡️ [2/2] Race Condition / Anti Double-Voting Test (NIS: ${testNis})`);
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nis: testNis, token: testToken })
  });

  if (!loginRes.ok) {
    const body = await loginRes.json().catch(() => ({}));
    console.log(`   Dilewati (login gagal / sudah memilih): ${body.error || loginRes.status}`);
    return;
  }

  const { token } = await loginRes.json();
  const candidatesRes = await fetch(`${BASE_URL}/api/candidates`);
  const { candidates } = await candidatesRes.json();
  if (!candidates?.length) {
    console.log('   Tidak ada kandidat tersedia.');
    return;
  }

  // Kirim 20 request POST /api/vote secara bersamaan dari token yang sama
  const parallel = 20;
  const responses = await Promise.all(
    Array.from({ length: parallel }, () =>
      fetch(`${BASE_URL}/api/vote`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ candidate_id: candidates[0].id })
      })
    )
  );

  const statuses = {};
  for (const r of responses) {
    statuses[r.status] = (statuses[r.status] || 0) + 1;
  }
  console.log(`   Hasil ${parallel} request bersamaan:`, statuses);
  if (statuses[200] === 1 && statuses[409] === parallel - 1) {
    console.log('   ✅ LULUS: Tepat 1 suara diterima, sisanya ditolak dengan 409 Conflict.');
  } else {
    console.log('   ⚠️ PERHATIAN: Periksa distribusi status di atas!');
  }
}

await runReadSpike();
await runDoubleVoteRaceTest();
