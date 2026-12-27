import {
  AlertCircle,
  Archive,
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  ExternalLink,
  Plus,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateID, formatRupiah, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type { DbCashFund, DbTransaction } from '../../types/database';

export function FinanceTransactionsPage({ type }: { type: 'income' | 'expense' }) {
  const { isAdmin, roleCodes } = useAuth();
  const { selectedPeriodId } = usePeriod();
  const isFinanceManager = isAdmin || roleCodes.includes('treasurer');

  const [funds, setFunds] = useState<DbCashFund[]>([]);
  const [items, setItems] = useState<DbTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [cashFundId, setCashFundId] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!supabase || !selectedPeriodId) return;
    setLoading(true);
    const [fRes, tRes] = await Promise.all([
      supabase
        .from('cash_funds')
        .select('*')
        .eq('period_id', selectedPeriodId)
        .eq('is_archived', false)
        .order('fund_type'),
      supabase
        .from('transactions')
        .select('*, fund:cash_funds(id, name, fund_type)')
        .eq('period_id', selectedPeriodId)
        .eq('transaction_type', type)
        .is('archived_at', null)
        .order('transaction_date', { ascending: false }),
    ]);

    const fList = (fRes.data as DbCashFund[] | null) ?? [];
    setFunds(fList);
    if (fList.length > 0 && !cashFundId) setCashFundId(fList[0].id);
    setItems((tRes.data as DbTransaction[] | null) ?? []);
    setLoading(false);
  }, [selectedPeriodId, type, cashFundId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setFeedback(null);
    setSubmitting(true);

    let receiptPath: string | null = null;
    if (receiptFile) {
      const ext = receiptFile.name.split('.').pop() ?? 'bin';
      const path = `${selectedPeriodId}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('transaction-receipts')
        .upload(path, receiptFile);
      if (upErr) {
        setSubmitting(false);
        setFeedback({ type: 'err', text: `Gagal unggah bukti: ${upErr.message}` });
        return;
      }
      receiptPath = path;
    }

    const { error } = await supabase.rpc('record_transaction', {
      p_cash_fund_id: cashFundId,
      p_transaction_type: type,
      p_category: category.trim(),
      p_amount: Number(amount),
      p_transaction_date: txDate,
      p_description: description.trim(),
      p_receipt_path: receiptPath,
    });
    setSubmitting(false);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setCategory('');
    setAmount('');
    setDescription('');
    setReceiptFile(null);
    setFeedback({
      type: 'ok',
      text: `${type === 'income' ? 'Pemasukan' : 'Pengeluaran'} berhasil dicatat.`,
    });
    await loadData();
  }

  async function handleArchive(tx: DbTransaction) {
    if (!supabase) return;
    const reason = window.prompt(`Alasan mengarsipkan transaksi "${tx.description}":`);
    if (!reason || reason.trim().length < 3) return;
    const { error } = await supabase.rpc('archive_transaction', {
      p_transaction_id: tx.id,
      p_reason: reason.trim(),
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    await loadData();
  }

  async function handleOpenReceipt(path: string) {
    if (!supabase) return;
    const { data, error } = await supabase.storage
      .from('transaction-receipts')
      .createSignedUrl(path, 120);
    if (error || !data?.signedUrl) return;
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  const label = type === 'income' ? 'Pemasukan' : 'Pengeluaran';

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

      {isFinanceManager && (
        <form onSubmit={handleSubmit} className="card-surface space-y-4 p-6">
          <h2 className="inline-flex items-center gap-2 text-base font-bold text-navy">
            <Plus className="h-4 w-4 text-tealbrand" aria-hidden="true" />
            Catat {label} Baru
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Wadah Kas
              </label>
              <select
                required
                value={cashFundId}
                onChange={(e) => setCashFundId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                {funds.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Kategori
              </label>
              <input
                required
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={type === 'income' ? 'Contoh: Sponsor / Dana Usaha' : 'Contoh: Konsumsi / Perlengkapan'}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Nominal (Rp)
              </label>
              <input
                required
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Tanggal
              </label>
              <input
                required
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Keterangan
              </label>
              <input
                required
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Bukti Nota / Transaksi (opsional)
              </label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-tealbrand-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-tealbrand-dark"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Menyimpan...' : `Simpan ${label}`}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat data {label.toLowerCase()}...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={type === 'income' ? ArrowDownCircle : ArrowUpCircle}
          title={`Belum ada ${label.toLowerCase()}`}
          description={`Daftar ${label.toLowerCase()} yang dicatat bendahara akan tampil di sini.`}
        />
      ) : (
        <div className="card-surface overflow-x-auto p-6">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Tanggal</th>
                <th className="py-2 pr-4">Kas</th>
                <th className="py-2 pr-4">Kategori</th>
                <th className="py-2 pr-4">Keterangan</th>
                <th className="py-2 pr-4">Bukti</th>
                <th className="py-2 text-right">Nominal</th>
                {isFinanceManager && <th className="py-2 text-right">Arsip</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((t) => (
                <tr key={t.id}>
                  <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-slate-600">
                    {formatDateID(t.transaction_date)}
                  </td>
                  <td className="py-2.5 pr-4 text-xs font-semibold text-navy">
                    {t.fund?.name ?? '—'}
                  </td>
                  <td className="py-2.5 pr-4 text-xs text-slate-600">{t.category}</td>
                  <td className="py-2.5 pr-4 text-xs text-slate-700">{t.description}</td>
                  <td className="py-2.5 pr-4 text-xs">
                    {t.receipt_path ? (
                      <button
                        type="button"
                        onClick={() => void handleOpenReceipt(t.receipt_path!)}
                        className="inline-flex items-center gap-1 font-semibold text-tealbrand hover:underline"
                      >
                        Lihat
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td
                    className={`whitespace-nowrap py-2.5 text-right text-xs font-bold ${
                      type === 'income' ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatRupiah(t.amount)}
                  </td>
                  {isFinanceManager && (
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleArchive(t)}
                        className="text-slate-400 hover:text-red-600"
                        title="Arsipkan transaksi"
                      >
                        <Archive className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
