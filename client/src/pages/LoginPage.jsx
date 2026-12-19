import React, { useEffect, useState } from 'react';
import { apiFetch, setAdminSession, setVoterSession } from '../api.js';

const STATUS_BADGE = {
  BELUM_MULAI: { label: 'Belum Dimulai', cls: 'bg-gold-100 text-gold-700 border-gold-300' },
  BERLANGSUNG: { label: 'Sesi Berlangsung', cls: 'bg-crimson-50 text-crimson-700 border-crimson-500/30' },
  SELESAI: { label: 'Pemilihan Selesai', cls: 'bg-parchment-200 text-ink-700 border-parchment-300' }
};

export default function LoginPage({
  initialRole = 'voter',
  electionStatus,
  onVoterLoginSuccess,
  onAdminLoginSuccess,
  onRoleChange,
  onBackHome
}) {
  const [role, setRole] = useState(initialRole); // 'voter' | 'admin'
  const [nis, setNis] = useState('');
  const [token, setToken] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  const statusKey = electionStatus?.status || 'BELUM_MULAI';
  const badge = STATUS_BADGE[statusKey] || STATUS_BADGE.BELUM_MULAI;

  function switchRole(nextRole) {
    if (loading) return;
    setRole(nextRole);
    setError('');
    onRoleChange?.(nextRole);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      if (role === 'voter') {
        const data = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: { nis: nis.trim(), token: token.trim().toUpperCase() }
        });
        setVoterSession(data.token, data.voter);
        onVoterLoginSuccess({ token: data.token, voter: data.voter });
      } else {
        const data = await apiFetch('/api/admin/login', {
          method: 'POST',
          body: { username: username.trim(), password }
        });
        setAdminSession(data.token, data.admin);
        onAdminLoginSuccess({ token: data.token, admin: data.admin });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        {/* Header klasik Latin */}
        <div className="mb-6 text-center">
          <div className="roman-seal mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full font-serif text-2xl font-bold tracking-wider text-gold-300">
            P
          </div>
          <p className="font-serif text-xs font-semibold uppercase tracking-[0.28em] text-gold-700">
            Vox Populi • Luber Jurdil
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-bold tracking-tight text-ink-900">
            {electionStatus?.title || 'Pilketos'}
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            {electionStatus?.school_name || 'Sistem Pemilihan Ketua OSIS Digital'}
            {electionStatus?.period ? ` • ${electionStatus.period}` : ''}
          </p>
          <div className="mt-3 flex justify-center">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badge.cls}`}>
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
        </div>

        {/* Kartu Login Tunggal dengan Tab Role */}
        <div className="overflow-hidden rounded-2xl border border-parchment-300 bg-parchment-50 shadow-[0_12px_40px_rgba(31,25,22,0.08)]">
          {/* Garis aksen atas crimson + emas */}
          <div className="h-1.5 w-full bg-gradient-to-r from-crimson-800 via-gold-500 to-crimson-800" />

          <div className="p-6 sm:p-7">
            {/* Switcher Role */}
            <div className="grid grid-cols-2 rounded-xl border border-parchment-200 bg-parchment-100 p-1">
              <button
                type="button"
                onClick={() => switchRole('voter')}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  role === 'voter'
                    ? 'bg-crimson-700 text-parchment-50 shadow-sm'
                    : 'text-ink-500 hover:text-ink-900'
                }`}
              >
                Pemilih
              </button>
              <button
                type="button"
                onClick={() => switchRole('admin')}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  role === 'admin'
                    ? 'bg-crimson-700 text-parchment-50 shadow-sm'
                    : 'text-ink-500 hover:text-ink-900'
                }`}
              >
                Panitia / Admin
              </button>
            </div>

            <div className="mt-5">
              <h2 className="font-serif text-xl font-bold text-ink-900">
                {role === 'voter' ? 'Masuk ke Bilik Suara' : 'Akses Panel Panitia'}
              </h2>
              <p className="mt-0.5 text-xs text-ink-500">
                {role === 'voter'
                  ? 'Masukkan NIS/NIP dan Token sekali pakai dari kartu pemilih Anda.'
                  : 'Kelola sesi pemilihan, data pemilih, pasangan calon, dan live count.'}
              </p>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-crimson-500/30 bg-crimson-50 px-4 py-3 text-sm font-medium text-crimson-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {role === 'voter' ? (
                <>
                  <div>
                    <label htmlFor="nis" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-700">
                      NIS / NIP
                    </label>
                    <input
                      id="nis"
                      type="text"
                      inputMode="numeric"
                      required
                      autoComplete="username"
                      placeholder="Contoh: 2026001"
                      value={nis}
                      onChange={(e) => setNis(e.target.value)}
                      className="w-full rounded-xl border border-parchment-300 bg-white px-4 py-2.5 text-sm text-ink-900 outline-none transition focus:border-crimson-600 focus:ring-2 focus:ring-crimson-600/15"
                    />
                  </div>

                  <div>
                    <label htmlFor="token" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-700">
                      Token Pemilih
                    </label>
                    <input
                      id="token"
                      type="text"
                      required
                      autoComplete="off"
                      placeholder="Contoh: PLKT01"
                      value={token}
                      onChange={(e) => setToken(e.target.value.toUpperCase())}
                      className="w-full rounded-xl border border-parchment-300 bg-white px-4 py-2.5 font-mono text-sm uppercase tracking-[0.2em] text-ink-900 outline-none transition focus:border-crimson-600 focus:ring-2 focus:ring-crimson-600/15"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label htmlFor="admin-username" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-700">
                      Username Admin
                    </label>
                    <input
                      id="admin-username"
                      type="text"
                      required
                      autoComplete="username"
                      placeholder="admin"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full rounded-xl border border-parchment-300 bg-white px-4 py-2.5 text-sm text-ink-900 outline-none transition focus:border-crimson-600 focus:ring-2 focus:ring-crimson-600/15"
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-password" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-700">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="admin-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-parchment-300 bg-white px-4 py-2.5 pr-11 text-sm text-ink-900 outline-none transition focus:border-crimson-600 focus:ring-2 focus:ring-crimson-600/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-ink-500 transition hover:text-crimson-700"
                      >
                        {showPassword ? (
                          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                            <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        ) : (
                          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-crimson-700 px-4 py-3 text-sm font-bold tracking-wide text-parchment-50 shadow-sm transition hover:bg-crimson-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? 'Memverifikasi...'
                  : role === 'voter'
                    ? 'Masuk Bilik Suara'
                    : 'Masuk Dashboard Panitia'}
              </button>
            </form>

            <div className="ornament-line my-5" />

            <p className="text-center text-xs leading-relaxed text-ink-500">
              {role === 'voter' ? (
                <>
                  <span className="font-serif font-semibold italic text-crimson-700">Asas Rahasia:</span>{' '}
                  Suara Anda disimpan secara anonim dan tidak dikaitkan dengan NIS/NIP.
                </>
              ) : (
                <>
                  <span className="font-serif font-semibold italic text-crimson-700">Consilium:</span>{' '}
                  Halaman ini dilindungi autentikasi khusus panitia pemilihan.
                </>
              )}
            </p>
          </div>
        </div>

        {onBackHome && (
          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={onBackHome}
              className="text-xs font-semibold text-ink-500 underline-offset-4 transition hover:text-crimson-700 hover:underline"
            >
              ← Kembali ke Beranda
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
