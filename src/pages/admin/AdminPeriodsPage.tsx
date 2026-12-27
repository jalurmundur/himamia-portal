import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  CalendarRange,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateID, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';

export function AdminPeriodsPage() {
  const { periods, refreshPeriods } = usePeriod();
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activate, setActivate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setFeedback(null);
    setBusy(true);
    const { error } = await supabase.rpc('create_period', {
      p_name: name.trim(),
      p_start_date: startDate,
      p_end_date: endDate,
      p_activate: activate,
    });
    setBusy(false);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setName('');
    setStartDate('');
    setEndDate('');
    setActivate(false);
    setFeedback({ type: 'ok', text: 'Periode kepengurusan baru berhasil ditambahkan.' });
    await refreshPeriods();
  }

  async function handleSetActive(periodId: string, periodName: string) {
    if (!supabase) return;
    setFeedback(null);
    const { error } = await supabase.rpc('set_active_period', { p_period_id: periodId });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({ type: 'ok', text: `Periode ${periodName} sekarang menjadi periode aktif.` });
    await refreshPeriods();
  }

  async function handleArchive(periodId: string, nextArchive: boolean, periodName: string) {
    if (!supabase) return;
    setFeedback(null);
    const { error } = await supabase.rpc('archive_period', {
      p_period_id: periodId,
      p_archive: nextArchive,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Periode ${periodName} ${nextArchive ? 'diarsipkan' : 'dibuka kembali dari arsip'}. Data tetap tersimpan aman.`,
    });
    await refreshPeriods();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">Manajemen Periode Kepengurusan</h1>
        <p className="mt-1 text-sm text-slate-600">
          Buat periode baru untuk setiap tahun kepengurusan. Mengganti atau mengarsipkan
          periode lama tidak akan menghapus data riwayat.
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

      <form onSubmit={handleCreate} className="card-surface p-6">
        <h2 className="inline-flex items-center gap-2 text-base font-bold text-navy">
          <Plus className="h-4 w-4 text-tealbrand" aria-hidden="true" />
          Tambah Periode Baru
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Nama Periode
            </label>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: 2027/2028"
              className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Tanggal Mulai
            </label>
            <input
              required
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Tanggal Selesai
            </label>
            <input
              required
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
            />
          </div>
          <div className="flex flex-col justify-end gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={activate}
                onChange={(e) => setActivate(e.target.checked)}
                className="rounded border-slate-300 text-tealbrand"
              />
              Jadikan periode aktif
            </label>
            <button type="submit" disabled={busy} className="btn-primary py-2">
              {busy ? 'Menyimpan...' : 'Simpan Periode'}
            </button>
          </div>
        </div>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {periods.map((p) => (
          <div key={p.id} className="card-surface flex flex-col justify-between p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-tealbrand-soft text-tealbrand">
                  <CalendarRange className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-navy">{p.name}</h3>
                  <p className="text-xs text-slate-500">
                    {formatDateID(p.start_date)} – {formatDateID(p.end_date)}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  p.is_active
                    ? 'bg-emerald-50 text-emerald-700'
                    : p.is_archived
                    ? 'bg-slate-100 text-slate-600'
                    : 'bg-indigoaccent-soft text-indigoaccent-dark'
                }`}
              >
                {p.is_active ? 'Aktif' : p.is_archived ? 'Diarsipkan' : 'Non-aktif'}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              {!p.is_active && (
                <button
                  type="button"
                  onClick={() => void handleSetActive(p.id, p.name)}
                  className="btn-primary px-3.5 py-1.5 text-xs"
                >
                  Aktifkan Periode
                </button>
              )}
              {!p.is_active && (
                <button
                  type="button"
                  onClick={() => void handleArchive(p.id, !p.is_archived, p.name)}
                  className="btn-secondary px-3.5 py-1.5 text-xs"
                >
                  {p.is_archived ? (
                    <>
                      <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                      Buka Arsip
                    </>
                  ) : (
                    <>
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      Arsipkan
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
