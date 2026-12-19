import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import LiveCountChart from '../components/LiveCountChart.jsx';
import ShareTokensModal from '../components/ShareTokensModal.jsx';
import { toRoman } from '../utils/exportMedia.js';
import { downloadResultsExcel, downloadResultsPdf } from '../utils/exportDocs.js';
import {
  IconChart,
  IconClose,
  IconEdit,
  IconFileText,
  IconLogOut,
  IconMenu,
  IconPlus,
  IconRefresh,
  IconSettings,
  IconShare,
  IconSpreadsheet,
  IconTicket,
  IconTrash,
  IconUpload,
  IconUsers
} from '../components/Icons.jsx';

const STATUS_OPTIONS = [
  { value: 'BELUM_MULAI', label: 'Belum Mulai', activeCls: 'bg-gold-600 text-white' },
  { value: 'BERLANGSUNG', label: 'Berlangsung', activeCls: 'bg-crimson-700 text-parchment-50' },
  { value: 'SELESAI', label: 'Selesai', activeCls: 'bg-ink-800 text-parchment-50' }
];

const NAV_ITEMS = [
  { id: 'stats', path: '/admin/live-count', label: 'Live Count', sub: 'Statistik & Partisipasi', Icon: IconChart },
  { id: 'candidates', path: '/admin/candidates', label: 'Kelola Paslon', sub: 'Visi, Misi & Foto', Icon: IconUsers },
  { id: 'voters', path: '/admin/voters', label: 'Pemilih & Token', sub: 'DPT, Import & Bagikan', Icon: IconTicket },
  { id: 'settings', path: '/admin/settings', label: 'Pengaturan Sesi', sub: 'Identitas & Status', Icon: IconSettings }
];

function tabFromPathname(pathname = '/admin') {
  if (pathname.startsWith('/admin/candidates')) return 'candidates';
  if (pathname.startsWith('/admin/voters')) return 'voters';
  if (pathname.startsWith('/admin/settings')) return 'settings';
  return 'stats';
}

