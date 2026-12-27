import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  CalendarClock,
  Camera,
  ChevronRight,
  FlaskConical,
  LogIn,
  Megaphone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { MoleculePattern } from '../components/brand/MoleculePattern';
import { EmptyState } from '../components/ui/EmptyState';
import { SectionHeading } from '../components/ui/SectionHeading';
import { APP_IDENTITY, FIXED_DEPARTMENTS } from '../config/constants';
import {
  DEPARTMENT_ACCENT_STYLES,
  DEPARTMENT_ICON_MAP,
} from '../lib/departmentStyles';

const cardReveal = {
  hidden: { opacity: 0, y: 14 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, delay: Math.min(i * 0.05, 0.25) },
  }),
};

export function HomePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_82%_20%,rgba(8,127,140,0.34),transparent_48%),radial-gradient(circle_at_12%_85%,rgba(101,83,198,0.22),transparent_45%),radial-gradient(circle_at_50%_110%,rgba(198,163,90,0.14),transparent_40%)]"
        />
        <MoleculePattern className="absolute -right-24 top-6 h-[340px] w-auto opacity-85 lg:-right-8 lg:h-[420px]" />

        <div className="container-page relative grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-goldaccent/40 bg-goldaccent/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-goldaccent-soft">
              <Sparkles className="h-3.5 w-3.5 text-goldaccent" aria-hidden="true" />
              Portal Resmi • Periode {APP_IDENTITY.defaultPeriod}
            </span>

            <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              {APP_IDENTITY.orgFullName}{' '}
              <span className="text-tealbrand-soft">{APP_IDENTITY.universityName}</span>
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              {APP_IDENTITY.tagline} Pusat informasi resmi organisasi mengenai bidang
              kepengurusan, program kerja, prestasi, serta dokumentasi kegiatan yang
              tersusun rapi lintas periode.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/program-kerja" className="btn-primary px-6 py-3">
                Lihat Program Kerja
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/tentang" className="btn-ghost-light px-6 py-3">
                Tentang HIMAMIA
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <FlaskConical className="h-4 w-4 text-tealbrand-soft" aria-hidden="true" />
                5 Bidang Tetap Organisasi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-goldaccent" aria-hidden="true" />
                Arsip Lintas Periode Kepengurusan
              </span>
            </div>
          </div>

          {/* Kartu Identitas Logo */}
          <div className="lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className="mx-auto max-w-md rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md sm:p-8"
            >
              <div className="flex items-center justify-center gap-5">
                <div className="flex h-28 w-28 items-center justify-center rounded-2xl bg-white/95 p-2.5 shadow-soft sm:h-32 sm:w-32">
                  <img
                    src={APP_IDENTITY.logos.himamia}
                    alt="Logo HIMAMIA UMC"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="h-16 w-px bg-white/25" aria-hidden="true" />
                <div className="flex h-28 w-28 items-center justify-center rounded-2xl bg-white/95 p-2.5 shadow-soft sm:h-32 sm:w-32">
                  <img
                    src={APP_IDENTITY.logos.umc}
                    alt="Logo Universitas Muhammadiyah Cirebon"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>

              <div className="mt-6 border-t border-white/15 pt-5 text-center">
                <p className="text-sm font-bold tracking-wide text-white">
                  {APP_IDENTITY.orgShortName}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  Identitas utama HIMAMIA bersanding dengan institusi pendamping{' '}
                  {APP_IDENTITY.universityName}.
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Pengenalan Singkat */}
      <section className="container-page py-16 sm:py-20">
        <div className="card-surface overflow-hidden p-7 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-tealbrand">
                Mengenal Organisasi
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
                Rumah Kolaborasi Mahasiswa Kimia yang Profesional dan Berkelanjutan
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                {APP_IDENTITY.appName} menghadirkan wajah publik resmi HIMAMIA UMC
                sekaligus fondasi dokumentasi kegiatan lintas generasi. Setiap periode
                kepengurusan dapat mewariskan rekam jejak program kerja, prestasi, dan
                dokumentasi tanpa kehilangan riwayat sebelumnya.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/tentang" className="btn-secondary">
                  Profil Lengkap
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link to="/pengumuman" className="btn-secondary">
                  <Megaphone className="h-4 w-4 text-indigoaccent" aria-hidden="true" />
                  Pengumuman Publik
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5">
              <div className="rounded-2xl border border-slate-200/80 bg-surface p-4">
                <p className="text-xs font-semibold text-tealbrand-dark">Fokus Utama</p>
                <p className="mt-1 text-sm font-bold text-navy">
                  Keilmuan, Sosial & Kaderisasi
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-surface p-4">
                <p className="text-xs font-semibold text-indigoaccent-dark">Struktur</p>
                <p className="mt-1 text-sm font-bold text-navy">5 Bidang Tetap Resmi</p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-surface p-4">
                <p className="text-xs font-semibold text-goldaccent-dark">Penghargaan</p>
                <p className="mt-1 text-sm font-bold text-navy">
                  Prestasi & HIMAMIA Awards
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-surface p-4">
                <p className="text-xs font-semibold text-navy">Keberlanjutan</p>
                <p className="mt-1 text-sm font-bold text-navy">
                  Riwayat Lintas Periode
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Kartu 5 Bidang */}
      <section className="bg-white py-16 sm:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Struktur Organisasi"
            title="Lima Bidang Tetap HIMAMIA"
            description="Setiap bidang memiliki fokus kontribusi yang jelas dan bekerja sama menyukseskan visi HIMAMIA UMC pada setiap periode kepengurusan."
            action={
              <Link to="/bidang" className="btn-secondary">
                Semua Bidang
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FIXED_DEPARTMENTS.map((dept, index) => {
              const Icon = DEPARTMENT_ICON_MAP[dept.iconName];
              const style = DEPARTMENT_ACCENT_STYLES[dept.accent];
              return (
                <motion.div
                  key={dept.id}
                  custom={index}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.2 }}
                  variants={cardReveal}
                  className="h-full"
                >
                  <Link
                    to={`/bidang/${dept.slug}`}
                    className={`group flex h-full flex-col rounded-2xl border border-surface-border bg-surface/50 p-6 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-soft ${style.borderHover}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.iconBg} ${style.iconText}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${style.badge}`}
                      >
                        {dept.shortName}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold leading-snug text-navy group-hover:text-tealbrand-dark">
                      {dept.name}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                      {dept.summary}
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-tealbrand">
                      Lihat profil bidang
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Program Kerja Terbaru */}
      <section className="container-page py-16 sm:py-20">
        <SectionHeading
          eyebrow="Agenda Organisasi"
          title="Program Kerja Terbaru"
          description="Program kerja yang telah disetujui dan dipublikasikan untuk masyarakat umum."
          action={
            <Link to="/program-kerja" className="btn-secondary">
              Lihat Semua
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
        <div className="mt-8">
          <EmptyState
            icon={CalendarClock}
            title="Belum ada program kerja yang dipublikasikan"
            description="Daftar program kerja akan tampil otomatis setelah pengurus mempublikasikan data resmi pada sistem."
          />
        </div>
      </section>

      {/* Dokumentasi & Prestasi */}
      <section className="bg-white py-16 sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Arsip Visual"
              title="Dokumentasi Kegiatan"
              description="Rekam jejak kegiatan organisasi yang dibagikan kepada publik."
              action={
                <Link
                  to="/dokumentasi"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-tealbrand hover:text-tealbrand-dark"
                >
                  Selengkapnya
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              }
            />
            <div className="mt-6">
              <EmptyState
                icon={Camera}
                accent="indigo"
                title="Belum ada dokumentasi kegiatan"
                description="Foto dan ringkasan kegiatan publik akan muncul di sini setelah diterbitkan oleh bidang terkait."
              />
            </div>
          </div>

          <div>
            <SectionHeading
              eyebrow="Apresiasi"
              title="Prestasi & HIMAMIA Awards"
              description="Capaian organisasi, pengurus berprestasi, dan pemenang yang telah dipublikasikan."
              action={
                <Link
                  to="/prestasi"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-goldaccent-dark hover:text-goldaccent"
                >
                  Selengkapnya
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              }
            />
            <div className="mt-6">
              <EmptyState
                icon={Award}
                accent="gold"
                title="Belum ada prestasi yang dipublikasikan"
                description="Daftar prestasi resmi dan pemenang HIMAMIA Awards yang disetujui akan ditampilkan di halaman ini."
              />
            </div>
          </div>
        </div>
      </section>

      {/* CTA Login Pengurus */}
      <section className="container-page py-16 sm:py-20">
        <div className="relative overflow-hidden rounded-3xl bg-navy px-6 py-12 text-center text-white sm:px-12 sm:py-14">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(8,127,140,0.32),transparent_50%),radial-gradient(circle_at_80%_80%,rgba(198,163,90,0.20),transparent_45%)]"
          />
          <MoleculePattern className="absolute -left-16 bottom-0 h-52 w-auto opacity-70" />
          <div className="relative mx-auto max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-goldaccent">
              Area Khusus Pengurus
            </p>
            <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Pengurus Aktif {APP_IDENTITY.orgShortName}?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-200 sm:text-base">
              Pengelolaan internal hanya tersedia bagi pengurus yang memiliki akun aktif
              dan telah diverifikasi oleh admin. Pengunjung umum tetap dapat mengakses
              seluruh informasi publik tanpa login.
            </p>
            <div className="mt-7 flex justify-center">
              <Link to="/login" className="btn-primary px-6 py-3">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Login Pengurus
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
