import { AlertCircle, Clock, LogOut, RefreshCw, ShieldX, UserX } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { LogoPair } from '../components/brand/LogoPair';
import { MoleculePattern } from '../components/brand/MoleculePattern';
import { useAuth } from '../contexts/AuthContext';

export function PendingVerificationPage() {
  const { profile, profileError, isApproved, refreshProfile, signOut } = useAuth();
  const [checking, setChecking] = useState(false);
  const navigate = useNavigate();

  if (isApproved) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleRefresh() {
    setChecking(true);
    await refreshProfile();
    setChecking(false);
  }

  async function handleLogout() {
    await signOut();
    navigate('/login', { replace: true });
  }

  const status = profile?.account_status ?? 'pending';

  const config =
    status === 'rejected'
      ? {
          icon: ShieldX,
          iconWrap: 'bg-red-50 text-red-600',
          title: 'Pendaftaran Belum Disetujui',
          description:
            profile?.rejection_reason ??
            'Pendaftaran akun Anda ditolak oleh admin. Silakan hubungi pengurus inti atau admin untuk informasi lebih lanjut.',
        }
      : status === 'inactive'
      ? {
          icon: UserX,
          iconWrap: 'bg-slate-100 text-slate-600',
          title: 'Akun Sedang Dinonaktifkan',
          description:
            'Akun Anda saat ini tidak aktif sehingga tidak dapat membuka sistem internal. Silakan hubungi admin jika ini keliru.',
        }
      : {
          icon: Clock,
          iconWrap: 'bg-amber-50 text-amber-600',
          title: 'Menunggu Persetujuan Admin',
          description:
            'Akun Anda berhasil terdaftar dan sedang menunggu verifikasi dari admin HIMAMIA. Anda belum dapat mengakses menu internal sebelum akun disetujui.',
        };

  const Icon = config.icon;

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-navy px-4 py-10">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(8,127,140,0.30),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(198,163,90,0.18),transparent_45%)]"
      />
      <MoleculePattern className="absolute right-0 bottom-0 h-72 w-auto opacity-75" />

      <div className="relative mx-auto w-full max-w-md rounded-3xl border border-white/15 bg-white p-7 text-center shadow-soft sm:p-8">
        <div className="flex justify-center">
          <LogoPair variant="light" size="sm" showText={false} />
        </div>

        <div
          className={`mx-auto mt-6 flex h-14 w-14 items-center justify-center rounded-2xl ${config.iconWrap}`}
        >
          <Icon className="h-7 w-7" aria-hidden="true" />
        </div>

        <h1 className="mt-4 text-xl font-extrabold text-navy">{config.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{config.description}</p>

        {profileError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-left text-xs leading-relaxed text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Gagal membaca status profil:</strong> {profileError}
            </span>
          </div>
        )}

        {profile && (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-surface p-4 text-left text-xs">
            <div className="flex justify-between gap-2 py-1">
              <span className="text-slate-500">Nama</span>
              <span className="font-semibold text-navy">{profile.full_name}</span>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-200/70 py-1">
              <span className="text-slate-500">NIM</span>
              <span className="font-semibold text-navy">{profile.nim}</span>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-200/70 py-1">
              <span className="text-slate-500">Status</span>
              <span className="font-semibold capitalize text-amber-700">
                {status === 'pending'
                  ? 'Menunggu Verifikasi'
                  : status === 'rejected'
                  ? 'Ditolak'
                  : 'Nonaktif'}
              </span>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={checking}
            className="btn-primary flex-1"
          >
            <RefreshCw
              className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {checking ? 'Memeriksa...' : 'Cek Status Lagi'}
          </button>
          <button type="button" onClick={handleLogout} className="btn-secondary flex-1">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Keluar
          </button>
        </div>

        <Link
          to="/"
          className="mt-4 inline-block text-xs font-semibold text-tealbrand hover:underline"
        >
          Kembali ke Website Publik
        </Link>
      </div>
    </div>
  );
}
