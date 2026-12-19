import React, { useCallback, useEffect, useState } from 'react';
import {
  apiFetch,
  clearAdminSession,
  clearVoterSession,
  getAdminSession,
  getVoterSession
} from './api.js';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import BallotPage from './pages/BallotPage.jsx';
import ThankYouPage from './pages/ThankYouPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';

function readLocation() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || ''
  };
}

export default function App() {
  const [electionStatus, setElectionStatus] = useState(null);
  const [voterSession, setVoterSession] = useState(() => getVoterSession());
  const [adminSession, setAdminSession] = useState(() => getAdminSession());
  const [voteResult, setVoteResult] = useState(null);
  const [loc, setLoc] = useState(() => readLocation());

  const navigate = useCallback((to, { replace = false } = {}) => {
    const current = window.location.pathname + window.location.search;
    if (current !== to) {
      if (replace) {
        window.history.replaceState({}, '', to);
      } else {
        window.history.pushState({}, '', to);
      }
    }
    setLoc(readLocation());
  }, []);

  const loadStatus = useCallback(() => {
    apiFetch('/api/status')
      .then((data) => setElectionStatus(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const onPopState = () => setLoc(readLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Auth Guard / Redirect otomatis sesuai status login
  useEffect(() => {
    const path = loc.pathname;
    if (voteResult) return;

    // Jika SUDAH login lalu mengakses /login -> arahkan ke dashboard masing-masing
    if (path === '/login') {
      if (adminSession) {
        navigate('/admin', { replace: true });
      } else if (voterSession) {
        navigate('/vote', { replace: true });
      }
      return;
    }

    // Jika BELUM login lalu mengakses /admin -> arahkan ke /login?role=admin
    if (path.startsWith('/admin') && !adminSession) {
      navigate('/login?role=admin', { replace: true });
      return;
    }

    // Jika BELUM login lalu mengakses /vote -> arahkan ke /login
    if (path.startsWith('/vote') && !voterSession) {
      navigate('/login', { replace: true });
    }
  }, [loc.pathname, adminSession, voterSession, voteResult, navigate]);

  // Halaman sukses memilih (tanpa redirect otomatis)
  if (voteResult) {
    return (
      <ThankYouPage
        info={voteResult}
        electionStatus={electionStatus}
        onDone={() => {
          clearVoterSession();
          setVoterSession(null);
          setVoteResult(null);
          navigate('/', { replace: true });
        }}
      />
    );
  }

  // Protected: Admin Dashboard
  if (loc.pathname.startsWith('/admin')) {
    if (!adminSession) return null; // Akan diarahkan ke /login?role=admin oleh effect
    return (
      <AdminDashboardPage
        session={adminSession}
        pathname={loc.pathname}
        onNavigate={(to, opts) => navigate(to, opts)}
        onSettingsUpdated={loadStatus}
        onLogout={() => {
          clearAdminSession();
          setAdminSession(null);
          navigate('/login?role=admin', { replace: true });
        }}
      />
    );
  }

  // Protected: Bilik Suara Pemilih
  if (loc.pathname.startsWith('/vote')) {
    if (!voterSession) return null; // Akan diarahkan ke /login oleh effect
    return (
      <BallotPage
        session={voterSession}
        electionStatus={electionStatus}
        onVoteSuccess={(info) => {
          clearVoterSession();
          setVoterSession(null);
          setVoteResult(info);
        }}
        onLogout={() => {
          clearVoterSession();
          setVoterSession(null);
          navigate('/login', { replace: true });
        }}
      />
    );
  }

  // Halaman Auth tunggal di /login
  if (loc.pathname === '/login') {
    if (adminSession || voterSession) return null; // Akan diarahkan ke dashboard oleh effect
    const params = new URLSearchParams(loc.search);
    const initialRole = params.get('role') === 'admin' ? 'admin' : 'voter';
    return (
      <LoginPage
        initialRole={initialRole}
        electionStatus={electionStatus}
        onRoleChange={(nextRole) =>
          navigate(nextRole === 'admin' ? '/login?role=admin' : '/login', { replace: true })
        }
        onVoterLoginSuccess={(sess) => {
          setVoterSession(sess);
          navigate('/vote', { replace: true });
        }}
        onAdminLoginSuccess={(sess) => {
          setAdminSession(sess);
          navigate('/admin', { replace: true });
        }}
        onBackHome={() => navigate('/')}
      />
    );
  }

  // Public: Landing Page di /
  return (
    <LandingPage
      electionStatus={electionStatus}
      isLoggedIn={Boolean(adminSession || voterSession)}
      onGoLogin={(role = 'voter') => navigate(role === 'admin' ? '/login?role=admin' : '/login')}
      onGoDashboard={() => navigate(adminSession ? '/admin' : '/vote')}
    />
  );
}
