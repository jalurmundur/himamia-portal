import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Plus,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateTimeWIB, translateAuthError } from '../../lib/formatters';
import { EVENT_TYPE_LABELS } from '../../lib/labels';
import { supabase } from '../../lib/supabase';
import type { DbEvent, DbWorkProgram, EventType } from '../../types/database';

export function EventsInternalPage() {
  const { user, isAdmin } = useAuth();
  const { selectedPeriodId, selectedPeriod } = usePeriod();

  const [events, setEvents] = useState<DbEvent[]>([]);
  const [prokers, setProkers] = useState<DbWorkProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [name, setName] = useState('');
  const [eventType, setEventType] = useState<EventType>('rapat_rutin');
  const [workProgramId, setWorkProgramId] = useState('');
  const [locationName, setLocationName] = useState('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [description, setDescription] = useState('');
  const [autoAllParticipants, setAutoAllParticipants] = useState(true);

  const loadData = useCallback(async () => {
    if (!supabase || !selectedPeriodId) return;
    setLoading(true);
    const [eRes, wRes] = await Promise.all([
      supabase
        .from('events')
        .select('*, work_program:work_programs(id, name)')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('start_at', { ascending: false }),
      supabase
        .from('work_programs')
        .select('id, name')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('name'),
    ]);
    setEvents((eRes.data as DbEvent[] | null) ?? []);
    setProkers((wRes.data as DbWorkProgram[] | null) ?? []);
    setLoading(false);
  }, [selectedPeriodId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !selectedPeriodId) return;
    setFeedback(null);

    const { data: created, error } = await supabase
      .from('events')
      .insert({
        period_id: selectedPeriodId,
        work_program_id: workProgramId || null,
        name: name.trim(),
        event_type: eventType,
        description: description.trim(),
        location_name: locationName.trim(),
        start_at: new Date(startAt).toISOString(),
        end_at: endAt ? new Date(endAt).toISOString() : null,
        created_by: user?.id ?? null,
      })
      .select('id')
      .single();

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }

    if (autoAllParticipants && created?.id) {
      await supabase.rpc('add_event_participants_bulk', {
        p_event_id: created.id,
        p_mode: 'all_active',
      });
    }

    setName('');
    setEventType('rapat_rutin');
    setWorkProgramId('');
    setLocationName('');
    setStartAt('');
    setEndAt('');
    setDescription('');
    setShowForm(false);
    setFeedback({ type: 'ok', text: 'Kegiatan berhasil dibuat.' });
    await loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Kegiatan &amp; Kepanitiaan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Periode {selectedPeriod?.name ?? '—'}. Divisi kepanitiaan dikelola terpisah
            dari lima bidang tetap HIMAMIA.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showForm ? 'Tutup Form' : 'Buat Kegiatan'}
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

      {showForm && (
        <form onSubmit={handleCreate} className="card-surface space-y-4 p-6">
          <h2 className="text-base font-bold text-navy">Buat Kegiatan Baru</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Nama Kegiatan
              </label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: MUSMA HIMAMIA 2026"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Jenis Kegiatan
              </label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventType)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                {Object.entries(EVENT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Mulai
              </label>
              <input
                required
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Selesai (opsional)
              </label>
              <input
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Lokasi Kegiatan
              </label>
              <input
                required
                type="text"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="Contoh: Aula Gedung B UMC"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Terhubung dengan Program Kerja (opsional)
              </label>
              <select
                value={workProgramId}
                onChange={(e) => setWorkProgramId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                <option value="">Tidak terhubung proker</option>
                {prokers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Deskripsi
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface p-3 text-sm text-navy"
              />
            </div>
            <div className="md:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={autoAllParticipants}
                  onChange={(e) => setAutoAllParticipants(e.target.checked)}
                  className="rounded border-slate-300 text-tealbrand"
                />
                Otomatis masukkan seluruh pengurus aktif sebagai peserta wajib
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" className="btn-primary">
              Simpan Kegiatan
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat daftar kegiatan...
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          accent="indigo"
          title="Belum ada kegiatan"
          description="Admin dapat menambahkan kegiatan seperti rapat rutin, MUSMA, seminar, atau makrab lalu mengatur divisi panitia, peserta wajib, dan staf absensi."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((ev) => (
            <Link
              key={ev.id}
              to={`/kegiatan/${ev.id}`}
              className="card-surface group flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-tealbrand/40 hover:shadow-soft"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-indigoaccent-soft px-2.5 py-0.5 text-[11px] font-bold text-indigoaccent-dark">
                  {EVENT_TYPE_LABELS[ev.event_type]}
                </span>
                {ev.work_program && (
                  <span className="truncate text-[11px] font-semibold text-tealbrand">
                    Proker: {ev.work_program.name}
                  </span>
                )}
              </div>
              <h2 className="mt-2.5 text-lg font-bold text-navy group-hover:text-tealbrand-dark">
                {ev.name}
              </h2>
              <p className="mt-1 flex-1 text-xs text-slate-600">
                {ev.description || 'Belum ada deskripsi kegiatan.'}
              </p>
              <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <p className="inline-flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-tealbrand" aria-hidden="true" />
                  {formatDateTimeWIB(ev.start_at)}
                </p>
                <p className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <MapPin className="h-3.5 w-3.5 text-goldaccent-dark" aria-hidden="true" />
                    {ev.location_name || 'Lokasi belum ditentukan'}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-tealbrand">
                    Kelola
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
