import React from 'react';
import { toRoman } from '../utils/exportMedia.js';

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export default function CandidateCard({ candidate, onViewVision, onSelectVote, disabled }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-parchment-300 bg-parchment-50 shadow-sm transition hover:-translate-y-0.5 hover:border-gold-500/70 hover:shadow-md">
      <div className="relative aspect-[4/3] w-full bg-gradient-to-br from-parchment-200 via-parchment-100 to-gold-100">
        {candidate.photo_url ? (
          <img
            src={candidate.photo_url}
            alt={`Paslon ${candidate.order_number} - ${candidate.leader_name} & ${candidate.vice_leader_name}`}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center gap-3 px-4">
            <div className="roman-seal flex h-16 w-16 items-center justify-center rounded-full font-serif text-lg font-bold text-gold-300">
              {initials(candidate.leader_name)}
            </div>
            <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold-300 bg-ink-800 font-serif text-base font-bold text-parchment-100 shadow">
              {initials(candidate.vice_leader_name)}
            </div>
          </div>
        )}
        <div className="absolute left-3 top-3 flex h-10 min-w-[2.5rem] items-center justify-center rounded-xl border border-gold-300/70 bg-crimson-700 px-2 font-serif text-lg font-bold text-gold-300 shadow-md">
          {toRoman(candidate.order_number)}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="font-serif text-[11px] font-bold uppercase tracking-[0.22em] text-gold-700">
          Paslon Nomor {candidate.order_number}
        </div>
        <h3 className="mt-1 font-serif text-xl font-bold leading-snug text-ink-900">
          {candidate.leader_name}
        </h3>
        <p className="text-sm font-medium text-ink-500">
          &amp; {candidate.vice_leader_name}
        </p>

        {candidate.vision && (
          <p className="mt-3 line-clamp-2 text-sm italic text-ink-700/80">
            “{candidate.vision}”
          </p>
        )}

        <div className="mt-auto grid grid-cols-2 gap-2.5 pt-5">
          <button
            type="button"
            onClick={() => onViewVision(candidate)}
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2.5 text-sm font-semibold text-ink-700 transition hover:bg-parchment-100 active:scale-[0.99]"
          >
            Visi &amp; Misi
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectVote(candidate)}
            className="rounded-xl bg-crimson-700 px-3 py-2.5 text-sm font-bold text-parchment-50 shadow-sm transition hover:bg-crimson-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Pilih #{candidate.order_number}
          </button>
        </div>
      </div>
    </div>
  );
}
