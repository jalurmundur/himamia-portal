import {
  ArrowDownCircle,
  ArrowUpCircle,
  FileSpreadsheet,
  Landmark,
  Layers,
  LayoutGrid,
  Receipt,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';

export function FinanceLayout() {
  const { isAdmin, roleCodes } = useAuth();
  const { selectedPeriod } = usePeriod();

  const isFinanceManager = isAdmin || roleCodes.includes('treasurer');

  const tabs = [
    { label: 'Ringkasan Keuangan', to: '/keuangan', icon: LayoutGrid, end: true },
    { label: 'Kas Utama', to: '/keuangan/kas-utama', icon: Landmark, end: true },
    { label: 'Kas Kegiatan', to: '/keuangan/kas-kegiatan', icon: Layers, end: false },
    { label: 'Tagihan & Pembayaran', to: '/keuangan/tagihan', icon: Receipt, end: true },
    { label: 'Pemasukan', to: '/keuangan/pemasukan', icon: ArrowDownCircle, end: true },
    { label: 'Pengeluaran', to: '/keuangan/pengeluaran', icon: ArrowUpCircle, end: true },
    ...(isFinanceManager
      ? [{ label: 'Laporan Excel', to: '/keuangan/laporan', icon: FileSpreadsheet, end: true }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">Keuangan Organisasi</h1>
        <p className="mt-1 text-sm text-slate-600">
          Periode {selectedPeriod?.name ?? '—'}. Transparansi kas hanya terbuka untuk
          pengurus aktif yang telah diverifikasi.
        </p>
      </div>

      <nav
        aria-label="Submenu Keuangan"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-tealbrand text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`
              }
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {t.label}
            </NavLink>
          );
        })}
      </nav>

      <Outlet />
    </div>
  );
}
