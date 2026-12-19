/**
 * Utilitas ekspor gambar JPG berbasis HTML5 Canvas murni (tanpa dependensi eksternal).
 * Didesain dengan tema klasik / Latin (parchment, crimson, antique gold).
 */

function toRoman(num) {
  const map = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I']
  ];
  let n = Number(num) || 0;
  if (n <= 0) return String(num);
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export { toRoman };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function triggerJpgDownload(canvas, filename) {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

/**
 * Unduh Bukti Telah Memilih dalam format JPG beresolusi tinggi.
 */
export function downloadReceiptJpg({ voter, votedAt, schoolName, title, period, receiptCode }) {
  const W = 1080;
  const H = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Latar belakang parchment hangat
  ctx.fillStyle = '#F7F1E5';
  ctx.fillRect(0, 0, W, H);

  // Bingkai luar crimson
  ctx.strokeStyle = '#64171E';
  ctx.lineWidth = 10;
  roundRect(ctx, 42, 42, W - 84, H - 84, 24);
  ctx.stroke();

  // Bingkai dalam emas
  ctx.strokeStyle = '#B88A2E';
  ctx.lineWidth = 3;
  roundRect(ctx, 64, 64, W - 128, H - 128, 16);
  ctx.stroke();

  // Header panel crimson
  ctx.fillStyle = '#64171E';
  roundRect(ctx, 88, 88, W - 176, 210, 14);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#DFC384';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('TESTIMONIUM SUFFRAGII', W / 2, 148);

  ctx.fillStyle = '#FDFAF5';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('BUKTI TELAH MEMILIH', W / 2, 208);

  ctx.fillStyle = '#F5E1E3';
  ctx.font = '24px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(schoolName || 'Pilketos Digital', W / 2, 256);

  // Segel centang klasik
  ctx.beginPath();
  ctx.arc(W / 2, 396, 68, 0, Math.PI * 2);
  ctx.fillStyle = '#7E1F27';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#B88A2E';
  ctx.stroke();

  ctx.fillStyle = '#FDFAF5';
  ctx.font = 'bold 68px Georgia, serif';
  ctx.fillText('✓', W / 2, 420);

  // Judul acara
  ctx.fillStyle = '#211A16';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(title || 'Pemilihan Ketua & Wakil Ketua OSIS', W / 2, 520);

  if (period) {
    ctx.fillStyle = '#6E5F55';
    ctx.font = '22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(period, W / 2, 558);
  }

  // Garis pemisah emas
  ctx.strokeStyle = '#B88A2E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(150, 594);
  ctx.lineTo(W - 150, 594);
  ctx.stroke();

  // Kotak detail pemilih
  ctx.fillStyle = '#FDFAF5';
  roundRect(ctx, 120, 636, W - 240, 380, 16);
  ctx.fill();
  ctx.strokeStyle = '#DAC9AC';
  ctx.lineWidth = 2;
  ctx.stroke();

  const timeFormatted = votedAt
    ? new Date(votedAt).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'medium' })
    : new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'medium' });

  const rows = [
    ['Nama Pemilih', voter?.name || '-'],
    ['NIS / NIP', voter?.nis || '-'],
    ['Kelas', voter?.class_name || '-'],
    ['Waktu Tercatat', timeFormatted],
    ['Status Hak Suara', 'TERCATAT & RAHASIA'],
    ['Kode Bukti', receiptCode || '-']
  ];

  rows.forEach(([label, value], i) => {
    const y = 700 + i * 54;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6E5F55';
    ctx.font = '22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(label, 165, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = i === 4 ? '#7E1F27' : '#1F1916';
    ctx.font = `${i >= 4 ? 'bold ' : '600 '}23px ${i === 5 ? 'monospace' : '-apple-system, BlinkMacSystemFont, sans-serif'}`;
    ctx.fillText(String(value), W - 165, y);

    if (i < rows.length - 1) {
      ctx.strokeStyle = '#ECE1CE';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(165, y + 20);
      ctx.lineTo(W - 165, y + 20);
      ctx.stroke();
    }
  });

  // Catatan asas rahasia
  ctx.textAlign = 'center';
  ctx.fillStyle = '#463932';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('“Vox Populi, Vox Dei — Suara Anda tercatat secara rahasia', W / 2, 1086);
  ctx.fillText('dan tidak dikaitkan dengan pilihan pasangan calon.”', W / 2, 1118);

  // Footer
  ctx.fillStyle = '#948377';
  ctx.font = '18px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Diterbitkan secara otomatis oleh Sistem Pilketos • Luber Jurdil', W / 2, 1196);

  const safeNis = String(voter?.nis || 'pemilih').replace(/[^a-zA-Z0-9_-]/g, '');
  triggerJpgDownload(canvas, `bukti-memilih-${safeNis}.jpg`);
}

/**
 * Unduh Kartu Token Pemilih satuan sebagai JPG.
 */