export default function AdminDashboardPage({ session, pathname = '/admin', onNavigate, onLogout, onSettingsUpdated }) {
  const tab = tabFromPathname(pathname);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState(null);
  const [exporting, setExporting] = useState(''); // 'excel' | 'pdf' | ''
  const [excelModalOpen, setExcelModalOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Candidates state
  const [candidates, setCandidates] = useState([]);
  const [candidateModalOpen, setCandidateModalOpen] = useState(false);
  const [candidateForm, setCandidateForm] = useState({
    id: null,
    order_number: 1,
    leader_name: '',
    vice_leader_name: '',
    photo_url: '',
    vision: '',
    mission: ''
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Voters state
  const [votersData, setVotersData] = useState({
    voters: [],
    classes: [],
    pagination: { page: 1, total: 0, total_pages: 1 }
  });
  const [voterSearch, setVoterSearch] = useState('');
  const [voterClass, setVoterClass] = useState('');
  const [voterStatus, setVoterStatus] = useState('');
  const [voterPage, setVoterPage] = useState(1);
  const [voterModalOpen, setVoterModalOpen] = useState(false);
  const [voterForm, setVoterForm] = useState({ id: null, nis: '', name: '', class_name: '' });
  const [issuedTokens, setIssuedTokens] = useState([]);
  const [shareOpen, setShareOpen] = useState(false);

  // Settings state
  const [settingsForm, setSettingsForm] = useState({
    election_status: 'BELUM_MULAI',
    election_title: '',
    school_name: '',
    election_period: ''
  });

  const token = session.token;

  const flash = (msg, isError = false) => {
    if (isError) {
      setError(msg);
      setNotice('');
    } else {
      setNotice(msg);
      setError('');
    }
  };

  const loadStats = useCallback(
    async (refresh = false) => {
      try {
        const data = await apiFetch(`/api/admin/stats${refresh ? '?refresh=1' : ''}`, { token });
        setStats(data);
        if (data?.settings) {
          setSettingsForm({
            election_status: data.settings.election_status || 'BELUM_MULAI',
            election_title: data.settings.election_title || '',
            school_name: data.settings.school_name || '',
            election_period: data.settings.election_period || ''
          });
        }
      } catch (err) {
        if (err.status === 401 || err.status === 403) onLogout();
        else flash(err.message, true);
      }
    },
    [token, onLogout]
  );

  const loadCandidates = useCallback(async () => {
    try {
      const data = await apiFetch('/api/admin/candidates', { token });
      setCandidates(data.candidates || []);
    } catch (err) {
      flash(err.message, true);
    }
  }, [token]);

  const loadVoters = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        page: String(voterPage),
        limit: '50'
      });
      if (voterSearch.trim()) qs.set('search', voterSearch.trim());
      if (voterClass) qs.set('class_name', voterClass);
      if (voterStatus) qs.set('status', voterStatus);
      const data = await apiFetch(`/api/admin/voters?${qs.toString()}`, { token });
      setVotersData(data);
    } catch (err) {
      flash(err.message, true);
    }
  }, [token, voterPage, voterSearch, voterClass, voterStatus]);

  useEffect(() => {
    loadStats(true);
    const interval = setInterval(() => loadStats(false), 4000);
    return () => clearInterval(interval);
  }, [loadStats]);

  useEffect(() => {
    if (tab === 'candidates') loadCandidates();
    if (tab === 'voters') loadVoters();
  }, [tab, loadCandidates, loadVoters]);

  async function handleStatusChange(newStatus) {
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        token,
        body: { election_status: newStatus }
      });
      flash(`Status pemilihan diubah menjadi ${newStatus.replace('_', ' ')}.`);
      await loadStats(true);
      onSettingsUpdated?.();
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        token,
        body: settingsForm
      });
      flash('Pengaturan berhasil disimpan.');
      await loadStats(true);
      onSettingsUpdated?.();
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function handleExportResultsExcel() {
    if (!stats || exporting) return;
    setExporting('excel');
    try {
      await downloadResultsExcel({ stats });
      setExcelModalOpen(false);
      flash('Laporan Excel (.xlsx) berhasil diunduh.');
    } catch (err) {
      flash(err.message || 'Gagal mengunduh Excel.', true);
    } finally {
      setExporting('');
    }
  }

  async function handleExportResultsPdf() {
    if (!stats || exporting) return;
    setExporting('pdf');
    try {
      await downloadResultsPdf({ stats });
      flash('Laporan PDF (.pdf) berhasil diunduh.');
    } catch (err) {
      flash(err.message || 'Gagal mengunduh PDF.', true);
    } finally {
      setExporting('');
    }
  }

  // ===== Candidate handlers =====
  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch('/api/admin/candidates/upload', {
        method: 'POST',
        token,
        body: fd
      });
      setCandidateForm((prev) => ({ ...prev, photo_url: res.photo_url }));
      flash(res.warning || 'Foto kandidat berhasil diunggah.');
    } catch (err) {
      flash(err.message, true);
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  function handleRemovePhoto() {
    if (!candidateForm.photo_url) return;
    setCandidateForm((prev) => ({ ...prev, photo_url: '' }));
    if (candidateForm.id) {
      flash('Foto dihapus dari formulir. Klik "Simpan Perubahan" untuk menyimpan dan menghapus file lama.');
    } else {
      flash('Foto dihapus dari formulir.');
    }
  }

  function openAddCandidateModal() {
    const nextOrder =
      candidates.length > 0 ? Math.max(...candidates.map((c) => Number(c.order_number) || 0)) + 1 : 1;
    setCandidateForm({
      id: null,
      order_number: nextOrder,
      leader_name: '',
      vice_leader_name: '',
      photo_url: '',
      vision: '',
      mission: ''
    });
    setCandidateModalOpen(true);
  }

  function openEditCandidateModal(c) {
    setCandidateForm({
      id: c.id,
      order_number: c.order_number,
      leader_name: c.leader_name || '',
      vice_leader_name: c.vice_leader_name || '',
      photo_url: c.photo_url || '',
      vision: c.vision || '',
      mission: c.mission || ''
    });
    setCandidateModalOpen(true);
  }

  async function handleSaveCandidate(e) {
    e.preventDefault();
    try {
      const payload = {
        order_number: Number(candidateForm.order_number),
        leader_name: candidateForm.leader_name,
        vice_leader_name: candidateForm.vice_leader_name,
        photo_url: candidateForm.photo_url,
        vision: candidateForm.vision,
        mission: candidateForm.mission
      };
      if (candidateForm.id) {
        await apiFetch(`/api/admin/candidates/${candidateForm.id}`, {
          method: 'PUT',
          token,
          body: payload
        });
        flash('Data pasangan calon diperbarui.');
      } else {
        await apiFetch('/api/admin/candidates', {
          method: 'POST',
          token,
          body: payload
        });
        flash('Pasangan calon baru ditambahkan.');
      }
      setCandidateModalOpen(false);
      await loadCandidates();
      await loadStats(true);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function handleDeleteCandidate(id) {
    if (!window.confirm('Yakin ingin menghapus pasangan calon ini?')) return;
    try {
      await apiFetch(`/api/admin/candidates/${id}`, { method: 'DELETE', token });
      if (candidateForm.id === id) {
        setCandidateModalOpen(false);
        setCandidateForm({
          id: null,
          order_number: 1,
          leader_name: '',
          vice_leader_name: '',
          photo_url: '',
          vision: '',
          mission: ''
        });
      }
      flash('Pasangan calon dihapus.');
      await loadCandidates();
      await loadStats(true);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function handleResetVotes() {
    if (
      !window.confirm(
        'Reset SEMUA suara pemilihan? Seluruh suara masuk akan dihapus dan status semua pemilih akan dikembalikan menjadi "Belum Memilih". Tindakan ini tidak dapat dibatalkan.'
      )
    ) {
      return;
    }
    try {
      const res = await apiFetch('/api/admin/votes/reset', { method: 'POST', token });
      flash(
        `Suara pemilihan berhasil direset (${res.votes_deleted} suara dihapus, ${res.voters_reset} pemilih dikembalikan ke belum memilih).`
      );
      await loadStats(true);
      if (tab === 'voters') await loadVoters();
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function handleDeleteAllCandidates() {
    if (
      !window.confirm(
        'Hapus SEMUA pasangan calon? Seluruh suara masuk yang terkait dengan paslon juga akan dihapus dan status memilih semua pemilih akan direset. Tindakan ini tidak dapat dibatalkan.'
      )
    ) {
      return;
    }
    try {
      const res = await apiFetch('/api/admin/candidates', { method: 'DELETE', token });
      flash(`Semua paslon berhasil dihapus (${res.deleted?.candidates || 0} paslon, ${res.deleted?.votes || 0} suara direset).`);
      setCandidateModalOpen(false);
      setCandidateForm({
        id: null,
        order_number: 1,
        leader_name: '',
        vice_leader_name: '',
        photo_url: '',
        vision: '',
        mission: ''
      });
      await loadCandidates();
      await loadStats(true);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function handleDeleteAllVoters() {
    if (
      !window.confirm(
        'Hapus SEMUA data pemilih? Seluruh daftar DPT dan token akan terhapus permanen. Tindakan ini tidak dapat dibatalkan.'
      )
    ) {
      return;
    }
    try {
      const res = await apiFetch('/api/admin/voters', { method: 'DELETE', token });
      setIssuedTokens([]);
      setVoterModalOpen(false);
      setVoterPage(1);
      flash(`Semua data pemilih berhasil dihapus (${res.deleted || 0} pemilih).`);
      await loadVoters();
      await loadStats(true);
    } catch (err) {
      flash(err.message, true);
    }
  }

  // ===== Voter handlers =====
  function openAddVoterModal() {
    setVoterForm({ id: null, nis: '', name: '', class_name: '' });
    setVoterModalOpen(true);
  }

  function openEditVoterModal(v) {
    setVoterForm({ id: v.id, nis: v.nis, name: v.name, class_name: v.class_name });
    setVoterModalOpen(true);
  }

  async function handleSaveVoter(e) {
    e.preventDefault();
    try {
      const payload = {
        nis: voterForm.nis.trim(),
        name: voterForm.name.trim(),
        class_name: voterForm.class_name.trim()
      };
      if (voterForm.id) {
        await apiFetch(`/api/admin/voters/${voterForm.id}`, {
          method: 'PUT',
          token,
          body: payload
        });
        setVoterModalOpen(false);
        flash(`Data pemilih ${payload.name} berhasil diperbarui.`);
      } else {
        const res = await apiFetch('/api/admin/voters', {
          method: 'POST',
          token,
          body: payload
        });
        setVoterModalOpen(false);
        setIssuedTokens([res.voter]);
        setShareOpen(true);
        flash(`Pemilih ${res.voter.name} ditambahkan. Token: ${res.voter.token}`);
      }
      await loadVoters();
      await loadStats(true);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function handleImportCsv(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch('/api/admin/voters/import', {
        method: 'POST',
        token,
        body: fd
      });
      setIssuedTokens(res.tokens || []);
      if (res.tokens?.length) setShareOpen(true);
      const errInfo = res.errors?.length ? ` (${res.errors.length} baris dilewati)` : '';
      flash(`Import selesai: ${res.imported} pemilih diproses${errInfo}.`);
      await loadVoters();
      await loadStats(true);
    } catch (err) {
      flash(err.message, true);
    } finally {
      e.target.value = '';
    }
  }

  async function handleRegenerateSingle(id) {
    try {
      const res = await apiFetch(`/api/admin/voters/${id}/regenerate-token`, { method: 'POST', token });
      setIssuedTokens([res]);
      setShareOpen(true);
      flash(`Token baru untuk ${res.name} (${res.nis}): ${res.token}`);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function handleBulkRegenerate() {
    if (!window.confirm('Generate ulang token untuk SEMUA pemilih yang belum memilih? Token lama tidak akan berlaku.')) return;
    try {
      const res = await apiFetch('/api/admin/voters/regenerate-tokens-bulk', { method: 'POST', token });
      setIssuedTokens(res.tokens || []);
      if (res.tokens?.length) setShareOpen(true);
      flash(`${res.count} token baru berhasil dibuat. Pilih cara bagikan/unduh.`);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function handleShareAllTokens(scope = 'all') {
    try {
      const qs = new URLSearchParams();
      if (voterClass) qs.set('class_name', voterClass);
      if (scope === 'unvoted') qs.set('status', 'unvoted');
      else if (voterStatus) qs.set('status', voterStatus);

      const res = await apiFetch(`/api/admin/voters/tokens?${qs.toString()}`, { token });
      if (!res.tokens?.length) {
        flash('Belum ada data pemilih untuk dibagikan atau diunduh.', true);
        return;
      }
      setIssuedTokens(res.tokens);
      setShareOpen(true);
      if (res.missing_count > 0) {
        flash(
          `${res.missing_count} token lama belum terenkripsi (tampil "(perlu reset)"). Klik "Generate Token Massal" bila ingin membuat ulang tokennya.`,
          false
        );
      }
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function handleDeleteVoter(id) {
    if (!window.confirm('Hapus data pemilih ini?')) return;
    try {
      await apiFetch(`/api/admin/voters/${id}`, { method: 'DELETE', token });
      if (voterForm.id === id) {
        setVoterModalOpen(false);
        setVoterForm({ id: null, nis: '', name: '', class_name: '' });
      }
      flash('Data pemilih dihapus.');
      await loadVoters();
      await loadStats(true);
    } catch (err) {
      flash(err.message, true);
    }
  }

  const currentStatus = stats?.settings?.election_status || 'BELUM_MULAI';
  const activeNav = NAV_ITEMS.find((n) => n.id === tab) || NAV_ITEMS[0];

  useEffect(() => {
    if (pathname === '/admin' || pathname === '/admin/') {
      onNavigate?.('/admin/live-count', { replace: true });
    }
  }, [pathname, onNavigate]);

  const selectTab = (item) => {
    onNavigate?.(item.path);
    setSidebarOpen(false);
  };

  return (
    <div className="flex min-h-screen">
      {/* Backdrop mobile drawer */}
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-ink-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-ink-900 text-parchment-100 shadow-xl transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="border-b border-ink-700/80 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="roman-seal flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-serif text-lg font-bold text-gold-300">
              P
            </div>
            <div className="min-w-0">
              <p className="font-serif text-[10px] font-bold uppercase tracking-[0.24em] text-gold-300">
                Consilium
              </p>
              <h1 className="truncate font-serif text-lg font-bold leading-tight text-parchment-50">
                Pilketos Admin
              </h1>
            </div>
          </div>
          <p className="mt-3 truncate text-xs text-parchment-300/80">
            {stats?.settings?.school_name || 'Memuat sekolah...'}
          </p>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const active = tab === item.id;
            const NavIcon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition ${
                  active
                    ? 'bg-crimson-700 text-parchment-50 shadow-sm ring-1 ring-gold-300/40'
                    : 'text-parchment-200 hover:bg-ink-800 hover:text-parchment-50'
                }`}
              >
                <NavIcon className={`h-4 w-4 shrink-0 ${active ? 'text-gold-300' : 'text-gold-500/80'}`} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{item.label}</div>
                  <div className={`truncate text-[11px] ${active ? 'text-crimson-100' : 'text-ink-400'}`}>
                    {item.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-ink-700/80 p-4">
          <div className="mb-3 rounded-xl bg-ink-800 px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gold-300">
              Status Sesi
            </div>
            <div className="mt-0.5 text-xs font-bold text-parchment-50">
              {currentStatus.replace('_', ' ')}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-700 bg-ink-800 px-3 py-2 text-xs font-semibold text-parchment-100 transition hover:bg-crimson-700 hover:text-white"
          >
            <IconLogOut className="h-3.5 w-3.5" />
            Keluar Panel Admin
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar ringan */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-parchment-300 bg-parchment-50/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-parchment-300 bg-white p-2 text-ink-800 lg:hidden"
              aria-label="Buka menu"
            >
              <IconMenu className="h-4 w-4" />
            </button>
            <div>
              <h2 className="font-serif text-xl font-bold text-ink-900">{activeNav.label}</h2>
              <p className="text-xs text-ink-500">{activeNav.sub}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-500">
            <span className="hidden rounded-full border border-parchment-300 bg-white px-3 py-1 font-medium text-ink-700 sm:inline-block">
              Login sebagai: <strong className="text-crimson-700">{session.admin?.username || 'admin'}</strong>
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {(notice || error) && (
            <div
              className={`no-print mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
                error
                  ? 'border-crimson-500/30 bg-crimson-50 text-crimson-700'
                  : 'border-gold-300 bg-gold-100 text-ink-900'
              }`}
            >
              <span>{error || notice}</span>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                }}
                className="text-xs opacity-70 hover:opacity-100"
              >
                Tutup
              </button>
            </div>
          )}

          {/* ===== TAB 1: LIVE COUNT & STATISTIK ===== */}
          {tab === 'stats' && (
            <div className="space-y-6">
              <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
                <div>
                  <h3 className="font-serif text-base font-bold text-ink-900">Kontrol Sesi Pemilihan</h3>
                  <p className="text-xs text-ink-500">Buka atau tutup bilik suara secara instan.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {STATUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleStatusChange(opt.value)}
                      className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                        currentStatus === opt.value
                          ? `${opt.activeCls} shadow-sm`
                          : 'border border-parchment-300 bg-white text-ink-700 hover:bg-parchment-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500">Total Pemilih</div>
                  <div className="mt-1 font-serif text-3xl font-bold tabular-nums text-ink-900">
                    {stats?.summary?.total_voters?.toLocaleString('id-ID') ?? '-'}
                  </div>
                </div>
                <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500">Suara Masuk</div>
                  <div className="mt-1 font-serif text-3xl font-bold tabular-nums text-crimson-700">
                    {stats?.summary?.total_voted?.toLocaleString('id-ID') ?? '-'}
                  </div>
                </div>
                <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500">Belum Memilih</div>
                  <div className="mt-1 font-serif text-3xl font-bold tabular-nums text-gold-700">
                    {stats?.summary?.total_remaining?.toLocaleString('id-ID') ?? '-'}
                  </div>
                </div>
                <div className="rounded-2xl border border-gold-300 bg-gold-100/70 p-5 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gold-700">Partisipasi</div>
                  <div className="mt-1 font-serif text-3xl font-bold tabular-nums text-crimson-700">
                    {stats?.summary?.turnout_percent?.toFixed(1) ?? '0.0'}%
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-ink-900">Perolehan Suara (Live Count)</h3>
                    <p className="text-xs text-ink-500">
                      Pembaruan otomatis setiap 4 detik • Terakhir:{' '}
                      {stats?.updated_at ? new Date(stats.updated_at).toLocaleTimeString('id-ID') : '-'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => loadStats(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-parchment-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-parchment-100"
                    >
                      <IconRefresh className="h-3.5 w-3.5" />
                      Refresh
                    </button>
                    <button
                      type="button"
                      disabled={exporting === 'excel' || !stats}
                      onClick={() => setExcelModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gold-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gold-700 disabled:opacity-60"
                    >
                      <IconSpreadsheet className="h-3.5 w-3.5" />
                      {exporting === 'excel' ? 'Membuat...' : 'Ekspor Excel (.xlsx)'}
                    </button>
                    <button
                      type="button"
                      disabled={exporting === 'pdf'}
                      onClick={handleExportResultsPdf}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-crimson-700 px-3 py-1.5 text-xs font-semibold text-parchment-50 hover:bg-crimson-800 disabled:opacity-60"
                    >
                      <IconFileText className="h-3.5 w-3.5" />
                      {exporting === 'pdf' ? 'Membuat...' : 'Ekspor PDF (.pdf)'}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetVotes}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-crimson-500/40 bg-crimson-50 px-3 py-1.5 text-xs font-semibold text-crimson-700 hover:bg-crimson-100"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                      Reset Suara
                    </button>
                  </div>
                </div>
                <LiveCountChart results={stats?.results || []} />
              </div>

              <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm">
                <h3 className="mb-4 font-serif text-lg font-bold text-ink-900">Partisipasi per Kelas</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-parchment-300 text-xs uppercase text-ink-500">
                        <th className="py-2.5 pr-4">Kelas</th>
                        <th className="py-2.5 pr-4">Total</th>
                        <th className="py-2.5 pr-4">Sudah</th>
                        <th className="py-2.5 pr-4">Belum</th>
                        <th className="py-2.5">Partisipasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-parchment-200">
                      {(stats?.participation_by_class || []).map((c) => (
                        <tr key={c.class_name}>
                          <td className="py-2.5 pr-4 font-semibold text-ink-900">{c.class_name}</td>
                          <td className="py-2.5 pr-4 tabular-nums">{c.total}</td>
                          <td className="py-2.5 pr-4 tabular-nums font-semibold text-crimson-700">{c.voted}</td>
                          <td className="py-2.5 pr-4 tabular-nums text-gold-700">{c.remaining}</td>
                          <td className="py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-24 overflow-hidden rounded-full bg-parchment-200">
                                <div
                                  className="h-full rounded-full bg-crimson-700"
                                  style={{ width: `${Math.min(100, c.percentage)}%` }}
                                />
                              </div>
                              <span className="text-xs font-semibold tabular-nums text-ink-700">
                                {c.percentage.toFixed(1)}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===== TAB 2: KELOLA PASLON ===== */}
          {tab === 'candidates' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-parchment-300 bg-parchment-50 px-5 py-4 shadow-sm">
                <div>
                  <h3 className="font-serif text-base font-bold text-ink-900">Daftar Pasangan Calon</h3>
                  <p className="text-xs text-ink-500">
                    Total {candidates.length} pasangan calon terdaftar
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={openAddCandidateModal}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-crimson-700 px-4 py-2 text-xs font-bold text-parchment-50 shadow-sm hover:bg-crimson-800"
                  >
                    <IconPlus className="h-3.5 w-3.5" />
                    Tambah Paslon
                  </button>
                  {candidates.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteAllCandidates}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-crimson-500/40 bg-crimson-50 px-3 py-2 text-xs font-semibold text-crimson-700 hover:bg-crimson-100"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                      Hapus Semua Paslon
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {candidates.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm"
                  >
                    <div className="flex items-center gap-4">
                      <div className="relative h-14 w-14 shrink-0">
                        {c.photo_url ? (
                          <>
                            <img
                              src={c.photo_url}
                              alt={`Paslon ${c.order_number} - ${c.leader_name}`}
                              loading="lazy"
                              className="h-14 w-14 rounded-xl border border-gold-300 object-cover shadow-sm"
                            />
                            <span className="absolute -left-1.5 -top-1.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-md border border-gold-300/80 bg-crimson-700 px-1 font-serif text-[10px] font-bold text-gold-300 shadow">
                              {toRoman(c.order_number)}
                            </span>
                          </>
                        ) : (
                          <div className="roman-seal flex h-14 w-14 items-center justify-center rounded-full font-serif text-lg font-bold text-gold-300">
                            {toRoman(c.order_number)}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="font-serif text-lg font-bold text-ink-900">
                          {c.leader_name} &amp; {c.vice_leader_name}
                        </div>
                        <p className="mt-0.5 line-clamp-1 max-w-xl text-xs text-ink-500">{c.vision}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEditCandidateModal(c)}
                        className="inline-flex items-center gap-1 rounded-xl border border-parchment-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-parchment-100"
                      >
                        <IconEdit className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCandidate(c.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-crimson-500/30 bg-crimson-50 px-3 py-1.5 text-xs font-semibold text-crimson-700 hover:bg-crimson-100"
                      >
                        <IconTrash className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
                {candidates.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-parchment-300 bg-parchment-50 p-10 text-center text-sm text-ink-500">
                    Belum ada pasangan calon. Klik tombol <strong>Tambah Paslon</strong> untuk mulai menambahkan.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===== TAB 3: PEMILIH & TOKEN ===== */}
          {tab === 'voters' && (
            <div className="space-y-6">
              {/* Banner token baru yang bisa langsung dibagikan */}
              {issuedTokens.length > 0 && (
                <div className="rounded-2xl border-2 border-gold-300 bg-gold-100 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-base font-bold text-ink-900">
                        {issuedTokens.length} Token Siap Dibagikan
                      </h3>
                      <p className="text-xs text-ink-700">
                        Token disimpan sebagai hash di database. Gunakan tombol <strong>Bagikan / Unduh</strong> sekarang sebelum halaman ditutup.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setShareOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-crimson-700 px-4 py-2 text-xs font-bold text-parchment-50 shadow-sm hover:bg-crimson-800"
                      >
                        <IconShare className="h-3.5 w-3.5" />
                        Bagikan / Unduh ({issuedTokens.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setIssuedTokens([])}
                        className="rounded-xl border border-gold-500/50 bg-white px-3 py-2 text-xs font-semibold text-ink-700"
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
                <div>
                  <div className="font-serif text-base font-bold text-ink-900">Kelola Data Pemilih &amp; Token</div>
                  <p className="text-xs text-ink-500">
                    Total {votersData.pagination.total} pemilih • Format CSV: <code>nis,nama,kelas[,token]</code>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={openAddVoterModal}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-crimson-700 px-3.5 py-2 text-xs font-bold text-parchment-50 shadow-sm hover:bg-crimson-800"
                  >
                    <IconPlus className="h-3.5 w-3.5" />
                    Tambah Pemilih
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareAllTokens('all')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-crimson-600/30 bg-crimson-50 px-3 py-2 text-xs font-bold text-crimson-700 hover:bg-crimson-100"
                  >
                    <IconShare className="h-3.5 w-3.5" />
                    Download / Bagikan Semua
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gold-600 px-3 py-2 text-xs font-bold text-white hover:bg-gold-700">
                    <IconUpload className="h-3.5 w-3.5" />
                    Upload CSV
                    <input type="file" accept=".csv,text/csv" onChange={handleImportCsv} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={handleBulkRegenerate}
                    className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-parchment-100"
                  >
                    Generate Token Massal
                  </button>
                  {votersData.pagination.total > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteAllVoters}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-crimson-500/40 bg-crimson-50 px-3 py-2 text-xs font-semibold text-crimson-700 hover:bg-crimson-100"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                      Hapus Semua Pemilih
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap gap-3">
                  <input
                    type="text"
                    placeholder="Cari NIS atau nama..."
                    value={voterSearch}
                    onChange={(e) => {
                      setVoterSearch(e.target.value);
                      setVoterPage(1);
                    }}
                    className="w-56 rounded-xl border border-parchment-300 bg-white px-3 py-1.5 text-sm"
                  />
                  <select
                    value={voterClass}
                    onChange={(e) => {
                      setVoterClass(e.target.value);
                      setVoterPage(1);
                    }}
                    className="rounded-xl border border-parchment-300 bg-white px-3 py-1.5 text-sm"
                  >
                    <option value="">Semua Kelas</option>
                    {votersData.classes.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                  <select
                    value={voterStatus}
                    onChange={(e) => {
                      setVoterStatus(e.target.value);
                      setVoterPage(1);
                    }}
                    className="rounded-xl border border-parchment-300 bg-white px-3 py-1.5 text-sm"
                  >
                    <option value="">Semua Status</option>
                    <option value="voted">Sudah Memilih</option>
                    <option value="unvoted">Belum Memilih</option>
                  </select>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-parchment-300 text-xs uppercase text-ink-500">
                        <th className="py-2 pr-4">NIS/NIP</th>
                        <th className="py-2 pr-4">Nama</th>
                        <th className="py-2 pr-4">Kelas</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-parchment-200">
                      {votersData.voters.map((v) => (
                        <tr key={v.id}>
                          <td className="py-2.5 pr-4 font-mono text-xs">{v.nis}</td>
                          <td className="py-2.5 pr-4 font-medium text-ink-900">{v.name}</td>
                          <td className="py-2.5 pr-4 text-ink-700">{v.class_name}</td>
                          <td className="py-2.5 pr-4">
                            {v.has_voted ? (
                              <span className="rounded-full border border-crimson-500/20 bg-crimson-50 px-2.5 py-0.5 text-xs font-semibold text-crimson-700">
                                Sudah Memilih
                              </span>
                            ) : (
                              <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-semibold text-gold-700">
                                Belum
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditVoterModal(v)}
                                className="inline-flex items-center gap-1 rounded-lg border border-parchment-300 bg-white px-2.5 py-1 text-xs font-semibold text-ink-700 hover:bg-parchment-100"
                              >
                                <IconEdit className="h-3 w-3" />
                                Edit
                              </button>
                              {!v.has_voted ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleRegenerateSingle(v.id)}
                                    className="rounded-lg border border-gold-300 bg-gold-100 px-2.5 py-1 text-xs font-semibold text-gold-700 hover:bg-gold-300/40"
                                  >
                                    Reset Token
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteVoter(v.id)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-crimson-500/30 bg-crimson-50 px-2.5 py-1 text-xs font-semibold text-crimson-700 hover:bg-crimson-100"
                                  >
                                    <IconTrash className="h-3 w-3" />
                                    Hapus
                                  </button>
                                </>
                              ) : (
                                <span className="self-center text-xs text-ink-400">
                                  {v.voted_at ? new Date(v.voted_at).toLocaleTimeString('id-ID') : '-'}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-ink-500">
                  <span>
                    Halaman {votersData.pagination.page} dari {votersData.pagination.total_pages} (Total{' '}
                    {votersData.pagination.total} pemilih)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={voterPage <= 1}
                      onClick={() => setVoterPage((p) => p - 1)}
                      className="rounded-lg border border-parchment-300 bg-white px-3 py-1 disabled:opacity-40"
                    >
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={voterPage >= votersData.pagination.total_pages}
                      onClick={() => setVoterPage((p) => p + 1)}
                      className="rounded-lg border border-parchment-300 bg-white px-3 py-1 disabled:opacity-40"
                    >
                      Berikutnya
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===== TAB 4: PENGATURAN SESI ===== */}
          {tab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-xl space-y-4 rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm"
            >
              <h3 className="font-serif text-xl font-bold text-ink-900">Pengaturan Pemilihan</h3>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  Status Sesi
                </label>
                <select
                  value={settingsForm.election_status}
                  onChange={(e) => setSettingsForm({ ...settingsForm, election_status: e.target.value })}
                  className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="BELUM_MULAI">BELUM_MULAI</option>
                  <option value="BERLANGSUNG">BERLANGSUNG</option>
                  <option value="SELESAI">SELESAI</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  Judul Pemilihan
                </label>
                <input
                  type="text"
                  value={settingsForm.election_title}
                  onChange={(e) => setSettingsForm({ ...settingsForm, election_title: e.target.value })}
                  className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  Nama Sekolah
                </label>
                <input
                  type="text"
                  value={settingsForm.school_name}
                  onChange={(e) => setSettingsForm({ ...settingsForm, school_name: e.target.value })}
                  className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  Periode / Masa Bakti
                </label>
                <input
                  type="text"
                  value={settingsForm.election_period}
                  onChange={(e) => setSettingsForm({ ...settingsForm, election_period: e.target.value })}
                  className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-crimson-700 px-5 py-2.5 text-sm font-bold text-parchment-50 hover:bg-crimson-800"
              >
                Simpan Pengaturan
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Modal CRUD Paslon */}
      {candidateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/65 p-4 backdrop-blur-[1px]"
          onClick={() => setCandidateModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-gold-300 bg-parchment-50 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 bg-crimson-700 px-6 py-4 text-parchment-50">
              <div>
                <p className="font-serif text-[10px] font-bold uppercase tracking-[0.26em] text-gold-300">
                  Candidati
                </p>
                <h2 className="font-serif text-xl font-bold">
                  {candidateForm.id ? 'Edit Pasangan Calon' : 'Tambah Pasangan Calon'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCandidateModalOpen(false)}
                className="rounded-lg p-1.5 text-crimson-100 hover:bg-crimson-800 hover:text-white"
                aria-label="Tutup"
              >
                <IconClose className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCandidate} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  Nomor Urut
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={candidateForm.order_number}
                  onChange={(e) => setCandidateForm({ ...candidateForm, order_number: e.target.value })}
                  className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                    Nama Calon Ketua
                  </label>
                  <input
                    type="text"
                    required
                    value={candidateForm.leader_name}
                    onChange={(e) => setCandidateForm({ ...candidateForm, leader_name: e.target.value })}
                    className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                    Nama Calon Wakil Ketua
                  </label>
                  <input
                    type="text"
                    required
                    value={candidateForm.vice_leader_name}
                    onChange={(e) => setCandidateForm({ ...candidateForm, vice_leader_name: e.target.value })}
                    className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  Foto (.webp &lt; 100KB)
                </label>
                <input
                  type="file"
                  accept=".webp,.jpg,.jpeg,.png"
                  onChange={handlePhotoUpload}
                  className="block w-full text-xs text-ink-700 file:mr-3 file:rounded-lg file:border-0 file:bg-crimson-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-crimson-700"
                />
                {uploadingPhoto && <p className="mt-1 text-xs text-crimson-700">Mengunggah...</p>}
                {candidateForm.photo_url && (
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-parchment-200 bg-white p-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={candidateForm.photo_url}
                        alt="Pratinjau foto paslon"
                        className="h-12 w-12 shrink-0 rounded-lg border border-parchment-300 object-cover"
                      />
                      <span className="truncate text-xs font-medium text-gold-700">{candidateForm.photo_url}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-crimson-500/30 bg-crimson-50 px-2.5 py-1.5 text-xs font-semibold text-crimson-700 hover:bg-crimson-100"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  Visi
                </label>
                <textarea
                  rows={2}
                  value={candidateForm.vision}
                  onChange={(e) => setCandidateForm({ ...candidateForm, vision: e.target.value })}
                  className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  Misi (1 baris per poin)
                </label>
                <textarea
                  rows={4}
                  value={candidateForm.mission}
                  onChange={(e) => setCandidateForm({ ...candidateForm, mission: e.target.value })}
                  className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCandidateModalOpen(false)}
                  className="flex-1 rounded-xl border border-parchment-300 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 hover:bg-parchment-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-crimson-700 px-4 py-2.5 text-sm font-bold text-parchment-50 hover:bg-crimson-800"
                >
                  {candidateForm.id ? 'Simpan Perubahan' : 'Tambah Paslon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal CRUD Pemilih */}
      {voterModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/65 p-4 backdrop-blur-[1px]"
          onClick={() => setVoterModalOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-gold-300 bg-parchment-50 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 bg-crimson-700 px-6 py-4 text-parchment-50">
              <div>
                <p className="font-serif text-[10px] font-bold uppercase tracking-[0.26em] text-gold-300">
                  Suffragatores
                </p>
                <h2 className="font-serif text-xl font-bold">
                  {voterForm.id ? 'Edit Data Pemilih' : 'Tambah Pemilih Baru'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setVoterModalOpen(false)}
                className="rounded-lg p-1.5 text-crimson-100 hover:bg-crimson-800 hover:text-white"
                aria-label="Tutup"
              >
                <IconClose className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVoter} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  NIS / NIP
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 2026011"
                  value={voterForm.nis}
                  onChange={(e) => setVoterForm({ ...voterForm, nis: e.target.value })}
                  className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nama lengkap pemilih"
                  value={voterForm.name}
                  onChange={(e) => setVoterForm({ ...voterForm, name: e.target.value })}
                  className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink-700">
                  Kelas
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: X-A"
                  value={voterForm.class_name}
                  onChange={(e) => setVoterForm({ ...voterForm, class_name: e.target.value })}
                  className="w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              {!voterForm.id && (
                <p className="text-xs text-ink-500">
                  Token unik sekali pakai akan dibuat otomatis setelah pemilih ditambahkan.
                </p>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setVoterModalOpen(false)}
                  className="flex-1 rounded-xl border border-parchment-300 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 hover:bg-parchment-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-crimson-700 px-4 py-2.5 text-sm font-bold text-parchment-50 hover:bg-crimson-800"
                >
                  {voterForm.id ? 'Simpan Perubahan' : 'Tambah Pemilih'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Info Ekspor Excel (3 Sheet) */}
      {excelModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/65 p-4 backdrop-blur-[1px]"
          onClick={() => exporting !== 'excel' && setExcelModalOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border-2 border-gold-300 bg-parchment-50 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 bg-crimson-700 px-6 py-4 text-parchment-50">
              <div>
                <p className="font-serif text-[10px] font-bold uppercase tracking-[0.26em] text-gold-300">
                  Tabula Excel (.xlsx)
                </p>
                <h2 className="font-serif text-xl font-bold">Ekspor Laporan Hasil Pemilihan</h2>
                <p className="text-xs text-crimson-100">
                  File <strong>hasil-pilketos.xlsx</strong> berisi 3 sheet terstruktur
                </p>
              </div>
              <button
                type="button"
                disabled={exporting === 'excel'}
                onClick={() => setExcelModalOpen(false)}
                className="rounded-lg p-1.5 text-crimson-100 hover:bg-crimson-800 hover:text-white disabled:opacity-50"
                aria-label="Tutup"
              >
                <IconClose className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 p-6">
              {[
                {
                  num: 'I',
                  name: 'Ringkasan',
                  desc: 'Judul pemilihan, nama sekolah, periode, status sesi, waktu ekspor, total DPT, suara masuk, belum memilih, dan persentase partisipasi.'
                },
                {
                  num: 'II',
                  name: 'Hasil Paslon',
                  desc: 'Nomor urut, nama calon ketua & wakil ketua, jumlah suara yang diperoleh, serta persentase perolehan suara setiap paslon.'
                },
                {
                  num: 'III',
                  name: 'Partisipasi Kelas',
                  desc: 'Rekapitulasi per kelas mencakup total pemilih, jumlah sudah memilih, belum memilih, dan persentase partisipasi.'
                }
              ].map((sheet) => (
                <div
                  key={sheet.num}
                  className="flex items-start gap-3.5 rounded-xl border border-parchment-300 bg-white p-3.5"
                >
                  <div className="roman-seal flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-serif text-xs font-bold text-gold-300">
                    {sheet.num}
                  </div>
                  <div className="min-w-0">
                    <div className="font-serif text-sm font-bold text-ink-900">
                      Sheet {sheet.num}: {sheet.name}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{sheet.desc}</p>
                  </div>
                </div>
              ))}

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  disabled={exporting === 'excel'}
                  onClick={() => setExcelModalOpen(false)}
                  className="flex-1 rounded-xl border border-parchment-300 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 hover:bg-parchment-100 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={exporting === 'excel'}
                  onClick={handleExportResultsExcel}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gold-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-gold-700 disabled:opacity-60"
                >
                  <IconSpreadsheet className="h-4 w-4" />
                  {exporting === 'excel' ? 'Membuat Excel...' : 'Unduh Excel (.xlsx)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Bagikan Token */}
      <ShareTokensModal
        open={shareOpen}
        tokens={issuedTokens}
        schoolName={stats?.settings?.school_name}
        title={stats?.settings?.election_title}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
}
