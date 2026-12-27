import {
  Building2,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  ShieldCheck,
  UserCheck,
  UserCircle,
  Users,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { supabase } from '../../lib/supabase';

export function DashboardPage() {
  const { profile, roles, memberships, isAdmin } = useAuth();
  const { selectedPeriod, selectedPeriodId } = usePeriod();
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [eventCount, setEventCount] = useState<number | null>(null);
  const [prokerCount, setProkerCount] = useState<number | null>(null);

  useEffect(() => {
    if (!supabase) return;
    if (isAdmin) {
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('account_status', 'pending')
        .then(({ count }) => setPendingCount(count ?? 0));
    }
    if (selectedPeriodId) {
      supabase
        .from('events')
        .select('id', { count: 'exact', head: true })
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .then(({ count }) => setEventCount(count ?? 0));

      supabase
        .from('work_programs')
        .select('id', { count: 'exact', head: true })
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .then(({ count }) => setProkerCount(count ?? 0));
    }
  }, [isAdmin, selectedPeriodId]);

  const currentMembership = memberships.find((m) => m.period?.is_active) ?? memberships[0];

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-navy p-6 text-white sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-goldaccent">
          Sistem Internal Pengurus • Periode {selectedPeriod?.name ?? '2026/2027'}
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Halo, {profile?.full_name}
        </h1>
        <p className="mt-1.5 text-sm text-slate-200">
          NIM {profile?.nim}
          {currentMembership?.position_title
            ? ` • ${currentMembership.position_title}`
            : ''}
          {currentMembership?.department?.name
            ? ` — ${currentMembership.department.name}`
            : ''}
        </p>

        {roles.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {roles.map((ur) => (
              <span
                key={ur.id}
                className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-tealbrand-soft"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {ur.role?.name ?? ur.role?.code}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Ringkasan Cepat Tahap 4 */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          to="/kegiatan"
          className="card-surface flex items-center gap-4 p-5 transition hover:border-tealbrand/40 hover:shadow-soft"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigoaccent-soft text-indigoaccent">
            <CalendarClock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Kegiatan Periode Ini</p>
            <p className="text-lg font-extrabold text-navy">
              {eventCount === null ? '—' : `${eventCount} Kegiatan`}
            </p>
          </div>
        </Link>

        <Link
          to="/program-kerja-internal"
          className="card-surface flex items-center gap-4 p-5 transition hover:border-tealbrand/40 hover:shadow-soft"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-tealbrand-soft text-tealbrand">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Program Kerja</p>
            <p className="text-lg font-extrabold text-navy">
              {prokerCount === null ? '—' : `${prokerCount} Program Kerja`}
            </p>
          </div>
        </Link>

        <Link
          to="/bidang-internal"
          className="card-surface flex items-center gap-4 p-5 transition hover:border-tealbrand/40 hover:shadow-soft"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-goldaccent-soft text-goldaccent-dark">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Ruang Internal</p>
            <p className="text-lg font-extrabold text-navy">5 Bidang Tetap</p>
          </div>
        </Link>
      </div>

      {isAdmin && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            to="/admin/verifikasi-akun"
            className="card-surface flex items-center justify-between gap-4 p-5 transition hover:border-tealbrand/40 hover:shadow-soft"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Menunggu Verifikasi
                </p>
                <p className="text-lg font-extrabold text-navy">
                  {pendingCount === null ? '—' : `${pendingCount} Pendaftar`}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-tealbrand">Tinjau →</span>
          </Link>

          <Link
            to="/admin/pengguna"
            className="card-surface flex items-center justify-between gap-4 p-5 transition hover:border-tealbrand/40 hover:shadow-soft"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-tealbrand-soft text-tealbrand">
                <Users className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Panel Admin</p>
                <p className="text-lg font-extrabold text-navy">
                  Kelola Pengguna &amp; Role
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-tealbrand">Buka →</span>
          </Link>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <Link
          to="/absensi"
          className="card-surface flex items-center gap-4 p-5 transition hover:border-tealbrand/40 hover:shadow-soft"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-tealbrand-soft text-tealbrand">
            <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Absensi GPS</p>
            <p className="text-base font-extrabold text-navy">
              Buka Absensi &amp; Rekap Kehadiran →
            </p>
          </div>
        </Link>
        <Link
          to="/keuangan"
          className="card-surface flex items-center gap-4 p-5 transition hover:border-tealbrand/40 hover:shadow-soft"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-goldaccent-soft text-goldaccent-dark">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Transparansi Kas</p>
            <p className="text-base font-extrabold text-navy">
              Buka Keuangan &amp; Tagihan →
            </p>
          </div>
        </Link>
      </div>

      <div className="card-surface flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <UserCircle className="h-8 w-8 text-tealbrand" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-bold text-navy">Keamanan Akun</h2>
            <p className="text-xs text-slate-600">
              Perbarui nama tampilan atau ganti password akun Anda kapan saja.
            </p>
          </div>
        </div>
        <Link to="/profil" className="btn-secondary">
          Buka Profil &amp; Password
        </Link>
      </div>
    </div>
  );
}