export function downloadTokenCardJpg({ voter, schoolName, title, loginUrl }) {
  const W = 900;
  const H = 520;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FDFAF5';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#64171E';
  ctx.lineWidth = 8;
  roundRect(ctx, 20, 20, W - 40, H - 40, 20);
  ctx.stroke();

  ctx.strokeStyle = '#B88A2E';
  ctx.lineWidth = 2;
  roundRect(ctx, 34, 34, W - 68, H - 68, 14);
  ctx.stroke();

  // Header stripe
  ctx.fillStyle = '#64171E';
  roundRect(ctx, 50, 50, W - 100, 106, 12);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#DFC384';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('TESSERA SUFFRAGII • KARTU AKSES PEMILIH', W / 2, 92);

  ctx.fillStyle = '#FDFAF5';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText(schoolName || title || 'Pilketos', W / 2, 132);

  // Info pemilih
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6E5F55';
  ctx.font = '18px -apple-system, sans-serif';
  ctx.fillText('Nama Lengkap', 76, 214);
  ctx.fillStyle = '#1F1916';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(voter.name || '-', 76, 250);

  ctx.fillStyle = '#6E5F55';
  ctx.font = '18px -apple-system, sans-serif';
  ctx.fillText('NIS / NIP', 76, 304);
  ctx.fillStyle = '#1F1916';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(voter.nis || '-', 76, 338);

  ctx.fillStyle = '#6E5F55';
  ctx.font = '18px -apple-system, sans-serif';
  ctx.fillText('Kelas', 330, 304);
  ctx.fillStyle = '#1F1916';
  ctx.font = 'bold 24px -apple-system, sans-serif';
  ctx.fillText(voter.class_name || '-', 330, 338);

  // Kotak token
  ctx.fillStyle = '#F7F1E5';
  roundRect(ctx, 520, 200, 310, 160, 14);
  ctx.fill();
  ctx.strokeStyle = '#B88A2E';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7E1F27';
  ctx.font = 'bold 16px -apple-system, sans-serif';
  ctx.fillText('TOKEN SEKALI PAKAI', 675, 240);

  ctx.fillStyle = '#1F1916';
  ctx.font = 'bold 48px monospace';
  ctx.fillText(voter.token || '-', 675, 304);

  ctx.fillStyle = '#6E5F55';
  ctx.font = '14px -apple-system, sans-serif';
  ctx.fillText('Rahasiakan token Anda', 675, 340);

  // Footer
  ctx.strokeStyle = '#ECE1CE';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(76, 405);
  ctx.lineTo(W - 76, 405);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#6E5F55';
  ctx.font = '16px -apple-system, sans-serif';
  ctx.fillText(`Masuk melalui: ${loginUrl || window.location.origin}`, W / 2, 444);

  const safeNis = String(voter.nis || 'pemilih').replace(/[^a-zA-Z0-9_-]/g, '');
  triggerJpgDownload(canvas, `kartu-token-${safeNis}.jpg`);
}

/**
 * Unduh lembar grid kartu token (hingga 12 kartu per gambar) sebagai JPG.
 */
export function downloadTokenSheetJpg({ tokens, schoolName, loginUrl }) {
  const list = (tokens || []).slice(0, 12);
  if (list.length === 0) return;

  const cols = 2;
  const rows = Math.ceil(list.length / cols);
  const cardW = 540;
  const cardH = 260;
  const gap = 28;
  const pad = 40;
  const headerH = 90;

  const W = pad * 2 + cols * cardW + (cols - 1) * gap;
  const H = pad * 2 + headerH + rows * cardH + (rows - 1) * gap;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#F7F1E5';
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#64171E';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(`Daftar Kartu Token — ${schoolName || 'Pilketos'}`, W / 2, 68);
  ctx.fillStyle = '#6E5F55';
  ctx.font = '18px -apple-system, sans-serif';
  ctx.fillText(`Login: ${loginUrl || window.location.origin} • Gunting sesuai garis kartu`, W / 2, 100);

  list.forEach((v, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = pad + col * (cardW + gap);
    const y = pad + headerH + row * (cardH + gap);

    ctx.fillStyle = '#FDFAF5';
    roundRect(ctx, x, y, cardW, cardH, 12);
    ctx.fill();
    ctx.strokeStyle = '#64171E';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#64171E';
    roundRect(ctx, x + 12, y + 12, cardW - 24, 48, 8);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#DFC384';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('KARTU PEMILIH PILKETOS', x + 28, y + 42);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FDFAF5';
    ctx.font = 'bold 16px -apple-system, sans-serif';
    ctx.fillText(v.class_name || '-', x + cardW - 28, y + 42);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#1F1916';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText((v.name || '-').slice(0, 26), x + 24, y + 108);

    ctx.fillStyle = '#6E5F55';
    ctx.font = '16px -apple-system, sans-serif';
    ctx.fillText(`NIS/NIP: ${v.nis}`, x + 24, y + 140);

    ctx.fillStyle = '#F7F1E5';
    roundRect(ctx, x + 24, y + 162, cardW - 48, 72, 10);
    ctx.fill();
    ctx.strokeStyle = '#B88A2E';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#6E5F55';
    ctx.font = 'bold 12px -apple-system, sans-serif';
    ctx.fillText('TOKEN LOGIN', x + cardW / 2, y + 186);

    ctx.fillStyle = '#64171E';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(v.token, x + cardW / 2, y + 222);
  });

  triggerJpgDownload(canvas, `lembar-token-pilketos.jpg`);
}
