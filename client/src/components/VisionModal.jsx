import React from 'react';
import { toRoman } from '../utils/exportMedia.js';
import { IconClose } from './Icons.jsx';

export default function VisionModal({ candidate, onClose, onSelectVote, disabled }) {
  if (!candidate) return null;

  const missionLines = String(candidate.mission || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-gold-300 bg-parchment-50 p-6 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-full border border-gold-300 bg-gold-100 px-3 py-0.5 font-serif text-xs font-bold uppercase tracking-wider text-crimson-700">
              Paslon {toRoman(candidate.order_number)} (#{candidate.order_number})
            </span>
            <h2 className="mt-2 font-serif text-2xl font-bold text-ink-900">{candidate.leader_name}</h2>
            <p className="text-sm font-medium text-ink-500">Wakil: {candidate.vice_leader_name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-400 hover:bg-parchment-200 hover:text-ink-900"
            aria-label="Tutup"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>

        <div className="ornament-line my-4" />

        <div className="space-y-4">
          <div className="rounded-xl border border-parchment-200 bg-white p-4">
            <h3 className="font-serif text-xs font-bold uppercase tracking-[0.2em] text-crimson-700">Visi</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-800">
              {candidate.vision || 'Belum ada deskripsi visi.'}
            </p>
          </div>

          <div className="rounded-xl border border-parchment-200 bg-white p-4">
            <h3 className="font-serif text-xs font-bold uppercase tracking-[0.2em] text-crimson-700">Misi</h3>
            {missionLines.length > 0 ? (
              <ul className="mt-1.5 space-y-1.5 text-sm leading-relaxed text-ink-800">
                {missionLines.map((line, idx) => (
                  <li key={idx}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-sm text-ink-500">Belum ada deskripsi misi.</p>
            )}
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-parchment-300 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 hover:bg-parchment-100"
          >
            Kembali
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onClose();
              onSelectVote(candidate);
            }}
            className="flex-1 rounded-xl bg-crimson-700 px-4 py-2.5 text-sm font-bold text-parchment-50 hover:bg-crimson-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Pilih Paslon #{candidate.order_number}
          </button>
        </div>
      </div>
    </div>
  );
}
