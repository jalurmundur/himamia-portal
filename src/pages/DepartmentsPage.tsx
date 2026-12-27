import { ArrowRight, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader';
import { APP_IDENTITY, FIXED_DEPARTMENTS } from '../config/constants';
import {
  DEPARTMENT_ACCENT_STYLES,
  DEPARTMENT_ICON_MAP,
} from '../lib/departmentStyles';

export function DepartmentsPage() {
  return (
    <div>
      <PageHeader
        eyebrow={`Bidang & Anggota • Periode ${APP_IDENTITY.defaultPeriod}`}
        title="Lima Bidang Tetap HIMAMIA UMC"
        description="Pilih salah satu bidang untuk melihat deskripsi, fokus kerja, susunan pengurus yang dipublikasikan, serta riwayat program kerja."
      />

      <section className="container-page py-14 sm:py-16">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FIXED_DEPARTMENTS.map((dept) => {
            const Icon = DEPARTMENT_ICON_MAP[dept.iconName];
            const style = DEPARTMENT_ACCENT_STYLES[dept.accent];
            return (
              <Link
                key={dept.id}
                to={`/bidang/${dept.slug}`}
                className={`card-surface group flex h-full flex-col p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft ${style.borderHover}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl ${style.iconBg} ${style.iconText}`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${style.badge}`}
                  >
                    {dept.shortName}
                  </span>
                </div>

                <h2 className="mt-5 text-lg font-bold leading-snug text-navy group-hover:text-tealbrand-dark">
                  {dept.name}
                </h2>
                <p className="mt-2.5 flex-1 text-sm leading-relaxed text-slate-600">
                  {dept.summary}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Susunan anggota publik
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-tealbrand">
                    Detail
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        <p className="mt-8 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-xs leading-relaxed text-slate-600">
          Catatan privasi: Halaman publik hanya menampilkan nama koordinator dan anggota
          yang telah disetujui untuk dipublikasikan. Informasi internal seperti NIM dan
          data akun tidak ditampilkan kepada umum.
        </p>
      </section>
    </div>
  );
}
