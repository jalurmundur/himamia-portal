import { AlertCircle, ArrowLeft, IdCard, Info, Lock, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { LogoPair } from '../components/brand/LogoPair';
import { MoleculePattern } from '../components/brand/MoleculePattern';
import { APP_IDENTITY } from '../config/constants';
import { useAuth } from '../contexts/AuthContext';
import { isValidNimFormat, normalizeNim } from '../lib/nimAuth';

export function LoginPage() {
  const { configured, session, isApproved, signInWithNim } = useAuth();
  const navigate = useNavigate();

  const [nim, setNim] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (session) {
    return <Navigate to={isApproved ? '/dashboard' : '/menunggu-verifikasi'} replace />;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const cleanNim = normalizeNim(nim);
    if (!isValidNimFormat(cleanNim)) {
      setError('Format NIM tidak valid. Gunakan minimal 5 karakter tanpa spasi.');
      return;
    }

    setSubmitting(true);
    const res = await signInWithNim(cleanNim, password);
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }
    navigate('/dashboard', { replace: true });
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-navy px-4 py-10">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(8,127,140,0.32),transparent_48%),radial-gradient(circle_at_bottom_right,rgba(101,83,198,0.22),transparent_45%)]"
      />
      <MoleculePattern className="absolute right-0 top-0 h-80 w-auto opacity-75" />

      <div className="relative mx-auto w-full max-w-md">
        <Link
          to="/"
          className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-200 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Website Publik
        </Link>

        <div className="rounded-3xl border border-white/15 bg-white p-7 shadow-soft sm:p-8">
          <div className="flex flex-col items-center text-center">
            <LogoPair variant="light" size="md" showText={false} />
            <h1 className="mt-4 text-xl font-extrabold tracking-tight text-navy">
              Login Pengurus {APP_IDENTITY.orgShortName}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Masuk menggunakan <strong>NIM</strong> dan <strong>password</strong> untuk
              pengurus aktif yang telah disetujui admin.
            </p>
          </div>

          {!configured && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                Koneksi Supabase belum diatur. Salin <code>.env.example</code> menjadi{' '}
                <code>.env</code>, isi <code>VITE_SUPABASE_URL</code> &amp;{' '}
                <code>VITE_SUPABASE_ANON_KEY</code>, lalu jalankan migrasi SQL Tahap 3.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="login-nim"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                NIM (Nomor Induk Mahasiswa)
              </label>
              <div className="relative">
                <IdCard
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="login-nim"
                  type="text"
                  inputMode="numeric"
                  autoComplete="username"
                  required
                  value={nim}
                  onChange={(e) => setNim(e.target.value.replace(/\s+/g, ''))}
                  placeholder="Contoh: 230611001"
                  className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm text-navy placeholder:text-slate-400 focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm text-navy placeholder:text-slate-400 focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !configured}
              className="btn-primary w-full py-2.5"
            >
              {submitting ? 'Memproses...' : 'Masuk ke Sistem Internal'}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-100 pt-5 text-center">
            <p className="text-xs text-slate-600">Belum memiliki akun pengurus?</p>
            <Link
              to="/daftar"
              className="btn-secondary mt-2.5 w-full py-2 text-xs sm:text-sm"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Daftar Akun Pengurus
            </Link>
          </div>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-500">
            Lupa password? Hubungi Admin untuk reset password. Pengunjung umum tidak
            perlu akun untuk melihat website publik.
          </p>
        </div>
      </div>
    </div>
  );
}
