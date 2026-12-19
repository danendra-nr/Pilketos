import React, { useMemo, useState } from 'react';
import { downloadReceiptJpg } from '../utils/exportMedia.js';
import { downloadReceiptPdf } from '../utils/exportDocs.js';
import { IconCheck, IconFileText, IconImage } from '../components/Icons.jsx';

function makeReceiptCode(voter, votedAt) {
  const base = `${voter?.nis || '000'}-${votedAt || Date.now()}`;
  let hash = 2166136261;
  for (let i = 0; i < base.length; i++) {
    hash ^= base.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `PLKT-${(hash >>> 0).toString(16).toUpperCase().slice(0, 8)}`;
}

export default function ThankYouPage({ info, electionStatus, onDone }) {
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const timeLabel = info?.voted_at
    ? new Date(info.voted_at).toLocaleString('id-ID', {
        dateStyle: 'long',
        timeStyle: 'medium'
      })
    : '-';

  const receiptCode = useMemo(
    () => makeReceiptCode(info?.voter, info?.voted_at),
    [info?.voter, info?.voted_at]
  );

  function handleDownloadJpg() {
    downloadReceiptJpg({
      voter: info?.voter,
      votedAt: info?.voted_at,
      schoolName: electionStatus?.school_name,
      title: electionStatus?.title,
      period: electionStatus?.period,
      receiptCode
    });
  }

  async function handleDownloadPdf() {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await downloadReceiptPdf({
        voter: info?.voter,
        votedAt: info?.voted_at,
        schoolName: electionStatus?.school_name,
        title: electionStatus?.title,
        period: electionStatus?.period,
        receiptCode
      });
    } finally {
      setDownloadingPdf(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border-2 border-gold-300 bg-parchment-50 shadow-[0_14px_44px_rgba(31,25,22,0.1)]">
        {/* Header crimson klasik */}
        <div className="bg-crimson-700 px-6 py-6 text-center text-parchment-50">
          <p className="font-serif text-[11px] font-semibold uppercase tracking-[0.28em] text-gold-300">
            Testimonium Suffragii
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight sm:text-3xl">
            Terima Kasih Telah Memilih
          </h1>
          <p className="mt-1 text-xs text-crimson-100">
            {electionStatus?.school_name || 'Pilketos'}
            {electionStatus?.period ? ` • ${electionStatus.period}` : ''}
          </p>
        </div>

        <div className="p-6 sm:p-7">
          <div className="mx-auto -mt-12 mb-4 flex h-16 w-16 items-center justify-center rounded-full border-4 border-parchment-50 bg-crimson-700 text-gold-300 shadow-md">
            <IconCheck className="h-8 w-8" />
          </div>

          <p className="text-center text-sm text-ink-700">
            Suara Anda telah berhasil dicatat secara <strong>aman, sah, dan rahasia</strong>.
            Simpan bukti pemilihan di bawah ini bila diperlukan.
          </p>

          {/* Kartu detail bukti memilih */}
          <div className="mt-5 space-y-2.5 rounded-xl border border-parchment-300 bg-white p-4 text-sm">
            <div className="flex items-center justify-between gap-3 border-b border-parchment-100 pb-2">
              <span className="text-xs font-medium uppercase tracking-wider text-ink-500">Nama Pemilih</span>
              <span className="text-right font-semibold text-ink-900">{info?.voter?.name || '-'}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-parchment-100 pb-2">
              <span className="text-xs font-medium uppercase tracking-wider text-ink-500">NIS / NIP</span>
              <span className="font-mono font-semibold text-ink-900">{info?.voter?.nis || '-'}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-parchment-100 pb-2">
              <span className="text-xs font-medium uppercase tracking-wider text-ink-500">Kelas</span>
              <span className="font-semibold text-ink-900">{info?.voter?.class_name || '-'}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-parchment-100 pb-2">
              <span className="text-xs font-medium uppercase tracking-wider text-ink-500">Waktu Tercatat</span>
              <span className="text-right text-xs font-semibold text-ink-900">{timeLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-parchment-100 pb-2">
              <span className="text-xs font-medium uppercase tracking-wider text-ink-500">Kode Bukti</span>
              <span className="font-mono text-xs font-bold text-crimson-700">{receiptCode}</span>
            </div>
            <div className="flex items-center justify-between gap-3 pt-0.5">
              <span className="text-xs font-medium uppercase tracking-wider text-ink-500">Status</span>
              <span className="rounded-full border border-gold-300 bg-gold-100 px-2.5 py-0.5 text-xs font-bold text-crimson-700">
                Hak Suara Terpakai
              </span>
            </div>
          </div>

          <p className="mt-4 text-center font-serif text-xs italic text-ink-500">
            “Vox Populi, Vox Dei” — Pilihan Anda tidak tercatat pada identitas pemilih.
          </p>

          {/* Tombol aksi */}
          <div className="mt-6 space-y-2.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleDownloadJpg}
                className="flex items-center justify-center gap-2 rounded-xl bg-crimson-700 px-4 py-2.5 text-sm font-bold text-parchment-50 shadow-sm transition hover:bg-crimson-800 active:scale-[0.99]"
              >
                <IconImage className="h-4 w-4" />
                Unduh Bukti (JPG)
              </button>
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={handleDownloadPdf}
                className="flex items-center justify-center gap-2 rounded-xl border border-gold-500 bg-gold-100 px-4 py-2.5 text-sm font-bold text-gold-700 transition hover:bg-gold-300/40 active:scale-[0.99] disabled:opacity-60"
              >
                <IconFileText className="h-4 w-4" />
                {downloadingPdf ? 'Membuat PDF...' : 'Unduh Bukti (PDF)'}
              </button>
            </div>

            <button
              type="button"
              onClick={onDone}
              className="w-full rounded-xl border border-parchment-300 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 transition hover:bg-parchment-100"
            >
              Selesai &amp; Kembali ke Beranda
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
