import React from 'react';
import { toRoman } from '../utils/exportMedia.js';

export default function ConfirmVoteModal({ candidate, submitting, onCancel, onConfirm }) {
  if (!candidate) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/65 p-4 backdrop-blur-[1px]"
      onClick={() => !submitting && onCancel()}
    >
      <div
        className="w-full max-w-md rounded-2xl border-2 border-gold-300 bg-parchment-50 p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="roman-seal mx-auto flex h-16 w-16 items-center justify-center rounded-full font-serif text-2xl font-bold text-gold-300">
          {toRoman(candidate.order_number)}
        </div>
        <h2 className="mt-4 font-serif text-2xl font-bold text-ink-900">Konfirmasi Pilihan</h2>
        <p className="mt-1.5 text-sm text-ink-500">
          Anda akan memberikan hak suara untuk pasangan calon:
        </p>
        <div className="mt-4 rounded-xl border border-gold-300 bg-white px-4 py-3.5">
          <div className="font-serif text-lg font-bold text-ink-900">{candidate.leader_name}</div>
          <div className="text-sm text-ink-700">&amp; {candidate.vice_leader_name}</div>
        </div>
        <p className="mt-3 text-xs font-medium text-crimson-700">
          Perhatian: Pilihan bersifat rahasia dan tidak dapat diubah setelah dikirim.
        </p>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="flex-1 rounded-xl border border-parchment-300 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 hover:bg-parchment-100 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="flex-1 rounded-xl bg-crimson-700 px-4 py-2.5 text-sm font-bold text-parchment-50 shadow-sm hover:bg-crimson-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Mengirim...' : 'Ya, Kirim Suara'}
          </button>
        </div>
      </div>
    </div>
  );
}
