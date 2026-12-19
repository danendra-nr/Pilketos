/**
 * Generator PDF & Excel asli (lazy-loaded dengan dynamic import)
 * agar ukuran bundle awal untuk 1000+ pemilih tetap sangat ringan.
 */

const CRIMSON = [100, 23, 30]; // #64171E
const GOLD = [184, 138, 46]; // #B88A2E
const PARCHMENT = [247, 241, 229]; // #F7F1E5
const INK = [31, 25, 22]; // #1F1916
const MUTED = [110, 95, 85]; // #6E5F55

function safeSlug(val, fallback = 'data') {
  return String(val || fallback)
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || fallback;
}

/**
 * 1. Unduh Bukti Telah Memilih sebagai file PDF asli.
 */
export async function downloadReceiptPdf({ voter, votedAt, schoolName, title, period, receiptCode }) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  // Background parchment
  doc.setFillColor(...PARCHMENT);
  doc.rect(0, 0, W, H, 'F');

  // Outer crimson border & inner gold border
  doc.setDrawColor(...CRIMSON);
  doc.setLineWidth(1.6);
  doc.roundedRect(7, 7, W - 14, H - 14, 4, 4, 'S');
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  doc.roundedRect(10, 10, W - 20, H - 20, 3, 3, 'S');

  // Header band
  doc.setFillColor(...CRIMSON);
  doc.roundedRect(14, 14, W - 28, 34, 3, 3, 'F');
  doc.setTextColor(223, 195, 132);
  doc.setFont('times', 'bold');
  doc.setFontSize(8.5);
  doc.text('TESTIMONIUM SUFFRAGII', W / 2, 24, { align: 'center' });

  doc.setTextColor(253, 250, 245);
  doc.setFontSize(17);
  doc.text('BUKTI TELAH MEMILIH', W / 2, 33, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(schoolName || 'Pilketos Digital', W / 2, 41, { align: 'center' });

  // Title & period
  doc.setTextColor(...INK);
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.text(title || 'Pemilihan Ketua & Wakil Ketua OSIS', W / 2, 62, { align: 'center' });

  if (period) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(period, W / 2, 68, { align: 'center' });
  }

  // Gold divider
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.6);
  doc.line(24, 74, W - 24, 74);

  // Detail card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(218, 201, 172);
  doc.setLineWidth(0.4);
  doc.roundedRect(18, 82, W - 36, 76, 3, 3, 'FD');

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

  rows.forEach(([label, val], i) => {
    const y = 93 + i * 11.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(label, 24, y);

    doc.setFont(i === 5 ? 'courier' : 'helvetica', i >= 4 ? 'bold' : 'normal');
    doc.setFontSize(i === 5 ? 8.5 : 9);
    if (i === 4) doc.setTextColor(...CRIMSON);
    else doc.setTextColor(...INK);
    doc.text(String(val), W - 24, y, { align: 'right' });

    if (i < rows.length - 1) {
      doc.setDrawColor(236, 225, 206);
      doc.setLineWidth(0.2);
      doc.line(24, y + 3.5, W - 24, y + 3.5);
    }
  });

  // Footer quote
  doc.setFont('times', 'italic');
  doc.setFontSize(9.5);
  doc.setTextColor(70, 57, 50);
  doc.text('“Vox Populi, Vox Dei”', W / 2, 174, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text('Suara Anda dicatat secara anonim dan tidak dikaitkan', W / 2, 180, { align: 'center' });
  doc.text('dengan identitas NIS/NIP di dalam database.', W / 2, 184.5, { align: 'center' });

  doc.setFontSize(7.5);
  doc.text('Diterbitkan otomatis oleh Sistem Pilketos • Luber Jurdil', W / 2, H - 15, { align: 'center' });

  doc.save(`bukti-memilih-${safeSlug(voter?.nis, 'pemilih')}.pdf`);
}

/**
 * 2. Unduh Daftar Kartu Token Pemilih sebagai file PDF asli (2 kolom x 4 baris per halaman A4).
 */
