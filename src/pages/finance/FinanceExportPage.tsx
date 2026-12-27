import { AlertCircle, Download, FileSpreadsheet, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { exportFinanceWorkbook } from '../../lib/excel';
import { supabase } from '../../lib/supabase';
import type {
  DbBillItem,
  DbCashFund,
  DbPayment,
  DbTransaction,
} from '../../types/database';

export function FinanceExportPage() {
  const { isAdmin, roleCodes } = useAuth();
  const { selectedPeriodId, selectedPeriod } = usePeriod();
  const isFinanceManager = isAdmin || roleCodes.includes('treasurer');

  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isFinanceManager) {
    return (
      <div className="card-surface mx-auto max-w-lg p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-red-600" aria-hidden="true" />
        <h2 className="text-lg font-extrabold text-navy">Akses Terbatas</h2>
        <p className="mt-1 text-sm text-slate-600">
          Ekspor laporan Excel (.xlsx) hanya tersedia untuk Bendahara dan Admin.
        </p>
      </div>
    );
  }

  async function handleExport() {
    if (!supabase || !selectedPeriodId) return;
    setError(null);
    setExporting(true);
    try {
      const [fRes, tRes, biRes, payRes] = await Promise.all([
        supabase
          .from('cash_funds')
          .select('*')
          .eq('period_id', selectedPeriodId)
          .eq('is_archived', false),
        supabase
          .from('transactions')
          .select('*, fund:cash_funds(id, name, fund_type)')
          .eq('period_id', selectedPeriodId)
          .is('archived_at', null)
          .order('transaction_date', { ascending: true }),
        supabase
          .from('bill_items')
          .select(
            '*, profile:profiles!bill_items_user_id_fkey(id, full_name, nim), bill:bills!inner(id, title, due_date, period_id, fund:cash_funds(id, name, fund_type))'
          )
          .eq('bill.period_id', selectedPeriodId),
        supabase
          .from('payments')
          .select('*')
          .order('payment_date', { ascending: true }),
      ]);

      const billItems = (biRes.data as DbBillItem[] | null) ?? [];
      const itemIds = new Set(billItems.map((b) => b.id));
      const payments = ((payRes.data as DbPayment[] | null) ?? []).filter((p) =>
        itemIds.has(p.bill_item_id)
      );

      await exportFinanceWorkbook({
        periodName: selectedPeriod?.name ?? '2026/2027',
        funds: (fRes.data as DbCashFund[] | null) ?? [],
        transactions: (tRes.data as DbTransaction[] | null) ?? [],
        billItems,
        payments,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal membuat file Excel laporan kas.'
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="card-surface p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-extrabold text-navy">
            Ekspor Laporan Keuangan (.xlsx)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Mengunduh laporan lengkap periode <strong>{selectedPeriod?.name}</strong>{' '}
            dalam format Excel dengan 6 sheet: <strong>Ringkasan</strong>,{' '}
            <strong>Tagihan</strong>, <strong>Pembayaran</strong>,{' '}
            <strong>Pemasukan</strong>, <strong>Pengeluaran</strong>, dan{' '}
            <strong>Rekap Kegiatan</strong>, lengkap dengan format Rupiah dan total
            otomatis.
          </p>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="btn-primary mt-5"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exporting ? 'Menyiapkan File .xlsx...' : 'Unduh Laporan Excel (.xlsx)'}
          </button>
        </div>
      </div>
    </div>
  );
}
