import React from 'react';
import { toRoman } from '../utils/exportMedia.js';

const BAR_COLORS = [
  'bg-crimson-700',
  'bg-gold-500',
  'bg-ink-800',
  'bg-crimson-500',
  'bg-amber-700',
  'bg-rose-800'
];

export default function LiveCountChart({ results = [] }) {
  if (results.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-parchment-300 p-8 text-center text-sm text-ink-500">
        Belum ada pasangan calon terdaftar.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {results.map((r, idx) => {
        const barColor = BAR_COLORS[idx % BAR_COLORS.length];
        return (
          <div key={r.id} className="space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <div className="font-semibold text-ink-900">
                <span className="mr-2 inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-md bg-ink-900 px-1.5 font-serif text-xs font-bold text-gold-300">
                  {toRoman(r.order_number)}
                </span>
                <span className="font-serif text-base font-bold">{r.leader_name}</span>{' '}
                <span className="font-normal text-ink-500">&amp; {r.vice_leader_name}</span>
              </div>
              <div className="font-bold tabular-nums text-ink-900">
                {r.votes.toLocaleString('id-ID')} suara{' '}
                <span className="font-medium text-ink-500">({r.percentage.toFixed(1)}%)</span>
              </div>
            </div>
            <div className="h-5 w-full overflow-hidden rounded-full border border-parchment-200 bg-parchment-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                style={{ width: `${Math.min(100, Math.max(0, r.percentage))}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
