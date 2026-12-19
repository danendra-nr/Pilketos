import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import CandidateCard from '../components/CandidateCard.jsx';
import VisionModal from '../components/VisionModal.jsx';
import ConfirmVoteModal from '../components/ConfirmVoteModal.jsx';

export default function BallotPage({ session, electionStatus, onVoteSuccess, onLogout }) {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [visionCandidate, setVisionCandidate] = useState(null);
  const [confirmCandidate, setConfirmCandidate] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch('/api/candidates')
      .then((data) => {
        if (active) setCandidates(data.candidates || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleConfirmVote() {
    if (!confirmCandidate || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await apiFetch('/api/vote', {
        method: 'POST',
        token: session.token,
        body: { candidate_id: confirmCandidate.id }
      });
      onVoteSuccess({
        voted_at: res.voted_at,
        voter: session.voter
      });
    } catch (err) {
      setError(err.message);
      setConfirmCandidate(null);
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-30 border-b border-parchment-300 bg-parchment-50/95 backdrop-blur">
        <div className="h-1 w-full bg-gradient-to-r from-crimson-800 via-gold-500 to-crimson-800" />
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="font-serif text-[10px] font-bold uppercase tracking-[0.26em] text-gold-700">
              Bilik Suara • Suffragium
            </p>
            <h1 className="truncate font-serif text-lg font-bold text-ink-900 sm:text-xl">
              {electionStatus?.title || 'Pilketos'}
            </h1>
            <p className="truncate text-xs text-ink-500">
              Pemilih: <span className="font-semibold text-ink-800">{session.voter.name}</span> ({session.voter.class_name})
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            disabled={submitting}
            className="shrink-0 rounded-xl border border-parchment-300 bg-white px-3.5 py-2 text-xs font-semibold text-ink-700 hover:bg-parchment-100 disabled:opacity-50"
          >
            Keluar
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6">
        <div className="mb-6 rounded-2xl border border-gold-300 bg-gold-100/70 px-5 py-4">
          <p className="text-sm text-ink-800">
            Pelajari <strong>Visi &amp; Misi</strong> setiap pasangan calon, lalu tekan tombol{' '}
            <strong className="text-crimson-700">Pilih</strong> untuk memberikan 1 suara terbaik Anda secara rahasia.
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-crimson-500/30 bg-crimson-50 px-4 py-3 text-sm font-medium text-crimson-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl border border-parchment-200 bg-parchment-50" />
            ))}
          </div>
        ) : candidates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-parchment-300 bg-parchment-50 p-10 text-center text-sm text-ink-500">
            Belum ada data pasangan calon yang dipublikasikan panitia.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {candidates.map((c) => (
              <CandidateCard
                key={c.id}
                candidate={c}
                disabled={submitting}
                onViewVision={setVisionCandidate}
                onSelectVote={setConfirmCandidate}
              />
            ))}
          </div>
        )}
      </main>

      <VisionModal
        candidate={visionCandidate}
        disabled={submitting}
        onClose={() => setVisionCandidate(null)}
        onSelectVote={setConfirmCandidate}
      />

      <ConfirmVoteModal
        candidate={confirmCandidate}
        submitting={submitting}
        onCancel={() => setConfirmCandidate(null)}
        onConfirm={handleConfirmVote}
      />
    </div>
  );
}
