import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

function FullScreenLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-tealbrand/20 border-t-tealbrand" />
        <p className="text-sm font-medium text-slate-600">Memeriksa sesi akun...</p>
      </div>
    </div>
  );
}

export function RequireAuth() {
  const { loading, session } = useAuth();
  if (loading) return <FullScreenLoading />;
  if (!session) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export function RequireApproved() {
  const { loading, session, isApproved } = useAuth();
  if (loading) return <FullScreenLoading />;
  if (!session) return <Navigate to="/login" replace />;
  if (!isApproved) return <Navigate to="/menunggu-verifikasi" replace />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { loading, isAdmin } = useAuth();
  if (loading) return <FullScreenLoading />;
  if (!isAdmin) {
    return (
      <div className="card-surface mx-auto max-w-lg p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-extrabold text-navy">Akses Ditolak</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Halaman ini hanya dapat dibuka oleh Admin atau Super Admin yang berwenang.
        </p>
        <Link to="/dashboard" className="btn-primary mt-5">
          Kembali ke Dashboard
        </Link>
      </div>
    );
  }
  return <Outlet />;
}
