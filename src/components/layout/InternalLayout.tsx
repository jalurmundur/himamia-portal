import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Bell,
  Building2,
  CalendarClock,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  ShieldCheck,
  UserCheck,
  UserCircle,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { APP_IDENTITY } from '../../config/constants';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { supabase } from '../../lib/supabase';
import { LogoPair } from '../brand/LogoPair';

export function InternalLayout() {
  const { user, profile, roleCodes, isAdmin, isSuperAdmin, signOut } = useAuth();
  const { periods, selectedPeriodId, setSelectedPeriodId } = usePeriod();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
    if (!supabase || !user) return;
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false)
      .then(({ count }) => setUnreadCount(count ?? 0));
  }, [pathname, user]);

  async function handleLogout() {
    await signOut();
    navigate('/login', { replace: true });
  }

  const navItems = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, end: true },
    { label: 'Kegiatan & Panitia', to: '/kegiatan', icon: CalendarClock, end: false },
    { label: 'Absensi GPS', to: '/absensi', icon: ClipboardCheck, end: true },
    { label: 'Izin & Sakit', to: '/absensi/izin', icon: FileCheck2, end: true },
    { label: 'Keuangan', to: '/keuangan', icon: Wallet, end: false },
    { label: 'Administrasi Sekretaris', to: '/administrasi', icon: FileText, end: true },
    { label: 'Bidang & Ruang Internal', to: '/bidang-internal', icon: Building2, end: false },
    { label: 'Program Kerja', to: '/program-kerja-internal', icon: ClipboardList, end: false },
    { label: 'HIMAMIA Awards', to: '/awards', icon: Award, end: true },
    { label: 'Pengumuman', to: '/pengumuman-internal', icon: Megaphone, end: true },
    { label: 'Notifikasi', to: '/notifikasi', icon: Bell, end: true },
    { label: 'Profil & Password', to: '/profil', icon: UserCircle, end: true },
  ];

  const adminItems = isAdmin
    ? [
        { label: 'Verifikasi Akun', to: '/admin/verifikasi-akun', icon: UserCheck },
        { label: 'Manajemen Pengguna', to: '/admin/pengguna', icon: Users },
        { label: 'Manajemen Periode', to: '/admin/periode', icon: CalendarRange },
        { label: 'Audit Log', to: '/admin/audit-log', icon: History },
      ]
    : [];

  const primaryRoleLabel = isSuperAdmin
    ? 'Super Admin'
    : isAdmin
    ? 'Admin'
    : roleCodes.length > 0
    ? roleCodes[0].replace(/_/g, ' ')
    : 'Pengurus Aktif';

  const renderLinks = (compact: boolean) => (
    <div className="flex flex-col gap-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            title={compact ? item.label : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-tealbrand text-white'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              } ${compact ? 'justify-center px-2' : ''}`
            }
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            {!compact && <span className="truncate">{item.label}</span>}
          </NavLink>
        );
      })}

      {adminItems.length > 0 && (
        <div className="mt-4 border-t border-white/10 pt-4">
          {!compact && (
            <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-goldaccent">
              Panel Admin
            </p>
          )}
          <div className="flex flex-col gap-1">
            {adminItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={compact ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-tealbrand text-white'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    } ${compact ? 'justify-center px-2' : ''}`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Sidebar Desktop */}
      <aside
        className={`hidden shrink-0 flex-col bg-navy text-white transition-all duration-200 lg:flex ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <Link to="/dashboard" className="overflow-hidden">
            {collapsed ? (
              <img
                src={APP_IDENTITY.logos.himamia}
                alt="Logo HIMAMIA"
                className="mx-auto h-9 w-9 object-contain"
              />
            ) : (
              <LogoPair variant="dark" size="sm" />
            )}
          </Link>
        </div>

        <nav aria-label="Menu internal" className="flex-1 overflow-y-auto px-3 py-4">
          {renderLinks(collapsed)}
        </nav>

        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Ciutkan Sidebar</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className={`mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-200 transition hover:bg-red-500/20 hover:text-white ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Drawer Mobile */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-navy-deep/60 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-navy text-white lg:hidden"
            >
              <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
                <LogoPair variant="dark" size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Tutup menu"
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <nav aria-label="Menu internal seluler" className="flex-1 overflow-y-auto px-3 py-4">
                {renderLinks(false)}
              </nav>
              <div className="border-t border-white/10 p-3">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-200 transition hover:bg-red-500/20 hover:text-white"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Keluar dari Akun</span>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu internal"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-navy hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2">
              <label htmlFor="period-switcher" className="hidden text-xs font-medium text-slate-500 sm:inline">
                Periode:
              </label>
              <select
                id="period-switcher"
                value={selectedPeriodId}
                onChange={(e) => setSelectedPeriodId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-surface px-2.5 py-1.5 text-xs font-bold text-navy focus:border-tealbrand focus:bg-white focus:outline-none sm:text-sm"
              >
                {periods.length === 0 ? (
                  <option value="">{APP_IDENTITY.defaultPeriod}</option>
                ) : (
                  periods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.is_active ? ' (Aktif)' : p.is_archived ? ' (Arsip)' : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/notifikasi"
              aria-label="Notifikasi"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-surface text-navy hover:bg-slate-100"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
            <Link
              to="/"
              className="hidden rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-navy sm:inline-flex"
            >
              Website Publik
            </Link>
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-surface px-3 py-1.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-tealbrand-soft text-xs font-bold text-tealbrand-dark">
                {(profile?.full_name ?? 'P').slice(0, 1).toUpperCase()}
              </div>
              <div className="leading-tight">
                <p className="max-w-[120px] truncate text-xs font-bold text-navy sm:max-w-[200px]">
                  {profile?.full_name ?? 'Pengurus'}
                </p>
                <p className="hidden items-center gap-1 text-[11px] text-slate-500 sm:inline-flex">
                  <ShieldCheck className="h-3 w-3 text-tealbrand" aria-hidden="true" />
                  <span>{profile?.nim}</span> · <span>{primaryRoleLabel}</span>
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
