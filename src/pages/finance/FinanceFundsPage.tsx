import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Landmark,
  Layers,
  Plus,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateID, formatRupiah, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type { DbCashFund, DbEvent, DbTransaction } from '../../types/database';

export function FinanceFundsPage({ mode }: { mode: 'main' | 'event' }) {
  const { eventId } = useParams<{ eventId: string }>();
  const { isAdmin, roleCodes } = useAuth();
  const { selectedPeriodId } = usePeriod();
  const isFinanceManager = isAdmin || roleCodes.includes('treasurer');

  const [funds, setFunds] = useState<DbCashFund[]>([]);
  const [events, setEvents] = useState<DbEvent[]>([]);
  const [transactions, setTransactions] = useState<DbTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create event cash fund
  const [newEventId, setNewEventId] = useState('');
  const [newFundName, setNewFundName] = useState('');

  // Transfer antarkas
  const [srcFundId, setSrcFundId] = useState('');
  const [dstFundId, setDstFundId] = useState('');
  const [trAmount, setTrAmount] = useState('');
  const [trDate, setTrDate] = useState(new Date().toISOString().slice(0, 10));
  const [trDesc, setTrDesc] = useState('');

  const loadData = useCallback(async () => {
    if (!supabase || !selectedPeriodId) return;
    setLoading(true);
    const [fRes, eRes, tRes] = await Promise.all([
      supabase
        .from('cash_funds')
        .select('*, event:events(id, name)')
        .eq('period_id', selectedPeriodId)
        .eq('is_archived', false)
        .order('fund_type')
        .order('name'),
      supabase
        .from('events')
        .select('id, name')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('name'),
      supabase
        .from('transactions')
        .select('*, fund:cash_funds(id, name, fund_type)')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('transaction_date', { ascending: false }),
    ]);

    setFunds((fRes.data as DbCashFund[] | null) ?? []);
    setEvents((eRes.data as DbEvent[] | null) ?? []);
    setTransactions((tRes.data as DbTransaction[] | null) ?? []);
    setLoading(false);
  }, [selectedPeriodId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleEnsureMain() {
    if (!supabase || !selectedPeriodId) return;
    setFeedback(null);
    const { error } = await supabase.rpc('ensure_main_cash_fund', {
      p_period_id: selectedPeriodId,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({ type: 'ok', text: 'Kas Utama periode ini siap digunakan.' });
    await loadData();
  }

  async function handleCreateEventFund(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !newEventId) return;
    setFeedback(null);
    const { error } = await supabase.rpc('create_event_cash_fund', {
      p_event_id: newEventId,
      p_name: newFundName.trim() || null,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setNewEventId('');
    setNewFundName('');
    setFeedback({ type: 'ok', text: 'Kas kegiatan berhasil dibuat.' });
    await loadData();
  }

  async function handleTransfer(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setFeedback(null);
    const { error } = await supabase.rpc('transfer_between_funds', {
      p_source_fund_id: srcFundId,
      p_target_fund_id: dstFundId,
      p_amount: Number(trAmount),
      p_transaction_date: trDate,
      p_description: trDesc.trim(),
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setTrAmount('');
    setTrDesc('');
    setFeedback({
      type: 'ok',
      text: 'Transfer antarkas berhasil dicatat (tidak dihitung ganda sebagai pemasukan).',
    });
    await loadData();
  }

  const displayedFunds = funds.filter((f) => {
    if (mode === 'main') return f.fund_type === 'main';
    if (eventId) return f.fund_type === 'event' && f.event_id === eventId;
    return f.fund_type === 'event';
  });

  return (
    <div className="space-y-6">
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

      {mode === 'main' && isFinanceManager && displayedFunds.length === 0 && (
        <div className="card-surface flex items-center justify-between p-5">
          <p className="text-sm text-slate-600">
            Kas Utama untuk periode ini belum dibuat.
          </p>
          <button type="button" onClick={() => void handleEnsureMain()} className="btn-primary">
            Aktifkan Kas Utama
          </button>
        </div>
      )}

      {mode === 'event' && !eventId && isFinanceManager && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={handleCreateEventFund} className="card-surface space-y-3 p-5">
            <h2 className="inline-flex items-center gap-2 text-sm font-bold text-navy">
              <Plus className="h-4 w-4 text-tealbrand" aria-hidden="true" />
              Buat Kas Kegiatan Baru
            </h2>
            <select
              required
              value={newEventId}
              onChange={(e) => setNewEventId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
            >
              <option value="">Pilih kegiatan...</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newFundName}
              onChange={(e) => setNewFundName(e.target.value)}
              placeholder="Nama kas (opsional, mis. Kas MUSMA 2026)"
              className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
            />
            <button type="submit" className="btn-primary px-4 py-2 text-xs">
              Buat Kas Kegiatan
            </button>
          </form>

          {funds.length >= 2 && (
            <form onSubmit={handleTransfer} className="card-surface space-y-3 p-5">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-navy">
                <ArrowLeftRight className="h-4 w-4 text-indigoaccent" aria-hidden="true" />
                Transfer Dana Antarkas
              </h2>
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  required
                  value={srcFundId}
                  onChange={(e) => setSrcFundId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                >
                  <option value="">Dari kas...</option>
                  {funds.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={dstFundId}
                  onChange={(e) => setDstFundId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                >
                  <option value="">Ke kas...</option>
                  {funds.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  required
                  type="number"
                  min={1}
                  value={trAmount}
                  onChange={(e) => setTrAmount(e.target.value)}
                  placeholder="Nominal (Rp)"
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                />
                <input
                  required
                  type="date"
                  value={trDate}
                  onChange={(e) => setTrDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                />
              </div>
              <input
                required
                type="text"
                value={trDesc}
                onChange={(e) => setTrDesc(e.target.value)}
                placeholder="Keterangan transfer (mis. Subsidi dana awal MUSMA)"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
              />
              <button type="submit" className="btn-secondary px-4 py-2 text-xs">
                Catat Transfer Antarkas
              </button>
            </form>
          )}
        </div>
      )}

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat data kas...
        </div>
      ) : displayedFunds.length === 0 ? (
        <EmptyState
          icon={mode === 'main' ? Landmark : Layers}
          title={mode === 'main' ? 'Belum ada Kas Utama' : 'Belum ada Kas Kegiatan'}
          description="Bendahara dapat membuat kas kegiatan tersendiri di dalam submenu ini."
        />
      ) : (
        <div className="space-y-4">
          {displayedFunds.map((f) => {
            const fTx = transactions.filter((t) => t.cash_fund_id === f.id);
            const fIn = fTx
              .filter((t) => t.transaction_type === 'income' || t.transaction_type === 'transfer_in')
              .reduce((a, b) => a + Number(b.amount), 0);
            const fOut = fTx
              .filter((t) => t.transaction_type === 'expense' || t.transaction_type === 'transfer_out')
              .reduce((a, b) => a + Number(b.amount), 0);

            return (
              <div key={f.id} className="card-surface p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-lg font-extrabold text-navy">{f.name}</h3>
                    <p className="text-xs text-slate-500">
                      Masuk: {formatRupiah(fIn)} · Keluar: {formatRupiah(fOut)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Saldo Kas</p>
                    <p className="text-xl font-extrabold text-tealbrand">
                      {formatRupiah(fIn - fOut)}
                    </p>
                    {mode === 'event' && !eventId && f.event_id && (
                      <Link
                        to={`/keuangan/kas-kegiatan/${f.event_id}`}
                        className="mt-1 inline-block text-xs font-semibold text-indigoaccent hover:underline"
                      >
                        Buka Halaman Kas Kegiatan →
                      </Link>
                    )}
                  </div>
                </div>

                {fTx.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">Belum ada transaksi pada kas ini.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 uppercase text-slate-500">
                        <tr>
                          <th className="py-2 pr-4">Tanggal</th>
                          <th className="py-2 pr-4">Kategori</th>
                          <th className="py-2 pr-4">Keterangan</th>
                          <th className="py-2 text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {fTx.map((t) => {
                          const pos =
                            t.transaction_type === 'income' || t.transaction_type === 'transfer_in';
                          return (
                            <tr key={t.id}>
                              <td className="py-2 pr-4 text-slate-600">
                                {formatDateID(t.transaction_date)}
                              </td>
                              <td className="py-2 pr-4 text-slate-600">{t.category}</td>
                              <td className="py-2 pr-4 text-slate-700">{t.description}</td>
                              <td
                                className={`py-2 text-right font-bold ${
                                  pos ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {pos ? '+' : '-'}
                                {formatRupiah(t.amount)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
