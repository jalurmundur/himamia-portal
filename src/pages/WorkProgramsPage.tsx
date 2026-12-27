import { CalendarClock, MapPin, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import {
  APP_IDENTITY,
  FIXED_DEPARTMENTS,
} from '../config/constants';
import { formatDateID } from '../lib/formatters';
import {
  WORK_PROGRAM_STATUS_BADGE,
  WORK_PROGRAM_STATUS_LABELS,
} from '../lib/labels';
import { supabase } from '../lib/supabase';
import type { DbPeriod, DbWorkProgram } from '../types/database';

type FilterTab = 'semua' | 'mendatang' | 'sedang_berjalan' | 'selesai';

const STATUS_TABS: { key: FilterTab; label: string }[] = [
  { key: 'semua', label: 'Semua Status' },
  { key: 'mendatang', label: 'Mendatang' },
  { key: 'sedang_berjalan', label: 'Sedang Berjalan' },
  { key: 'selesai', label: 'Selesai' },
];

export function WorkProgramsPage() {
  const [search, setSearch] = useState('');
  const [periods, setPeriods] = useState<DbPeriod[]>([]);
  const [periodId, setPeriodId] = useState<string>('');
  const [departmentSlug, setDepartmentSlug] = useState<string>('semua');
  const [tab, setTab] = useState<FilterTab>('semua');
  const [items, setItems] = useState<DbWorkProgram[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('periods')
      .select('*')
      .eq('is_archived', false)
      .order('start_date', { ascending: false })
      .then(({ data }) => {
        const list = (data as DbPeriod[] | null) ?? [];
        setPeriods(list);
        setPeriodId((list.find((p) => p.is_active) ?? list[0])?.id ?? '');
      });
  }, []);

  useEffect(() => {
    if (!supabase || !periodId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    supabase
      .from('work_programs')
      .select('*, department:departments(id, name, short_name, slug)')
      .eq('period_id', periodId)
      .eq('publish_status', 'published')
      .is('archived_at', null)
      .order('planned_date', { ascending: true })
      .then(({ data }) => {
        setItems((data as DbWorkProgram[] | null) ?? []);
        setLoading(false);
      });
  }, [periodId]);

  const filtered = items.filter((w) => {
    const matchDept = departmentSlug === 'semua' || w.department?.slug === departmentSlug;
    const matchTab =
      tab === 'semua' ||
      (tab === 'mendatang' && (w.progress_status === 'direncanakan' || w.progress_status === 'ditunda')) ||
      (tab === 'sedang_berjalan' && w.progress_status === 'sedang_berjalan') ||
      (tab === 'selesai' && w.progress_status === 'selesai');
    const q = search.trim().toLowerCase();
    const matchQ =
      q === '' ||
      w.name.toLowerCase().includes(q) ||
      w.description.toLowerCase().includes(q);
    return matchDept && matchTab && matchQ;
  });

  const activePeriodName =
    periods.find((p) => p.id === periodId)?.name ?? APP_IDENTITY.defaultPeriod;

  return (
    <div>
      <PageHeader
        eyebrow="Agenda & Riwayat"
        title="Program Kerja Publik"
        description="Daftar program kerja HIMAMIA UMC yang telah disetujui untuk dipublikasikan, dikelompokkan berdasarkan status pelaksanaan, bidang, dan periode."
      />

      <section className="container-page py-12 sm:py-16">
        <div className="card-surface p-5 sm:p-6">
          <div className="grid gap-4 md:grid-cols-12">
            <div className="md:col-span-5">
              <label
                htmlFor="proker-search"
                className="mb-1.5 block text-xs font-semibold text-slate-600"
              >
                Cari program kerja
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="proker-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ketik nama program kerja..."
                  className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm text-navy"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="proker-dept"
                className="mb-1.5 block text-xs font-semibold text-slate-600"
              >
                Bidang
              </label>
              <select
                id="proker-dept"
                value={departmentSlug}
                onChange={(e) => setDepartmentSlug(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm text-navy"
              >
                <option value="semua">Semua Bidang</option>
                {FIXED_DEPARTMENTS.map((d) => (
                  <option key={d.id} value={d.slug}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="proker-period"
                className="mb-1.5 block text-xs font-semibold text-slate-600"
              >
                Periode
              </label>
              <select
                id="proker-period"
                value={periodId}
                onChange={(e) => setPeriodId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm text-navy"
              >
                {periods.length === 0 ? (
                  <option value="">Periode {APP_IDENTITY.defaultPeriod}</option>
                ) : (
                  periods.map((p) => (
                    <option key={p.id} value={p.id}>
                      Periode {p.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {STATUS_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  tab === t.key
                    ? 'bg-tealbrand text-white'
                    : 'bg-surface text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="card-surface p-8 text-center text-sm text-slate-500">
              Memuat program kerja publik...
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title={`Belum ada program kerja dipublikasikan untuk periode ${activePeriodName}`}
              description="Hanya program kerja berstatus dipublikasikan yang akan muncul di halaman ini."
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((w) => (
                <article key={w.id} className="card-surface flex flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${WORK_PROGRAM_STATUS_BADGE[w.progress_status]}`}
                    >
                      {WORK_PROGRAM_STATUS_LABELS[w.progress_status]}
                    </span>
                    <span className="text-[11px] font-semibold text-tealbrand">
                      {w.department?.short_name}
                    </span>
                  </div>
                  <h2 className="mt-3 text-lg font-bold text-navy">{w.name}</h2>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">
                    {w.description || '—'}
                  </p>
                  <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <p className="inline-flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-tealbrand" aria-hidden="true" />
                      {formatDateID(w.executed_date ?? w.planned_date)}
                    </p>
                    {w.location && (
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-goldaccent-dark" aria-hidden="true" />
                        {w.location}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
