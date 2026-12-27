import {
  AlertCircle,
  Award,
  Calculator,
  CheckCircle2,
  Globe,
  Plus,
  Star,
  Trophy,
  Vote,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateTimeWIB, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type {
  DbAwardCandidate,
  DbAwardCategory,
  DbAwardResult,
  DbAwardScore,
  DbAwardVote,
  DbOrganizationAchievement,
  DbProfile,
} from '../../types/database';

export function AwardsPage() {
  const { user, isAdmin, roleCodes } = useAuth();
  const { selectedPeriodId, selectedPeriod } = usePeriod();
  const isCoreBoard = isAdmin || roleCodes.includes('core_board');

  const [tab, setTab] = useState<'voting' | 'penilaian' | 'kelola' | 'prestasi'>('voting');
  const [categories, setCategories] = useState<DbAwardCategory[]>([]);
  const [candidates, setCandidates] = useState<DbAwardCandidate[]>([]);
  const [myVotes, setMyVotes] = useState<DbAwardVote[]>([]);
  const [myScores, setMyScores] = useState<DbAwardScore[]>([]);
  const [results, setResults] = useState<DbAwardResult[]>([]);
  const [achievements, setAchievements] = useState<DbOrganizationAchievement[]>([]);
  const [profiles, setProfiles] = useState<DbProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form buat kategori
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [evalMode, setEvalMode] = useState<'mixed' | 'attendance_assisted'>('mixed');
  const [voteWeight, setVoteWeight] = useState('50');
  const [openAt, setOpenAt] = useState('');
  const [closeAt, setCloseAt] = useState('');

  // Form tambah kandidat
  const [candCatId, setCandCatId] = useState('');
  const [candUserId, setCandUserId] = useState('');
  const [candNote, setCandNote] = useState('');

  // Input nilai pengurus inti
  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});

  // Form prestasi organisasi
  const [achTitle, setAchTitle] = useState('');
  const [achRecipient, setAchRecipient] = useState('');
  const [achRank, setAchRank] = useState('');
  const [achDesc, setAchDesc] = useState('');
  const [achDate, setAchDate] = useState('');
  const [achPublished, setAchPublished] = useState(true);

  const loadData = useCallback(async () => {
    if (!supabase || !selectedPeriodId || !user) return;
    setLoading(true);
    const [cRes, candRes, vRes, sRes, rRes, aRes, pRes] = await Promise.all([
      supabase
        .from('award_categories')
        .select('*')
        .eq('period_id', selectedPeriodId)
        .order('created_at', { ascending: false }),
      supabase
        .from('award_candidates')
        .select('*, profile:profiles!award_candidates_user_id_fkey(id, full_name, nim)')
        .order('created_at'),
      supabase.from('award_votes').select('*').eq('voter_id', user.id),
      isCoreBoard
        ? supabase.from('award_scores').select('*').eq('judge_id', user.id)
        : Promise.resolve({ data: [] }),
      supabase
        .from('award_results')
        .select('*, candidate:award_candidates(*, profile:profiles!award_candidates_user_id_fkey(id, full_name, nim))')
        .order('rank_position'),
      supabase
        .from('organization_achievements')
        .select('*')
        .eq('period_id', selectedPeriodId)
        .order('created_at', { ascending: false }),
      supabase
        .from('profiles')
        .select('id, full_name, nim')
        .eq('account_status', 'approved')
        .eq('is_active', true)
        .order('full_name'),
    ]);

    const cats = (cRes.data as DbAwardCategory[] | null) ?? [];
    setCategories(cats);
    if (cats.length > 0 && !candCatId) setCandCatId(cats[0].id);
    setCandidates((candRes.data as DbAwardCandidate[] | null) ?? []);
    setMyVotes((vRes.data as DbAwardVote[] | null) ?? []);
    const scores = (sRes.data as DbAwardScore[] | null) ?? [];
    setMyScores(scores);
    const nextInputs: Record<string, string> = {};
    scores.forEach((s) => (nextInputs[s.candidate_id] = String(s.raw_score)));
    setScoreInputs(nextInputs);
    setResults((rRes.data as DbAwardResult[] | null) ?? []);
    setAchievements((aRes.data as DbOrganizationAchievement[] | null) ?? []);
    setProfiles((pRes.data as DbProfile[] | null) ?? []);
    setLoading(false);
  }, [selectedPeriodId, user, isCoreBoard, candCatId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !selectedPeriodId || !user) return;
    setFeedback(null);
    const vw = Number(voteWeight);
    const bw = 100 - vw;
    const { error } = await supabase.from('award_categories').insert({
      period_id: selectedPeriodId,
      name: catName.trim(),
      description: catDesc.trim(),
      eval_mode: evalMode,
      vote_weight_pct: vw,
      board_weight_pct: bw,
      voting_open_at: openAt ? new Date(openAt).toISOString() : null,
      voting_close_at: closeAt ? new Date(closeAt).toISOString() : null,
      created_by: user.id,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setCatName('');
    setCatDesc('');
    setFeedback({ type: 'ok', text: 'Kategori HIMAMIA Awards berhasil dibuat.' });
    await loadData();
  }

  async function handleAddCandidate(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user) return;
    setFeedback(null);
    const { error } = await supabase.from('award_candidates').insert({
      category_id: candCatId,
      user_id: candUserId,
      nomination_note: candNote.trim(),
      status: 'approved',
      nominated_by: user.id,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setCandUserId('');
    setCandNote('');
    setFeedback({ type: 'ok', text: 'Kandidat berhasil ditetapkan.' });
    await loadData();
  }

  async function handleVote(categoryId: string, candidateId: string) {
    if (!supabase) return;
    setFeedback(null);
    const { error } = await supabase.rpc('cast_award_vote', {
      p_category_id: categoryId,
      p_candidate_id: candidateId,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({ type: 'ok', text: 'Suara Anda berhasil direkam (1 suara per kategori).' });
    await loadData();
  }

  async function handleSaveScore(categoryId: string, candidateId: string) {
    if (!supabase) return;
    setFeedback(null);
    const val = Number(scoreInputs[candidateId]);
    if (Number.isNaN(val) || val < 0 || val > 100) {
      setFeedback({ type: 'err', text: 'Masukkan nilai angka antara 0 sampai 100.' });
      return;
    }
    const { error } = await supabase.rpc('submit_board_score', {
      p_category_id: categoryId,
      p_candidate_id: candidateId,
      p_raw_score: val,
      p_note: '',
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({ type: 'ok', text: 'Penilaian pengurus inti berhasil disimpan.' });
    await loadData();
  }

  async function handleCalculate(categoryId: string) {
    if (!supabase) return;
    setFeedback(null);
    const { data, error } = await supabase.rpc('calculate_award_results', {
      p_category_id: categoryId,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Skor akhir terhitung untuk ${data ?? 0} peringkat teratas. Silakan tinjau lalu klik Publikasikan jika disetujui.`,
    });
    await loadData();
  }

  async function handlePublish(categoryId: string, publish: boolean) {
    if (!supabase) return;
    setFeedback(null);
    const { error } = await supabase.rpc('publish_award_results', {
      p_category_id: categoryId,
      p_publish: publish,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({
      type: 'ok',
      text: publish
        ? 'Pemenang resmi disetujui dan dipublikasikan ke halaman /prestasi.'
        : 'Publikasi pemenang ditarik kembali ke internal.',
    });
    await loadData();
  }

  async function handleAddAchievement(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !selectedPeriodId || !user) return;
    setFeedback(null);
    const { error } = await supabase.from('organization_achievements').insert({
      period_id: selectedPeriodId,
      title: achTitle.trim(),
      recipient_name: achRecipient.trim(),
      rank_label: achRank.trim(),
      description: achDesc.trim(),
      achieved_date: achDate || null,
      is_published: achPublished,
      created_by: user.id,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setAchTitle('');
    setAchRecipient('');
    setAchRank('');
    setAchDesc('');
    setAchDate('');
    setFeedback({ type: 'ok', text: 'Prestasi organisasi berhasil ditambahkan.' });
    await loadData();
  }

  const voteMap = new Map(myVotes.map((v) => [v.category_id, v]));
  const scoreMap = new Map(myScores.map((s) => [s.candidate_id, s]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">HIMAMIA Awards &amp; Prestasi</h1>
        <p className="mt-1 text-sm text-slate-600">
          Periode {selectedPeriod?.name ?? '—'}. Penilaian menggabungkan voting pengurus
          (default 50%) dan penilaian pengurus inti (default 50%) dengan normalisasi
          seimbang 0–100.
        </p>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2 rounded-xl border p-3.5 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('voting')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'voting'
              ? 'bg-tealbrand text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Vote className="h-3.5 w-3.5" aria-hidden="true" />
          Voting Pengurus
        </button>
        {isCoreBoard && (
          <button
            type="button"
            onClick={() => setTab('penilaian')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === 'penilaian'
                ? 'bg-tealbrand text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            <Star className="h-3.5 w-3.5" aria-hidden="true" />
            Penilaian Pengurus Inti
          </button>
        )}
        {isAdmin && (
          <>
            <button
              type="button"
              onClick={() => setTab('kelola')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === 'kelola'
                  ? 'bg-tealbrand text-white'
                  : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
              Kelola Awards &amp; Hitung Skor
            </button>
            <button
              type="button"
              onClick={() => setTab('prestasi')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === 'prestasi'
                  ? 'bg-tealbrand text-white'
                  : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              Prestasi Organisasi
            </button>
          </>
        )}
      </div>

      {/* TAB VOTING */}
      {tab === 'voting' && (
        <div className="space-y-4">
          {loading ? (
            <div className="card-surface p-8 text-center text-sm text-slate-500">
              Memuat kategori penghargaan...
            </div>
          ) : categories.length === 0 ? (
            <EmptyState
              icon={Award}
              accent="gold"
              title="Belum ada kategori HIMAMIA Awards"
              description="Admin dapat menambahkan kategori penghargaan dan membuka periode voting."
            />
          ) : (
            categories.map((cat) => {
              const catCands = candidates.filter(
                (c) => c.category_id === cat.id && c.status === 'approved'
              );
              const myVote = voteMap.get(cat.id);
              const nowMs = Date.now();
              const isOpen =
                cat.voting_open_at &&
                cat.voting_close_at &&
                nowMs >= new Date(cat.voting_open_at).getTime() &&
                nowMs <= new Date(cat.voting_close_at).getTime();

              return (
                <div key={cat.id} className="card-surface p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-extrabold text-navy">{cat.name}</h2>
                      <p className="mt-1 text-xs text-slate-600">{cat.description}</p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Bobot: Voting {cat.vote_weight_pct}% · Pengurus Inti{' '}
                        {cat.board_weight_pct}% · Jadwal:{' '}
                        {formatDateTimeWIB(cat.voting_open_at)} s/d{' '}
                        {formatDateTimeWIB(cat.voting_close_at)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        isOpen
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isOpen ? 'Voting Dibuka' : 'Voting Tutup'}
                    </span>
                  </div>

                  {catCands.length === 0 ? (
                    <p className="mt-4 text-xs text-slate-500">
                      Belum ada kandidat ditetapkan.
                    </p>
                  ) : (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {catCands.map((cand) => {
                        const chosen = myVote?.candidate_id === cand.id;
                        return (
                          <div
                            key={cand.id}
                            className={`flex flex-col justify-between rounded-2xl border p-4 ${
                              chosen
                                ? 'border-goldaccent bg-goldaccent-soft/60'
                                : 'border-slate-200 bg-surface/60'
                            }`}
                          >
                            <div>
                              <p className="text-sm font-bold text-navy">
                                {cand.profile?.full_name}
                              </p>
                              <p className="text-xs text-slate-500">
                                {cand.nomination_note || 'Kandidat resmi'}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={!isOpen || Boolean(myVote)}
                              onClick={() => void handleVote(cat.id, cand.id)}
                              className={`mt-4 w-full rounded-xl px-3 py-2 text-xs font-semibold transition ${
                                chosen
                                  ? 'bg-goldaccent text-navy-deep'
                                  : 'btn-primary disabled:opacity-50'
                              }`}
                            >
                              {chosen
                                ? 'Pilihan Anda'
                                : myVote
                                ? 'Sudah Memilih'
                                : 'Pilih Kandidat'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB PENILAIAN PENGURUS INTI */}
      {tab === 'penilaian' && isCoreBoard && (
        <div className="space-y-4">
          {categories.map((cat) => {
            const catCands = candidates.filter(
              (c) => c.category_id === cat.id && c.status === 'approved'
            );
            return (
              <div key={cat.id} className="card-surface p-6">
                <h2 className="text-base font-extrabold text-navy">{cat.name}</h2>
                <p className="text-xs text-slate-500">
                  Berikan nilai skala 0–100 untuk masing-masing kandidat.
                </p>
                <div className="mt-4 space-y-2.5">
                  {catCands.map((cand) => (
                    <div
                      key={cand.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-surface px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-navy">
                          {cand.profile?.full_name}
                        </p>
                        {scoreMap.has(cand.id) && (
                          <p className="text-[11px] text-emerald-700">
                            Nilai tersimpan: {scoreMap.get(cand.id)?.raw_score}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={scoreInputs[cand.id] ?? ''}
                          onChange={(e) =>
                            setScoreInputs((prev) => ({
                              ...prev,
                              [cand.id]: e.target.value,
                            }))
                          }
                          placeholder="0-100"
                          className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-navy"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveScore(cat.id, cand.id)}
                          className="btn-primary px-3.5 py-1.5 text-xs"
                        >
                          Simpan Nilai
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB KELOLA ADMIN */}
      {tab === 'kelola' && isAdmin && (
        <div className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-2">
            <form onSubmit={handleCreateCategory} className="card-surface space-y-3 p-5">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-navy">
                <Plus className="h-4 w-4 text-tealbrand" aria-hidden="true" />
                Buat Kategori Awards
              </h2>
              <input
                required
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Contoh: Pengurus Paling Aktif"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Deskripsi singkat kategori"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={evalMode}
                  onChange={(e) => setEvalMode(e.target.value as typeof evalMode)}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                >
                  <option value="mixed">Voting + Penilaian Inti</option>
                  <option value="attendance_assisted">Berbantuan Data Absensi</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={voteWeight}
                  onChange={(e) => setVoteWeight(e.target.value)}
                  placeholder="Bobot Voting (%)"
                  title="Bobot Voting (%) — sisanya otomatis untuk Pengurus Inti"
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="datetime-local"
                  value={openAt}
                  onChange={(e) => setOpenAt(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                />
                <input
                  required
                  type="datetime-local"
                  value={closeAt}
                  onChange={(e) => setCloseAt(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                />
              </div>
              <button type="submit" className="btn-primary px-4 py-2 text-xs">
                Buat Kategori
              </button>
            </form>

            <form onSubmit={handleAddCandidate} className="card-surface space-y-3 p-5">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-navy">
                <Plus className="h-4 w-4 text-goldaccent-dark" aria-hidden="true" />
                Tetapkan Kandidat
              </h2>
              <select
                required
                value={candCatId}
                onChange={(e) => setCandCatId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                <option value="">Pilih kategori...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={candUserId}
                onChange={(e) => setCandUserId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                <option value="">Pilih pengurus...</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.nim})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={candNote}
                onChange={(e) => setCandNote(e.target.value)}
                placeholder="Catatan nominasi (opsional)"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
              <button type="submit" className="btn-primary px-4 py-2 text-xs">
                Tetapkan Kandidat
              </button>
            </form>
          </div>

          {/* Hasil & Publikasi */}
          {categories.map((cat) => {
            const catRes = results.filter((r) => r.category_id === cat.id);
            return (
              <div key={cat.id} className="card-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-navy">{cat.name}</h3>
                    <p className="text-xs text-slate-500">
                      Status: {cat.is_published ? 'Dipublikasikan ke Publik' : 'Internal'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCalculate(cat.id)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                      Hitung Skor 50:50
                    </button>
                    {catRes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void handlePublish(cat.id, !cat.is_published)}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        {cat.is_published ? 'Tarik Publikasi' : 'Setujui & Publikasikan'}
                      </button>
                    )}
                  </div>
                </div>

                {catRes.length > 0 && (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 uppercase text-slate-500">
                        <tr>
                          <th className="py-2 pr-4">Peringkat</th>
                          <th className="py-2 pr-4">Nama</th>
                          <th className="py-2 pr-4">Skor Voting (Norm.)</th>
                          <th className="py-2 pr-4">Skor Inti</th>
                          <th className="py-2">Skor Akhir</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {catRes.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2 pr-4 font-bold text-goldaccent-dark">
                              Juara {r.rank_position}
                            </td>
                            <td className="py-2 pr-4 font-semibold text-navy">
                              {r.candidate?.profile?.full_name}
                            </td>
                            <td className="py-2 pr-4">{r.normalized_vote_score}</td>
                            <td className="py-2 pr-4">{r.normalized_board_score}</td>
                            <td className="py-2 font-extrabold text-tealbrand">
                              {r.final_score}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB PRESTASI ORGANISASI */}
      {tab === 'prestasi' && isAdmin && (
        <div className="space-y-5">
          <form onSubmit={handleAddAchievement} className="card-surface space-y-3 p-6">
            <h2 className="text-base font-bold text-navy">Tambah Prestasi Organisasi / Pengurus</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                type="text"
                value={achTitle}
                onChange={(e) => setAchTitle(e.target.value)}
                placeholder="Nama prestasi / kompetisi"
                className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
              <input
                required
                type="text"
                value={achRecipient}
                onChange={(e) => setAchRecipient(e.target.value)}
                placeholder="Nama penerima / tim"
                className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
              <input
                type="text"
                value={achRank}
                onChange={(e) => setAchRank(e.target.value)}
                placeholder="Peringkat (mis. Juara 1 Nasional)"
                className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
              <input
                type="date"
                value={achDate}
                onChange={(e) => setAchDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
              <textarea
                rows={2}
                value={achDesc}
                onChange={(e) => setAchDesc(e.target.value)}
                placeholder="Deskripsi singkat"
                className="sm:col-span-2 rounded-xl border border-slate-200 bg-surface p-3 text-sm text-navy"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={achPublished}
                onChange={(e) => setAchPublished(e.target.checked)}
                className="rounded border-slate-300 text-tealbrand"
              />
              Publikasikan ke halaman Prestasi publik
            </label>
            <div className="flex justify-end">
              <button type="submit" className="btn-primary">
                Simpan Prestasi
              </button>
            </div>
          </form>

          {achievements.map((a) => (
            <div key={a.id} className="card-surface p-5">
              <span className="rounded-full bg-goldaccent-soft px-2.5 py-0.5 text-[11px] font-bold text-goldaccent-dark">
                {a.rank_label || 'Prestasi'} · {a.is_published ? 'Publik' : 'Draf'}
              </span>
              <h3 className="mt-2 text-base font-bold text-navy">{a.title}</h3>
              <p className="text-xs text-slate-600">
                Penerima: <strong>{a.recipient_name}</strong>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
