import { ArrowDownCircle, ArrowUpCircle, Landmark, Wallet } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateID, formatRupiah } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type { DbCashFund, DbTransaction } from '../../types/database';

export function FinanceOverviewPage() {
  const { selectedPeriodId } = usePeriod();
  const [funds, setFunds] = useState<DbCashFund[]>([]);
  const [transactions, setTransactions] = useState<DbTransaction[]>([]);
  const [fundFilter, setFundFilter] = useState('semua');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!supabase || !selectedPeriodId) return;
    setLoading(true);
    const [fRes, tRes] = await Promise.all([
      supabase
        .from('cash_funds')
        .select('*')
        .eq('period_id', selectedPeriodId)
        .eq('is_archived', false)
        .order('fund_type')
        .order('name'),
      supabase
        .from('transactions')
        .select('*, fund:cash_funds(id, name, fund_type)')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ]);

    setFunds((fRes.data as DbCashFund[] | null) ?? []);
    setTransactions((tRes.data as DbTransaction[] | null) ?? []);
    setLoading(false);
  }, [selectedPeriodId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const summary = useMemo(() => {
    const filtered =
      fundFilter === 'semua'
        ? transactions
        : transactions.filter((t) => t.cash_fund_id === fundFilter);

    // Total pemasukan/pengeluaran organisasi mengecualikan transfer antarkas agar tidak dihitung 2x
    const totalIncome = filtered
      .filter((t) => t.transaction_type === 'income')
      .reduce((a, b) => a + Number(b.amount), 0);
    const totalExpense = filtered
      .filter((t) => t.transaction_type === 'expense')
      .reduce((a, b) => a + Number(b.amount), 0);

    const transferIn = filtered
      .filter((t) => t.transaction_type === 'transfer_in')
      .reduce((a, b) => a + Number(b.amount), 0);
    const transferOut = filtered
      .filter((t) => t.transaction_type === 'transfer_out')
      .reduce((a, b) => a + Number(b.amount), 0);

    const balance =
      fundFilter === 'semua'
        ? totalIncome - totalExpense
        : totalIncome + transferIn - totalExpense - transferOut;

    return { totalIncome, totalExpense, balance, filtered };
  }, [transactions, fundFilter]);

  if (loading) {
    return (
      <div className="card-surface p-8 text-center text-sm text-slate-500">
        Memuat ringkasan keuangan...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Transfer antarkas tidak dihitung ganda sebagai pemasukan/pengeluaran organisasi.
        </p>
        <select
          value={fundFilter}
          onChange={(e) => setFundFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy"
        >
          <option value="semua">Semua Kas (Utama + Kegiatan)</option>
          {funds.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card-surface p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ArrowDownCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Pemasukan</p>
              <p className="text-lg font-extrabold text-emerald-700">
                {formatRupiah(summary.totalIncome)}
              </p>
            </div>
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-700">
              <ArrowUpCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Pengeluaran</p>
              <p className="text-lg font-extrabold text-red-700">
                {formatRupiah(summary.totalExpense)}
              </p>
            </div>
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-tealbrand-soft text-tealbrand">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Saldo</p>
              <p className="text-lg font-extrabold text-navy">
                {formatRupiah(summary.balance)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Ringkasan per Kas */}
      {funds.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {funds.map((f) => {
            const fTx = transactions.filter((t) => t.cash_fund_id === f.id);
            const fIn = fTx
              .filter((t) => t.transaction_type === 'income' || t.transaction_type === 'transfer_in')
              .reduce((a, b) => a + Number(b.amount), 0);
            const fOut = fTx
              .filter((t) => t.transaction_type === 'expense' || t.transaction_type === 'transfer_out')
              .reduce((a, b) => a + Number(b.amount), 0);
            return (
              <div key={f.id} className="card-surface flex items-center justify-between p-5">
                <div className="flex items-center gap-3">
                  <Landmark className="h-5 w-5 text-tealbrand" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-navy">{f.name}</p>
                    <p className="text-xs text-slate-500">
                      {f.fund_type === 'main' ? 'Kas Utama' : 'Kas Kegiatan'}
                    </p>
                  </div>
                </div>
                <p className="text-base font-extrabold text-navy">
                  {formatRupiah(fIn - fOut)}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Riwayat Transaksi */}
      <div className="card-surface p-6">
        <h2 className="text-base font-bold text-navy">Riwayat Transaksi</h2>
        {summary.filtered.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={Wallet}
              accent="gold"
              title="Belum ada transaksi"
              description="Transaksi pemasukan, pengeluaran, dan transfer antarkas akan tampil di sini."
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Tanggal</th>
                  <th className="py-2 pr-4">Kas</th>
                  <th className="py-2 pr-4">Kategori</th>
                  <th className="py-2 pr-4">Keterangan</th>
                  <th className="py-2 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.filtered.map((t) => {
                  const isPositive =
                    t.transaction_type === 'income' || t.transaction_type === 'transfer_in';
                  return (
                    <tr key={t.id}>
                      <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-slate-600">
                        {formatDateID(t.transaction_date)}
                      </td>
                      <td className="py-2.5 pr-4 text-xs font-semibold text-navy">
                        {t.fund?.name ?? '—'}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">{t.category}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-700">{t.description}</td>
                      <td
                        className={`whitespace-nowrap py-2.5 text-right text-xs font-bold ${
                          isPositive ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {isPositive ? '+' : '-'}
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
    </div>
  );
}
