import { motion, AnimatePresence } from 'framer-motion';
import { LogIn, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { APP_IDENTITY, FIXED_DEPARTMENTS, PUBLIC_NAV_LINKS } from '../../config/constants';
import { LogoPair } from '../brand/LogoPair';

export function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="container-page flex h-16 items-center justify-between gap-4 sm:h-[72px]">
          <Link
            to="/"
            className="rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tealbrand"
            aria-label="HIMAMIA Portal — Beranda"
          >
            <LogoPair variant="light" size="sm" />
          </Link>

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-1 lg:flex"
          >
            {PUBLIC_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-tealbrand-soft text-tealbrand-dark'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-navy'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="btn-primary hidden px-4 py-2 text-xs sm:inline-flex sm:text-sm"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Login Pengurus
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-navy transition hover:bg-slate-100 lg:hidden"
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.nav
              aria-label="Navigasi seluler"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-slate-200 bg-white lg:hidden"
            >
              <div className="container-page flex flex-col gap-1 py-3">
                {PUBLIC_NAV_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-tealbrand-soft text-tealbrand-dark'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
                <Link
                  to="/pengumuman"
                  className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  Pengumuman Publik
                </Link>
                <div className="mt-2 border-t border-slate-100 pt-3">
                  <Link to="/login" className="btn-primary w-full">
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    Login Pengurus
                  </Link>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          <Outlet />
        </motion.div>
      </main>

      <footer className="border-t border-navy-light bg-navy text-slate-300">
        <div className="container-page py-12">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <LogoPair variant="dark" size="md" />
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
                Website resmi {APP_IDENTITY.orgFullName} {APP_IDENTITY.universityName}.
                Wadah informasi organisasi, program kerja, prestasi, serta dokumentasi
                kegiatan yang berkelanjutan lintas periode.
              </p>
              <Link
                to="/login"
                className="btn-ghost-light mt-5 px-4 py-2 text-xs sm:text-sm"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Akses Sistem Internal Pengurus
              </Link>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-goldaccent">
                Navigasi Publik
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {PUBLIC_NAV_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-slate-300 transition-colors hover:text-white"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    to="/pengumuman"
                    className="text-slate-300 transition-colors hover:text-white"
                  >
                    Pengumuman Publik
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-goldaccent">
                Lima Bidang Tetap
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {FIXED_DEPARTMENTS.map((dept) => (
                  <li key={dept.id}>
                    <Link
                      to={`/bidang/${dept.slug}`}
                      className="text-slate-300 transition-colors hover:text-white"
                    >
                      {dept.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
            <p>
              © {new Date().getFullYear()} {APP_IDENTITY.orgFullName} —{' '}
              {APP_IDENTITY.universityName}.
            </p>
            <p>
              Periode aktif: <span className="font-semibold text-slate-200">{APP_IDENTITY.defaultPeriod}</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
