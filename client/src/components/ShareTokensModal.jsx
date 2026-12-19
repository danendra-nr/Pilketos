import React, { useMemo, useState } from 'react';
import { downloadTokenCardJpg, downloadTokenSheetJpg } from '../utils/exportMedia.js';
import { downloadTokensExcel, downloadTokensPdf } from '../utils/exportDocs.js';
import {
  IconCheck,
  IconClose,
  IconCopy,
  IconFileText,
  IconImage,
  IconLink,
  IconSend,
  IconSpreadsheet
} from './Icons.jsx';

export default function ShareTokensModal({ open, tokens = [], schoolName, title, onClose }) {
  const [format, setFormat] = useState('whatsapp'); // whatsapp | compact
  const [copied, setCopied] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [busy, setBusy] = useState(''); // 'excel' | 'pdf' | ''

  const loginUrl = `${window.location.origin}/login`;

  const classes = useMemo(() => {
    return Array.from(new Set(tokens.map((t) => t.class_name).filter(Boolean))).sort();
  }, [tokens]);

  const filtered = useMemo(() => {
    if (!classFilter) return tokens;
    return tokens.filter((t) => t.class_name === classFilter);
  }, [tokens, classFilter]);

  const shareText = useMemo(() => {
    if (filtered.length === 0) return '';
    if (format === 'compact') {
      return [
        `Daftar Token Pilketos — ${schoolName || 'Sekolah'}${classFilter ? ` (${classFilter})` : ''}`,
        `Login: ${loginUrl}`,
        '',
        ...filtered.map((t, i) => `${i + 1}. ${t.name} | ${t.class_name} | NIS: ${t.nis} | Token: ${t.token}`)
      ].join('\n');
    }
    return [
      `*KARTU AKSES PEMILIH — ${(title || 'PILKETOS').toUpperCase()}*`,
      `${schoolName || ''}${classFilter ? ` • Kelas ${classFilter}` : ''}`,
      `Link Bilik Suara: ${loginUrl}`,
      '────────────────────',
      ...filtered.map(
        (t) =>
          `• *${t.name}* (${t.class_name})\n  NIS/NIP: \`${t.nis}\`\n  Token  : *${t.token}*`
      ),
      '────────────────────',
      '_Gunakan token 1x pakai. Mohon jaga kerahasiaan token Anda._'
    ].join('\n');
  }, [filtered, format, schoolName, title, classFilter, loginUrl]);

  if (!open || tokens.length === 0) return null;

  async function copyToClipboard(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      setCopied('Gagal menyalin');
      setTimeout(() => setCopied(''), 2000);
    }
  }

  function handleWebShare() {
    if (navigator.share) {
      navigator
        .share({
          title: `Token Pilketos — ${schoolName || ''}`,
          text: shareText
        })
        .catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
    }
  }

  async function handleDownloadExcel() {
    if (busy) return;
    setBusy('excel');
    try {
      await downloadTokensExcel({
        tokens: filtered,
        schoolName,
        loginUrl,
        classFilter
      });
    } finally {
      setBusy('');
    }
  }

  async function handleDownloadPdf() {
    if (busy) return;
    setBusy('pdf');
    try {
      await downloadTokensPdf({
        tokens: filtered,
        schoolName,
        title,
        loginUrl
      });
    } finally {
      setBusy('');
    }
  }

  function handleDownloadJpg() {
    if (filtered.length === 1) {
      downloadTokenCardJpg({ voter: filtered[0], schoolName, title, loginUrl });
    } else {
      downloadTokenSheetJpg({ tokens: filtered, schoolName, loginUrl });
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/65 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-gold-300 bg-parchment-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 bg-crimson-700 px-6 py-4 text-parchment-50">
          <div>
            <p className="font-serif text-[10px] font-bold uppercase tracking-[0.26em] text-gold-300">
              Distributio Tesserae
            </p>
            <h2 className="font-serif text-xl font-bold">Bagikan &amp; Unduh Token Pemilih</h2>
            <p className="text-xs text-crimson-100">
              {filtered.length} pemilih terpilih siap dibagikan atau diunduh sebagai Excel, PDF, atau JPG
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-crimson-100 hover:bg-crimson-800 hover:text-white"
            aria-label="Tutup"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Filter Kelas & Format Teks */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                Filter Kelas
              </label>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm text-ink-900"
              >
                <option value="">Semua Kelas ({tokens.length})</option>
                {classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls} ({tokens.filter((t) => t.class_name === cls).length})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                Format Pesan
              </label>
              <div className="grid grid-cols-2 rounded-xl border border-parchment-300 bg-parchment-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setFormat('whatsapp')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    format === 'whatsapp' ? 'bg-crimson-700 text-parchment-50' : 'text-ink-500'
                  }`}
                >
                  Kartu Rapi (WA)
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('compact')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    format === 'compact' ? 'bg-crimson-700 text-parchment-50' : 'text-ink-500'
                  }`}
                >
                  Ringkas (List)
                </button>
              </div>
            </div>
          </div>

          {/* Preview teks */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-700">
                Pratinjau Pesan
              </span>
              {copied && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-crimson-700">
                  <IconCheck className="h-3.5 w-3.5" />
                  {copied}
                </span>
              )}
            </div>
            <textarea
              readOnly
              rows={7}
              value={shareText}
              className="w-full rounded-xl border border-parchment-300 bg-white p-3 font-mono text-xs leading-relaxed text-ink-800 outline-none"
            />
          </div>

          {/* Opsi Bagikan / Download Bervariasi */}
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-700">
              Pilih Cara Bagikan / Unduh
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                onClick={() => copyToClipboard(shareText, 'Teks disalin')}
                className="flex items-center justify-center gap-2 rounded-xl bg-crimson-700 px-3 py-2.5 text-xs font-bold text-parchment-50 transition hover:bg-crimson-800"
              >
                <IconCopy className="h-4 w-4" />
                Salin Teks
              </button>
              <button
                type="button"
                onClick={handleWebShare}
                className="flex items-center justify-center gap-2 rounded-xl bg-gold-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-gold-700"
              >
                <IconSend className="h-4 w-4" />
                Kirim / WhatsApp
              </button>
              <button
                type="button"
                onClick={() => copyToClipboard(loginUrl, 'Link login disalin')}
                className="flex items-center justify-center gap-2 rounded-xl border border-parchment-300 bg-white px-3 py-2.5 text-xs font-bold text-ink-700 transition hover:bg-parchment-100"
              >
                <IconLink className="h-4 w-4" />
                Salin Link Login
              </button>
              <button
                type="button"
                disabled={busy === 'excel'}
                onClick={handleDownloadExcel}
                className="flex items-center justify-center gap-2 rounded-xl border border-gold-500 bg-gold-100 px-3 py-2.5 text-xs font-bold text-gold-700 transition hover:bg-gold-300/40 disabled:opacity-60"
              >
                <IconSpreadsheet className="h-4 w-4" />
                {busy === 'excel' ? 'Membuat Excel...' : 'Unduh Excel (.xlsx)'}
              </button>
              <button
                type="button"
                disabled={busy === 'pdf'}
                onClick={handleDownloadPdf}
                className="flex items-center justify-center gap-2 rounded-xl bg-ink-900 px-3 py-2.5 text-xs font-bold text-parchment-50 transition hover:bg-ink-800 disabled:opacity-60"
              >
                <IconFileText className="h-4 w-4" />
                {busy === 'pdf' ? 'Membuat PDF...' : 'Unduh Kartu (.pdf)'}
              </button>
              <button
                type="button"
                onClick={handleDownloadJpg}
                className="flex items-center justify-center gap-2 rounded-xl border border-crimson-600/30 bg-crimson-50 px-3 py-2.5 text-xs font-bold text-crimson-700 transition hover:bg-crimson-100"
              >
                <IconImage className="h-4 w-4" />
                Unduh Kartu (.jpg)
              </button>
            </div>
          </div>
          {filtered.length > 12 && (
            <p className="text-[11px] text-ink-500">
              Catatan: Unduh Kartu JPG menampilkan 12 kartu pertama sekaligus. Gunakan Excel (.xlsx) atau PDF (.pdf) untuk mengunduh seluruh {filtered.length} pemilih.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
