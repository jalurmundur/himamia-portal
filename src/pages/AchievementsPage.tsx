import { Award, Medal, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { APP_IDENTITY } from '../config/constants';
import { formatDateID } from '../lib/formatters';
import { supabase } from '../lib/supabase';
import type {
  DbOrganizationAchievement,
  DbPeriod,
  PublicAwardWinner,
} from '../types/database';

export function AchievementsPage() {
  const [periods, setPeriods] = useState<DbPeriod[]>([]);
  const [periodId, setPeriodId] = useState<string>('');
  const [winners, setWinners] = useState<PublicAwardWinner[]>([]);
  const [achievements, setAchievements] = useState<DbOrganizationAchievement[]>([]);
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
    Promise.all([
      supabase
        .from('public_award_winners')
        .select('*')
        .eq('period_id', periodId)
        .order('category_name')
        .order('rank_position'),
      supabase
        .from('organization_achievements')
        .select('*')
        .eq('period_id', periodId)
        .eq('is_published', true)
        .order('achieved_date', { ascending: false }),
    ]).then(([wRes, aRes]) => {
      setWinners((wRes.data as PublicAwardWinner[] | null) ?? []);
      setAchievements((aRes.data as DbOrganizationAchievement[] | null) ?? []);
      setLoading(false);
    });
  }, [periodId]);

  const activePeriodName =
    periods.find((p) => p.id === periodId)?.name ?? APP_IDENTITY.defaultPeriod;

  return (
    <div>
      <PageHeader
        goldAccent
        eyebrow="Apresiasi & Capaian"
        title="Prestasi & HIMAMIA Awards"
        description="Menampilkan prestasi organisasi, capaian pengurus yang telah disetujui, serta pemenang HIMAMIA Awards yang resmi dipublikasikan."
      >
        <div className="flex flex-wrap items-center gap-2">
          {periods.length === 0 ? (
            <span className="rounded-full border border-goldaccent bg-goldaccent px-4 py-1.5 text-xs font-semibold text-navy-deep">
              Periode {APP_IDENTITY.defaultPeriod}
            </span>
          ) : (
            periods.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodId(p.id)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  periodId === p.id
                    ? 'border-goldaccent bg-goldaccent text-navy-deep'
                    : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                Periode {p.name}
              </button>
            ))
          )}
        </div>
      </PageHeader>

      <section className="container-page py-12 sm:py-16">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="card-surface p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-goldaccent-soft text-goldaccent-dark">
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-navy">Prestasi Organisasi</h2>
                <p className="text-xs text-slate-500">Periode {activePeriodName}</p>
              </div>
            </div>
            <div className="mt-5 space-y-3">
              {loading ? (
                <p className="text-sm text-slate-500">Memuat prestasi...</p>
              ) : achievements.length === 0 ? (
                <EmptyState
                  icon={Trophy}
                  accent="gold"
                  title="Belum ada prestasi organisasi"
                  description="Capaian resmi HIMAMIA UMC dan pengurus yang disetujui untuk ditampilkan publik akan muncul di sini."
                />
              ) : (
                achievements.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-2xl border border-goldaccent/30 bg-goldaccent-soft/40 p-4"
                  >
                    {a.rank_label && (
                      <span className="inline-flex rounded-full bg-goldaccent px-2.5 py-0.5 text-[11px] font-bold text-navy-deep">
                        {a.rank_label}
                      </span>
                    )}
                    <h3 className="mt-2 text-base font-bold text-navy">{a.title}</h3>
                    <p className="text-xs font-semibold text-tealbrand-dark">
                      {a.recipient_name}
                    </p>
                    {a.description && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {a.description}
                      </p>
                    )}
                    {a.achieved_date && (
                      <p className="mt-2 text-[11px] text-slate-400">
                        {formatDateID(a.achieved_date)}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card-surface p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-goldaccent-soft text-goldaccent-dark">
                <Award className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-navy">Pemenang HIMAMIA Awards</h2>
                <p className="text-xs text-slate-500">Periode {activePeriodName}</p>
              </div>
            </div>
            <div className="mt-5 space-y-3">
              {loading ? (
                <p className="text-sm text-slate-500">Memuat pemenang...</p>
              ) : winners.length === 0 ? (
                <EmptyState
                  icon={Award}
                  accent="gold"
                  title="Belum ada hasil HIMAMIA Awards"
                  description="Halaman ini hanya menampilkan pemenang yang sudah disetujui dan dipublikasikan. Proses nominasi, voting, dan penilaian berlangsung secara internal."
                />
              ) : (
                winners.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-start gap-3 rounded-2xl border border-goldaccent/35 bg-gradient-to-br from-goldaccent-soft/50 to-white p-4"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-goldaccent text-navy-deep">
                      <Medal className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-goldaccent-dark">
                        {w.category_name} · Peringkat {w.rank_position}
                      </p>
                      <h3 className="mt-0.5 text-base font-extrabold text-navy">
                        {w.recipient_name}
                      </h3>
                      {w.department_name && (
                        <p className="text-xs text-slate-600">{w.department_name}</p>
                      )}
                      {w.description && (
                        <p className="mt-1 text-xs text-slate-600">{w.description}</p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
