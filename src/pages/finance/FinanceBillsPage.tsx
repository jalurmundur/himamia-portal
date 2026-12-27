import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Plus,
  Receipt,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateID, formatRupiah, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type {
  DbBillItem,
  DbCashFund,
  DbProfile,
} from '../../types/database';

export function FinanceBillsPage() {
  const { user, isAdmin, roleCodes } = useAuth();
  const { selectedPeriodId } = usePeriod();
  const isFinanceManager = isAdmin || roleCodes.includes('treasurer');

  const [funds, setFunds] = useState<DbCashFund[]>([]);
  const [profiles, setProfiles] = useState<DbProfile[]>([]);
  const [items, setItems] = useState<DbBillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form buat tagihan (Bendahara/Admin)
  const [showForm, setShowForm] = useState(false);
  const [fundId, setFundId] = useState('');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [defaultAmount, setDefaultAmount] = useState('50000');
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [selectedUsers, setSelectedUsers] = useState<Record<string, boolean>>({});

  // Modal bayar sebagian / lunas
  const [payTarget, setPayTarget] = useState<DbBillItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState('Tunai / Transfer');
  const [payNote, setPayNote] = useState('');
  const [payProof, setPayProof] = useState<File | null>(null);
  const [paying, setPaying] = useState(false);

  const loadData = useCallback(async () => {
    if (!supabase || !selectedPeriodId) return;
    setLoading(true);

    const [fRes, pRes, biRes] = await Promise.all([
      supabase
        .from('cash_funds')
        .select('*')
        .eq('period_id', selectedPeriodId)
        .eq('is_archived', false)
        .order('fund_type'),
      isFinanceManager
        ? supabase
            .from('profiles')
            .select('id, full_name, nim')
            .eq('account_status', 'approved')
            .eq('is_active', true)
            .order('full_name')
        : Promise.resolve({ data: [] }),
      supabase
        .from('bill_items')
        .select(
          '*, profile:profiles!bill_items_user_id_fkey(id, full_name, nim), bill:bills!inner(id, title, description, due_date, period_id, cash_fund_id, fund:cash_funds(id, name, fund_type))'
        )
        .eq('bill.period_id', selectedPeriodId)
        .order('created_at', { ascending: false }),
    ]);

    const fList = (fRes.data as DbCashFund[] | null) ?? [];
    const pList = (pRes.data as DbProfile[] | null) ?? [];
    setFunds(fList);
    if (fList.length > 0 && !fundId) setFundId(fList[0].id);
    setProfiles(pList);
    setItems((biRes.data as DbBillItem[] | null) ?? []);
    setLoading(false);
  }, [selectedPeriodId, isFinanceManager, fundId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function selectAllMembers(checked: boolean) {
    const next: Record<string, boolean> = {};
    profiles.forEach((p) => (next[p.id] = checked));
    setSelectedUsers(next);
  }

  async function handleCreateBill(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setFeedback(null);

    const payloadItems = profiles
      .filter((p) => selectedUsers[p.id])
      .map((p) => ({
        user_id: p.id,
        amount_due: Number(customAmounts[p.id] || defaultAmount),
      }))
      .filter((x) => x.amount_due > 0);

    if (payloadItems.length === 0) {
      setFeedback({ type: 'err', text: 'Pilih minimal satu pengurus dan nominal > 0.' });
      return;
    }

    const { error } = await supabase.rpc('create_bill_with_items', {
      p_cash_fund_id: fundId,
      p_title: title.trim(),
      p_description: desc.trim(),
      p_due_date: dueDate || null,
      p_items: payloadItems,
    });

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }

    setTitle('');
    setDesc('');
    setDueDate('');
    setShowForm(false);
    setFeedback({
      type: 'ok',
      text: `Tagihan berhasil dibuat untuk ${payloadItems.length} pengurus.`,
    });
    await loadData();
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !payTarget) return;
    setFeedback(null);
    setPaying(true);

    let proofPath: string | null = null;
    if (payProof) {
      const ext = payProof.name.split('.').pop() ?? 'bin';
      const path = `${payTarget.user_id}/${payTarget.id}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('payment-proofs')
        .upload(path, payProof);
      if (upErr) {
        setPaying(false);
        setFeedback({ type: 'err', text: `Gagal unggah bukti bayar: ${upErr.message}` });
        return;
      }
      proofPath = path;
    }

    const { error } = await supabase.rpc('record_bill_payment', {
      p_bill_item_id: payTarget.id,
      p_amount: Number(payAmount),
      p_payment_date: payDate,
      p_method: payMethod.trim(),
      p_proof_path: proofPath,
      p_note: payNote.trim() || null,
    });
    setPaying(false);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }

    setPayTarget(null);
    setPayAmount('');
    setPayNote('');
    setPayProof(null);
    setFeedback({
      type: 'ok',
      text: 'Pembayaran tercatat & otomatis masuk sebagai pemasukan kas tanpa hitung ganda.',
    });
    await loadData();
  }

  const myItems = items.filter((bi) => bi.user_id === user?.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Tagihan individu bersifat privat: pengurus biasa hanya melihat tagihannya
          sendiri.
        </p>
        {isFinanceManager && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="btn-primary text-xs sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showForm ? 'Tutup Form' : 'Buat Tagihan Baru'}
          </button>
        )}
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

      {showForm && isFinanceManager && (
        <form onSubmit={handleCreateBill} className="card-surface space-y-4 p-6">
          <h2 className="text-base font-bold text-navy">Buat Tagihan / Patungan</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Wadah Kas
              </label>
              <select
                required
                value={fundId}
                onChange={(e) => setFundId(e.target.value)}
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
                Judul Tagihan
              </label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Kas Periode 2026/2027"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Nominal Default (Rp)
              </label>
              <input
                required
                type="number"
                min={1}
                value={defaultAmount}
                onChange={(e) => setDefaultAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Tenggat Pembayaran
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Keterangan (opsional)
              </label>
              <input
                type="text"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-bold text-navy">
                Pilih Pengurus &amp; Sesuaikan Nominal per Orang (jika berbeda)
              </p>
              <div className="flex gap-3 text-xs font-semibold text-tealbrand">
                <button type="button" onClick={() => selectAllMembers(true)}>
                  Pilih Semua
                </button>
                <button type="button" onClick={() => selectAllMembers(false)}>
                  Kosongkan
                </button>
              </div>
            </div>
            <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-surface px-3 py-2"
                >
                  <label className="flex items-center gap-2 text-xs text-navy">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedUsers[p.id])}
                      onChange={(e) =>
                        setSelectedUsers((prev) => ({
                          ...prev,
                          [p.id]: e.target.checked,
                        }))
                      }
                      className="rounded border-slate-300 text-tealbrand"
                    />
                    <span className="truncate font-semibold">{p.full_name}</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder={defaultAmount}
                    value={customAmounts[p.id] ?? ''}
                    onChange={(e) =>
                      setCustomAmounts((prev) => ({ ...prev, [p.id]: e.target.value }))
                    }
                    className="w-28 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-xs text-navy"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="btn-primary">
              Terbitkan Tagihan
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat data tagihan...
        </div>
      ) : (isFinanceManager ? items : myItems).length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="Belum ada tagihan"
          description="Tagihan kas utama maupun kas kegiatan yang berlaku untuk Anda akan tampil di sini."
        />
      ) : (
        <div className="card-surface overflow-x-auto p-6">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Tagihan</th>
                {isFinanceManager && <th className="py-2 pr-4">Pengurus</th>}
                <th className="py-2 pr-4">Nominal</th>
                <th className="py-2 pr-4">Dibayar</th>
                <th className="py-2 pr-4">Sisa</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Tenggat</th>
                {isFinanceManager && <th className="py-2 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(isFinanceManager ? items : myItems).map((bi) => {
                const sisa = Math.max(0, Number(bi.amount_due) - Number(bi.amount_paid));
                return (
                  <tr key={bi.id}>
                    <td className="py-2.5 pr-4">
                      <p className="text-xs font-bold text-navy">{bi.bill?.title}</p>
                      <p className="text-[11px] text-slate-500">{bi.bill?.fund?.name}</p>
                    </td>
                    {isFinanceManager && (
                      <td className="py-2.5 pr-4 text-xs text-slate-700">
                        {bi.profile?.full_name} ({bi.profile?.nim})
                      </td>
                    )}
                    <td className="whitespace-nowrap py-2.5 pr-4 text-xs font-semibold text-navy">
                      {formatRupiah(bi.amount_due)}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-emerald-700">
                      {formatRupiah(bi.amount_paid)}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-xs font-bold text-red-700">
                      {formatRupiah(sisa)}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          bi.payment_status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : bi.payment_status === 'partial'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {bi.payment_status === 'paid'
                          ? 'Lunas'
                          : bi.payment_status === 'partial'
                          ? 'Sebagian'
                          : 'Belum Bayar'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-slate-500">
                      {formatDateID(bi.due_date ?? bi.bill?.due_date)}
                    </td>
                    {isFinanceManager && (
                      <td className="py-2.5 text-right">
                        {sisa > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayTarget(bi);
                              setPayAmount(String(sisa));
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-tealbrand-soft px-2.5 py-1 text-xs font-semibold text-tealbrand-dark hover:bg-tealbrand hover:text-white"
                          >
                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                            Catat Bayar
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Pembayaran Sebagian / Lunas */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-soft"
          >
            <div>
              <h3 className="text-lg font-extrabold text-navy">Catat Pembayaran</h3>
              <p className="mt-1 text-xs text-slate-600">
                {payTarget.bill?.title} — <strong>{payTarget.profile?.full_name}</strong>
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nominal Bayar (Rp) — mendukung cicilan / sebagian
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  max={Number(payTarget.amount_due) - Number(payTarget.amount_paid)}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal
                  </label>
                  <input
                    required
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Metode
                  </label>
                  <input
                    required
                    type="text"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Bukti Pembayaran Privat (opsional)
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setPayProof(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs text-slate-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="btn-secondary px-4 py-2"
              >
                Batal
              </button>
              <button type="submit" disabled={paying} className="btn-primary px-4 py-2">
                {paying ? 'Menyimpan...' : 'Simpan Pembayaran'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
