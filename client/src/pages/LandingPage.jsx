import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { toRoman } from '../utils/exportMedia.js';

const STATUS_BADGE = {
  BELUM_MULAI: { label: 'Belum Dimulai', cls: 'bg-gold-100 text-gold-700 border-gold-300' },
  BERLANGSUNG: { label: 'Sesi Berlangsung', cls: 'bg-crimson-50 text-crimson-700 border-crimson-500/30' },
  SELESAI: { label: 'Pemilihan Selesai', cls: 'bg-parchment-200 text-ink-700 border-parchment-300' }
};

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export default function LandingPage({ electionStatus, isLoggedIn, onGoLogin, onGoDashboard }) {
  const [candidates, setCandidates] = useState([]);

  useEffect(() => {
    let active = true;
    apiFetch('/api/candidates')
      .then((data) => {
        if (active) setCandidates(data.candidates || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const statusKey = electionStatus?.status || 'BELUM_MULAI';
  const badge = STATUS_BADGE[statusKey] || STATUS_BADGE.BELUM_MULAI;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-parchment-300 bg-parchment-50/95 backdrop-blur">
        <div className="h-1 w-full bg-gradient-to-r from-crimson-800 via-gold-500 to-crimson-800" />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="roman-seal flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-serif text-lg font-bold text-gold-300">
              P
            </div>
            <div className="leading-tight">
              <div className="font-serif text-lg font-bold text-ink-900">Pilketos</div>
              <div className="text-[11px] font-medium text-ink-500">
                {electionStatus?.school_name || 'Pemilihan Ketua OSIS Digital'}
              </div>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-medium text-ink-700 md:flex">
            <a href="#paslon" className="hover:text-crimson-700 transition">Pasangan Calon</a>
            <a href="#tata-cara" className="hover:text-crimson-700 transition">Tata Cara</a>
            <a href="#prinsip" className="hover:text-crimson-700 transition">Prinsip</a>
          </nav>

          <div className="flex items-center gap-2">
            {isLoggedIn ? (
              <button
                type="button"
                onClick={onGoDashboard}
                className="rounded-xl bg-crimson-700 px-4 py-2 text-xs font-bold text-parchment-50 shadow-sm transition hover:bg-crimson-800 sm:text-sm"
              >
                Buka Dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onGoLogin('admin')}
                  className="hidden rounded-xl border border-parchment-300 bg-white px-3.5 py-2 text-xs font-semibold text-ink-700 transition hover:bg-parchment-100 sm:inline-flex"
                >
                  Panel Panitia
                </button>
                <button
                  type="button"
                  onClick={() => onGoLogin('voter')}
                  className="rounded-xl bg-crimson-700 px-4 py-2 text-xs font-bold text-parchment-50 shadow-sm transition hover:bg-crimson-800 sm:text-sm"
                >
                  Masuk / Login
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 text-center sm:px-6 sm:pt-20">
          <div className="flex justify-center">
            <span className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold ${badge.cls}`}>
              <span
                className={`h-2 w-2 rounded-full ${
                  statusKey === 'BERLANGSUNG'
                    ? 'animate-pulse bg-crimson-600'
                    : statusKey === 'BELUM_MULAI'
                      ? 'bg-gold-600'
                      : 'bg-ink-400'
                }`}
              />
              {badge.label}
            </span>
          </div>

          <p className="mt-6 font-serif text-xs font-bold uppercase tracking-[0.32em] text-gold-700 sm:text-sm">
            Vox Populi, Vox Dei • Luber Jurdil
          </p>

          <h1 className="mx-auto mt-3 max-w-3xl font-serif text-4xl font-bold leading-tight tracking-tight text-ink-900 sm:text-5xl lg:text-6xl">
            {electionStatus?.title || 'Pemilihan Ketua & Wakil Ketua OSIS'}
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-500 sm:text-lg">
            Gunakan hak suara Anda secara <strong className="text-ink-800">cepat, aman, dan rahasia</strong> untuk memilih pemimpin terbaik{' '}
            <span className="font-medium text-ink-700">{electionStatus?.school_name || 'sekolah kita'}</span>
            {electionStatus?.period ? ` pada ${electionStatus.period}` : ''}.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {isLoggedIn ? (
              <button
                type="button"
                onClick={onGoDashboard}
                className="rounded-xl bg-crimson-700 px-7 py-3.5 text-sm font-bold text-parchment-50 shadow-md transition hover:bg-crimson-800 active:scale-[0.99]"
              >
                Lanjutkan ke Dashboard →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onGoLogin('voter')}
                className="rounded-xl bg-crimson-700 px-7 py-3.5 text-sm font-bold text-parchment-50 shadow-md transition hover:bg-crimson-800 active:scale-[0.99]"
              >
                Masuk Bilik Suara
              </button>
            )}
            <a
              href="#paslon"
              className="rounded-xl border border-gold-500 bg-parchment-50 px-6 py-3.5 text-sm font-bold text-ink-800 transition hover:bg-gold-100"
            >
              Lihat Pasangan Calon
            </a>
          </div>

          <div className="ornament-line mx-auto mt-14 max-w-xl" />
        </section>

        {/* Preview Pasangan Calon */}
        <section id="paslon" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="mb-8 text-center">
            <p className="font-serif text-xs font-bold uppercase tracking-[0.26em] text-gold-700">
              Candidati
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-ink-900">
              Daftar Pasangan Calon
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              Kenali calon ketua dan wakil ketua OSIS sebelum memasuki bilik suara.
            </p>
          </div>

          {candidates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-parchment-300 bg-parchment-50 p-10 text-center text-sm text-ink-500">
              Daftar pasangan calon akan segera dipublikasikan oleh panitia.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {candidates.map((c) => (
                <div
                  key={c.id}
                  className="overflow-hidden rounded-2xl border border-parchment-300 bg-parchment-50 shadow-sm transition hover:border-gold-500/70 hover:shadow-md"
                >
                  <div className="relative aspect-[4/3] w-full bg-gradient-to-br from-parchment-200 via-parchment-100 to-gold-100">
                    {c.photo_url ? (
                      <img
                        src={c.photo_url}
                        alt={`Paslon ${c.order_number}`}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center gap-3">
                        <div className="roman-seal flex h-16 w-16 items-center justify-center rounded-full font-serif text-lg font-bold text-gold-300">
                          {initials(c.leader_name)}
                        </div>
                        <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold-300 bg-ink-800 font-serif text-base font-bold text-parchment-100">
                          {initials(c.vice_leader_name)}
                        </div>
                      </div>
                    )}
                    <div className="absolute left-3 top-3 flex h-10 min-w-[2.5rem] items-center justify-center rounded-xl border border-gold-300/70 bg-crimson-700 px-2 font-serif text-lg font-bold text-gold-300 shadow">
                      {toRoman(c.order_number)}
                    </div>
                  </div>
                  <div className="p-5">
                    <div className="font-serif text-[11px] font-bold uppercase tracking-[0.2em] text-gold-700">
                      Nomor Urut {c.order_number}
                    </div>
                    <h3 className="mt-1 font-serif text-xl font-bold text-ink-900">{c.leader_name}</h3>
                    <p className="text-sm font-medium text-ink-500">&amp; {c.vice_leader_name}</p>
                    {c.vision && (
                      <p className="mt-3 line-clamp-3 text-sm italic leading-relaxed text-ink-700/85">
                        “{c.vision}”
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Tata Cara Memilih */}
        <section id="tata-cara" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="rounded-3xl border border-parchment-300 bg-parchment-50 p-7 shadow-sm sm:p-10">
            <div className="mb-8 text-center">
              <p className="font-serif text-xs font-bold uppercase tracking-[0.26em] text-gold-700">
                Ordo Suffragii
              </p>
              <h2 className="mt-1 font-serif text-3xl font-bold text-ink-900">
                Tata Cara Memilih
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { num: 'I', title: 'Siapkan Token', desc: 'Gunakan NIS/NIP dan Token sekali pakai dari panitia pemilihan.' },
                { num: 'II', title: 'Masuk Bilik Suara', desc: 'Buka halaman login dan verifikasi identitas Anda.' },
                { num: 'III', title: 'Pilih Paslon', desc: 'Pelajari visi & misi kandidat, lalu kirim 1 pilihan terbaik Anda.' },
                { num: 'IV', title: 'Simpan Bukti', desc: 'Unduh bukti telah memilih dalam format JPG atau PDF.' }
              ].map((step) => (
                <div key={step.num} className="rounded-2xl border border-parchment-200 bg-white p-5">
                  <div className="roman-seal flex h-10 w-10 items-center justify-center rounded-full font-serif text-sm font-bold text-gold-300">
                    {step.num}
                  </div>
                  <h3 className="mt-4 font-serif text-lg font-bold text-ink-900">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Prinsip Pemilihan */}
        <section id="prinsip" className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
          <div className="rounded-3xl bg-ink-900 px-6 py-10 text-center text-parchment-100 sm:px-10">
            <p className="font-serif text-xs font-bold uppercase tracking-[0.28em] text-gold-300">
              Integritas &amp; Transparansi
            </p>
            <h2 className="mt-1.5 font-serif text-3xl font-bold text-parchment-50">
              Asas Luber Jurdil
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-parchment-300">
              Tabel data pemilih dan perolehan suara dipisahkan secara penuh agar tidak seorang pun dapat melacak pilihan Anda.
            </p>
            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {['Langsung', 'Umum', 'Bebas', 'Rahasia', 'Jujur', 'Adil'].map((p) => (
                <div
                  key={p}
                  className="rounded-xl border border-gold-300/30 bg-ink-800 px-3 py-3 font-serif text-base font-bold text-gold-300"
                >
                  {p}
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-parchment-300 bg-parchment-50 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-ink-500 sm:px-6">
          <div>
            © {new Date().getFullYear()} <strong className="text-ink-800">{electionStatus?.school_name || 'Pilketos'}</strong> •{' '}
            <span className="font-serif italic">Pro Bono Scholae</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onGoLogin('voter')}
              className="font-semibold text-ink-700 hover:text-crimson-700"
            >
              Login Pemilih
            </button>
            <button
              type="button"
              onClick={() => onGoLogin('admin')}
              className="font-semibold text-ink-700 hover:text-crimson-700"
            >
              Login Panitia
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