export async function downloadTokensPdf({ tokens = [], schoolName, title, loginUrl }) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  const marginX = 12;
  const marginTop = 26;
  const cols = 2;
  const rowsPerPage = 4;
  const gapX = 6;
  const gapY = 6;
  const cardW = (pageW - marginX * 2 - gapX) / cols;
  const cardH = 56;

  const drawPageHeader = (pageNum, totalPages) => {
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...CRIMSON);
    doc.text(`Kartu Token Pemilih — ${schoolName || title || 'Pilketos'}`, marginX, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`Login: ${loginUrl || window.location.origin} • Gunting sesuai garis kartu`, marginX, 19);
    doc.text(`Halaman ${pageNum} / ${totalPages}`, pageW - marginX, 14, { align: 'right' });
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.4);
    doc.line(marginX, 21.5, pageW - marginX, 21.5);
  };

  const perPage = cols * rowsPerPage;
  const totalPages = Math.max(1, Math.ceil(tokens.length / perPage));

  tokens.forEach((v, idx) => {
    const pageIdx = Math.floor(idx / perPage);
    const localIdx = idx % perPage;
    if (localIdx === 0) {
      if (pageIdx > 0) doc.addPage();
      drawPageHeader(pageIdx + 1, totalPages);
    }

    const col = localIdx % cols;
    const row = Math.floor(localIdx / cols);
    const x = marginX + col * (cardW + gapX);
    const y = marginTop + row * (cardH + gapY);

    // Card frame
    doc.setFillColor(253, 250, 245);
    doc.setDrawColor(...CRIMSON);
    doc.setLineWidth(0.5);
    doc.roundedRect(x, y, cardW, cardH, 2.5, 2.5, 'FD');

    // Card header bar
    doc.setFillColor(...CRIMSON);
    doc.roundedRect(x + 2.5, y + 2.5, cardW - 5, 10, 1.5, 1.5, 'F');
    doc.setFont('times', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(223, 195, 132);
    doc.text('KARTU AKSES PEMILIH', x + 5.5, y + 8.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(253, 250, 245);
    doc.text(String(v.class_name || '-'), x + cardW - 5.5, y + 8.8, { align: 'right' });

    // Name & NIS
    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text(String(v.name || '-').slice(0, 28), x + 5.5, y + 21);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(`NIS/NIP: ${v.nis || '-'}`, x + 5.5, y + 27);

    // Token box
    doc.setFillColor(...PARCHMENT);
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.45);
    doc.roundedRect(x + 5.5, y + 32, cardW - 11, 17, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    doc.text('TOKEN SEKALI PAKAI', x + cardW / 2, y + 37, { align: 'center' });

    doc.setFont('courier', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(...CRIMSON);
    doc.text(String(v.token || '-'), x + cardW / 2, y + 45.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    doc.text('Rahasiakan token ini dan gunakan 1 kali', x + cardW / 2, y + 53, { align: 'center' });
  });

  // Ensure footer note on last page
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text('Dicetak dari Sistem Pilketos', pageW / 2, pageH - 8, { align: 'center' });

  doc.save('kartu-token-pilketos.pdf');
}

/**
 * 3. Unduh Daftar Pemilih & Token sebagai file Excel (.xlsx) asli.
 */
export async function downloadTokensExcel({ tokens = [], schoolName, loginUrl, classFilter }) {
  const XLSX = await import('xlsx');
  const rows = tokens.map((t, idx) => ({
    No: idx + 1,
    'NIS / NIP': t.nis,
    'Nama Pemilih': t.name,
    Kelas: t.class_name,
    Token: t.token,
    Status: t.has_voted ? 'Sudah Memilih' : 'Belum Memilih',
    'Link Login': loginUrl || window.location.origin
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 15 },
    { wch: 28 },
    { wch: 14 },
    { wch: 12 },
    { wch: 16 },
    { wch: 30 }
  ];

  const wb = XLSX.utils.book_new();
  const sheetName = classFilter ? safeSlug(classFilter, 'Token').slice(0, 31) : 'Daftar Token';
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const filename = `token-pilketos${classFilter ? `-${safeSlug(classFilter)}` : ''}.xlsx`;
  XLSX.writeFile(wb, filename);
}

/**
 * 4. Unduh Laporan Hasil Pemilihan sebagai file PDF asli.
 */
export async function downloadResultsPdf({ stats }) {
  const { jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const settings = stats?.settings || {};
  const summary = stats?.summary || {};

  // Header
  doc.setFillColor(...CRIMSON);
  doc.rect(0, 0, pageW, 34, 'F');
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(1);
  doc.line(0, 34, pageW, 34);

  doc.setTextColor(223, 195, 132);
  doc.setFont('times', 'bold');
  doc.setFontSize(8.5);
  doc.text('ACTA ELECTIONIS • LAPORAN RESMI HASIL PEMILIHAN', 14, 12);

  doc.setTextColor(253, 250, 245);
  doc.setFontSize(17);
  doc.text(settings.election_title || 'Pemilihan Ketua & Wakil Ketua OSIS', 14, 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `${settings.school_name || ''}${settings.election_period ? ` • ${settings.election_period}` : ''}`,
    14,
    28
  );

  // Meta & Summary Table
  doc.setTextColor(...INK);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const exportedAt = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'medium' });
  doc.text(`Waktu Ekspor: ${exportedAt}   |   Status Sesi: ${(settings.election_status || '-').replace('_', ' ')}`, 14, 42);

  autoTable(doc, {
    startY: 47,
    head: [['Total Pemilih (DPT)', 'Suara Masuk', 'Belum Memilih', 'Tingkat Partisipasi']],
    body: [
      [
        Number(summary.total_voters || 0).toLocaleString('id-ID'),
        Number(summary.total_voted || 0).toLocaleString('id-ID'),
        Number(summary.total_remaining || 0).toLocaleString('id-ID'),
        `${Number(summary.turnout_percent || 0).toFixed(2)}%`
      ]
    ],
    theme: 'grid',
    headStyles: { fillColor: CRIMSON, textColor: [253, 250, 245], halign: 'center' },
    bodyStyles: { halign: 'center', fontStyle: 'bold', fontSize: 11, textColor: INK }
  });

  // Candidate Results Table
  let nextY = doc.lastAutoTable.finalY + 10;
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...CRIMSON);
  doc.text('Perolehan Suara Pasangan Calon', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['No. Urut', 'Calon Ketua', 'Calon Wakil Ketua', 'Jumlah Suara', 'Persentase']],
    body: (stats?.results || []).map((r) => [
      r.order_number,
      r.leader_name,
      r.vice_leader_name,
      Number(r.votes || 0).toLocaleString('id-ID'),
      `${Number(r.percentage || 0).toFixed(2)}%`
    ]),
    theme: 'striped',
    headStyles: { fillColor: INK, textColor: [223, 195, 132] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 20 },
      3: { halign: 'right', cellWidth: 28 },
      4: { halign: 'right', cellWidth: 26 }
    }
  });

  // Class Participation Table
  nextY = doc.lastAutoTable.finalY + 10;
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...CRIMSON);
  doc.text('Rekapitulasi Partisipasi per Kelas', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Kelas', 'Total', 'Sudah Memilih', 'Belum Memilih', 'Partisipasi']],
    body: (stats?.participation_by_class || []).map((c) => [
      c.class_name,
      c.total,
      c.voted,
      c.remaining,
      `${Number(c.percentage || 0).toFixed(2)}%`
    ]),
    theme: 'striped',
    headStyles: { fillColor: GOLD, textColor: [255, 255, 255] },
    columnStyles: {
      1: { halign: 'center' },
      2: { halign: 'center' },
      3: { halign: 'center' },
      4: { halign: 'right' }
    }
  });

  doc.save('hasil-pilketos.pdf');
}

