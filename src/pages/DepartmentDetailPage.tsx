import {
  ArrowLeft,
  CalendarClock,
  Camera,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { APP_IDENTITY, FIXED_DEPARTMENTS } from '../config/constants';
import {
  DEPARTMENT_ACCENT_STYLES,
  DEPARTMENT_ICON_MAP,
} from '../lib/departmentStyles';
import { formatDateID } from '../lib/formatters';
import { supabase } from '../lib/supabase';
import type {
  DbDepartment,
  DbDepartmentPost,
  DbWorkProgram,
  PublicDepartmentMember,
} from '../types/database';
import { NotFoundPage } from './NotFoundPage';

export function DepartmentDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const dept = FIXED_DEPARTMENTS.find((d) => d.slug === slug);

  const [members, setMembers] = useState<PublicDepartmentMember[]>([]);
  const [prokers, setProkers] = useState<DbWorkProgram[]>([]);
  const [posts, setPosts] = useState<DbDepartmentPost[]>([]);

  useEffect(() => {
    if (!supabase || !slug) return;
    supabase
      .from('departments')
      .select('id')
      .eq('slug', slug)
      .maybeSingle()
      .then(async ({ data }) => {
        const deptRow = data as Pick<DbDepartment, 'id'> | null;
        if (!deptRow) return;
        const [mRes, wRes, pRes] = await Promise.all([
          supabase!
            .from('public_department_members')
            .select('*')
            .eq('department_id', deptRow.id),
          supabase!
            .from('work_programs')
            .select('*')
            .eq('department_id', deptRow.id)
            .eq('publish_status', 'published')
            .is('archived_at', null)
            .order('planned_date', { ascending: true }),
          supabase!
            .from('department_posts')
            .select('*')
            .eq('department_id', deptRow.id)
            .eq('status', 'published')
            .is('archived_at', null)
            .order('published_at', { ascending: false }),
        ]);
        setMembers((mRes.data as PublicDepartmentMember[] | null) ?? []);
        setProkers((wRes.data as DbWorkProgram[] | null) ?? []);
        setPosts((pRes.data as DbDepartmentPost[] | null) ?? []);
      });
  }, [slug]);

  if (!dept) {
    return <NotFoundPage />;
  }

  const Icon = DEPARTMENT_ICON_MAP[dept.iconName];
  const style = DEPARTMENT_ACCENT_STYLES[dept.accent];

  const upcoming = prokers.filter(
    (w) => w.progress_status === 'direncanakan' || w.progress_status === 'ditunda'
  );
  const ongoing = prokers.filter((w) => w.progress_status === 'sedang_berjalan');
  const completed = prokers.filter((w) => w.progress_status === 'selesai');

  return (
    <div>
      <PageHeader
        eyebrow={`Bidang Tetap • ${dept.shortName} • Periode ${APP_IDENTITY.defaultPeriod}`}
        title={dept.name}
        description={dept.description}
      >
        <Link
          to="/bidang"
          className="btn-ghost-light px-4 py-2 text-xs sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Daftar Bidang
        </Link>
      </PageHeader>

      <section className="container-page py-14 sm:py-16">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="card-surface p-6 sm:p-8 lg:col-span-7">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${style.iconBg} ${style.iconText}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-navy">Fokus &amp; Ruang Lingkup</h2>
                <p className="text-xs text-slate-500">
                  Arah kerja utama {dept.shortName}
                </p>
              </div>
            </div>

            <ul className="mt-6 space-y-3">
              {dept.focusAreas.map((area) => (
                <li
                  key={area}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 bg-surface px-4 py-3 text-sm text-slate-700"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-tealbrand"
                    aria-hidden="true"
                  />
                  <span>{area}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-surface p-6 sm:p-8 lg:col-span-5">
            <h2 className="text-lg font-bold text-navy">Susunan Pengurus Bidang</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Hanya menampilkan nama dan jabatan yang disetujui untuk dipublikasikan
              (tanpa NIM atau data internal).
            </p>
            <div className="mt-5">
              {members.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="Belum ada anggota dipublikasikan"
                  description="Nama koordinator dan anggota bidang akan tampil setelah admin menyetujui dan mempublikasikan struktur periode ini."
                />
              ) : (
                <ul className="space-y-2.5">
                  {members.map((m, idx) => (
                    <li
                      key={`${m.full_name}-${idx}`}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-surface px-4 py-2.5 text-sm"
                    >
                      <span className="font-semibold text-navy">{m.full_name}</span>
                      <span className="text-xs text-tealbrand">{m.position_title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Proker Bidang */}
        <div className="mt-10">
          <h2 className="text-xl font-extrabold text-navy">Program Kerja Bidang</h2>
          <p className="mt-1 text-sm text-slate-600">
            Pengelompokan program kerja yang akan dilaksanakan, sedang berjalan, dan
            riwayat yang telah selesai.
          </p>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {[
              { label: 'Akan Dilaksanakan', list: upcoming, badge: 'bg-indigoaccent-soft text-indigoaccent-dark', accent: 'indigo' as const },
              { label: 'Sedang Berjalan', list: ongoing, badge: 'bg-tealbrand-soft text-tealbrand-dark', accent: 'teal' as const },
              { label: 'Riwayat Selesai', list: completed, badge: 'bg-goldaccent-soft text-goldaccent-dark', accent: 'gold' as const },
            ].map((group) => (
              <div key={group.label} className="card-surface p-5">
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${group.badge}`}>
                  {group.label}
                </span>
                <div className="mt-4 space-y-3">
                  {group.list.length === 0 ? (
                    <EmptyState
                      icon={CalendarClock}
                      accent={group.accent}
                      title={`Belum ada ${group.label.toLowerCase()}`}
                      description="Program kerja terpublikasi milik bidang ini akan tampil di sini."
                    />
                  ) : (
                    group.list.map((w) => (
                      <div key={w.id} className="rounded-xl border border-slate-100 bg-surface p-3.5">
                        <h3 className="text-sm font-bold text-navy">{w.name}</h3>
                        <p className="mt-1 text-xs text-slate-600">{w.description || '—'}</p>
                        <p className="mt-2 text-[11px] text-slate-500">
                          {formatDateID(w.executed_date ?? w.planned_date)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Konten & Dokumentasi Publik Bidang */}
        <div className="mt-10">
          <h2 className="text-xl font-extrabold text-navy">
            Dokumentasi &amp; Laporan Publik
          </h2>
          <div className="mt-4">
            {posts.length === 0 ? (
              <EmptyState
                icon={Camera}
                title="Belum ada dokumentasi bidang"
                description="Dokumentasi foto dan ringkasan kegiatan publik milik bidang ini akan muncul di sini setelah diterbitkan."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {posts.map((p) => (
                  <article key={p.id} className="card-surface p-5">
                    <h3 className="text-base font-bold text-navy">{p.title}</h3>
                    <p className="mt-2 whitespace-pre-line text-sm text-slate-600">
                      {p.content}
                    </p>
                    <p className="mt-3 text-[11px] text-slate-400">
                      Dipublikasikan: {formatDateID(p.published_at)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