/**
 * 5. Unduh Laporan Hasil Pemilihan sebagai file Excel (.xlsx) asli (multi-sheet).
 */
export async function downloadResultsExcel({ stats }) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const settings = stats?.settings || {};
  const summary = stats?.summary || {};

  // Sheet 1: Ringkasan
  const summaryRows = [
    ['LAPORAN HASIL PEMILIHAN PILKETOS'],
    ['Judul', settings.election_title || 'Pilketos'],
    ['Sekolah', settings.school_name || '-'],
    ['Periode', settings.election_period || '-'],
    ['Status Sesi', (settings.election_status || '-').replace('_', ' ')],
    ['Waktu Ekspor', new Date().toLocaleString('id-ID')],
    [],
    ['RINGKASAN PARTISIPASI', 'NILAI'],
    ['Total Pemilih (DPT)', summary.total_voters || 0],
    ['Sudah Memilih', summary.total_voted || 0],
    ['Belum Memilih', summary.total_remaining || 0],
    ['Persentase Partisipasi (%)', Number(summary.turnout_percent || 0)]
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 28 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  // Sheet 2: Hasil Paslon
  const resultRows = (stats?.results || []).map((r) => ({
    'No. Urut': r.order_number,
    'Calon Ketua': r.leader_name,
    'Calon Wakil Ketua': r.vice_leader_name,
    'Jumlah Suara': r.votes,
    'Persentase (%)': Number(r.percentage || 0)
  }));
  const wsResults = XLSX.utils.json_to_sheet(resultRows);
  wsResults['!cols'] = [{ wch: 10 }, { wch: 28 }, { wch: 28 }, { wch: 15 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsResults, 'Hasil Paslon');

  // Sheet 3: Partisipasi per Kelas
  const classRows = (stats?.participation_by_class || []).map((c) => ({
    Kelas: c.class_name,
    'Total Pemilih': c.total,
    'Sudah Memilih': c.voted,
    'Belum Memilih': c.remaining,
    'Partisipasi (%)': Number(c.percentage || 0)
  }));
  const wsClass = XLSX.utils.json_to_sheet(classRows);
  wsClass['!cols'] = [{ wch: 16 }, { wch: 14 }, { wch: 15 }, { wch: 15 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsClass, 'Partisipasi Kelas');

  XLSX.writeFile(wb, 'hasil-pilketos.xlsx');
}
