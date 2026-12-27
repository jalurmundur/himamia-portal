import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Compass,
  Edit3,
  Info,
  MapPin,
  Settings2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTimeWIB, translateAuthError } from '../../lib/formatters';
import {
  getCurrentLocation,
  haversineMeters,
  toLocalDateTimeInput,
  type GeoReading,
} from '../../lib/geo';
import {
  ATTENDANCE_METHOD_LABELS,
  ATTENDANCE_STATUS_BADGE,
  ATTENDANCE_STATUS_LABELS,
} from '../../lib/labels';
import { supabase } from '../../lib/supabase';
import type {
  AttendanceStatus,
  DbAttendance,
  DbEvent,
  DbEventParticipant,
} from '../../types/database';

export function EventAttendancePage() {
  const { id } = useParams<{ id: string }>();
  const { user, isAdmin } = useAuth();

  const [tab, setTab] = useState<'mandiri' | 'staf' | 'kelola'>('mandiri');
  const [event, setEvent] = useState<DbEvent | null>(null);
  const [participants, setParticipants] = useState<DbEventParticipant[]>([]);
  const [attendances, setAttendances] = useState<DbAttendance[]>([]);
  const [isStaff, setIsStaff] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Geo mandiri & staf
  const [geo, setGeo] = useState<GeoReading | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [checkingGeo, setCheckingGeo] = useState(false);
  const [submittingSelf, setSubmittingSelf] = useState(false);
  const [markingUserId, setMarkingUserId] = useState<string | null>(null);
  const [staffNote, setStaffNote] = useState('');

  // Pengaturan absensi (Admin)
  const [latInput, setLatInput] = useState('');
  const [lonInput, setLonInput] = useState('');
  const [radiusInput, setRadiusInput] = useState('100');
  const [maxAccInput, setMaxAccInput] = useState('100');
  const [openAtInput, setOpenAtInput] = useState('');
  const [lateAtInput, setLateAtInput] = useState('');
  const [closeAtInput, setCloseAtInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // Koreksi Admin
  const [correctTarget, setCorrectTarget] = useState<DbEventParticipant | null>(null);
  const [correctStatus, setCorrectStatus] = useState<AttendanceStatus>('hadir');
  const [correctLate, setCorrectLate] = useState(false);
  const [correctReason, setCorrectReason] = useState('');

  const loadAll = useCallback(async () => {
    if (!supabase || !id || !user) return;
    setLoading(true);
    const [eRes, pRes, aRes, stRes] = await Promise.all([
      supabase.from('events').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('event_participants')
        .select('*, profile:profiles!event_participants_user_id_fkey(id, full_name, nim)')
        .eq('event_id', id)
        .order('added_at'),
      supabase
        .from('attendance')
        .select('*, profile:profiles!attendance_user_id_fkey(id, full_name, nim)')
        .eq('event_id', id)
        .eq('is_active_record', true),
      supabase
        .from('event_staff')
        .select('id')
        .eq('event_id', id)
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

    const ev = (eRes.data as DbEvent | null) ?? null;
    setEvent(ev);
    setParticipants((pRes.data as DbEventParticipant[] | null) ?? []);
    setAttendances((aRes.data as DbAttendance[] | null) ?? []);
    setIsStaff(isAdmin || Boolean(stRes.data));

    if (ev) {
      setLatInput(ev.latitude !== null ? String(ev.latitude) : '');
      setLonInput(ev.longitude !== null ? String(ev.longitude) : '');
      setRadiusInput(String(ev.radius_meters));
      setMaxAccInput(String(ev.max_accuracy_meters));
      setOpenAtInput(toLocalDateTimeInput(ev.attendance_open_at));
      setLateAtInput(toLocalDateTimeInput(ev.late_after_at));
      setCloseAtInput(toLocalDateTimeInput(ev.attendance_close_at));
    }
    setLoading(false);
  }, [id, user, isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const isMandatory = participants.some((p) => p.user_id === user?.id);
  const myAttendance = attendances.find((a) => a.user_id === user?.id);
  const attByUser = new Map(attendances.map((a) => [a.user_id, a]));

  const previewDistance =
    geo && event?.latitude !== null && event?.longitude !== null && event
      ? haversineMeters(
          geo.latitude,
          geo.longitude,
          Number(event.latitude),
          Number(event.longitude)
        )
      : null;

  const isWithinRadius =
    previewDistance !== null && event ? previewDistance <= event.radius_meters : false;
  const isAccuracyOk =
    geo !== null && event ? geo.accuracy <= event.max_accuracy_meters : false;

  const nowMs = Date.now();
  const openMs = event?.attendance_open_at
    ? new Date(event.attendance_open_at).getTime()
    : null;
  const closeMs = event?.attendance_close_at
    ? new Date(event.attendance_close_at).getTime()
    : null;
  const isWindowOpen =
    openMs !== null && closeMs !== null && nowMs >= openMs && nowMs <= closeMs;

  async function handleCheckLocation() {
    setGeoError(null);
    setCheckingGeo(true);
    try {
      const reading = await getCurrentLocation();
      setGeo(reading);
    } catch (err) {
      setGeoError(err instanceof Error ? err.message : 'Gagal membaca lokasi.');
    } finally {
      setCheckingGeo(false);
    }
  }

  async function handleSelfAttend() {
    if (!supabase || !id || !geo) return;
    setFeedback(null);
    setSubmittingSelf(true);
    const { error } = await supabase.rpc('submit_self_attendance', {
      p_event_id: id,
      p_latitude: geo.latitude,
      p_longitude: geo.longitude,
      p_accuracy_meters: geo.accuracy,
    });
    setSubmittingSelf(false);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({
      type: 'ok',
      text: 'Absensi hadir mandiri (GPS) berhasil dicatat oleh server.',
    });
    await loadAll();
  }

  async function handleStaffMark(targetUserId: string) {
    if (!supabase || !id || !geo) return;
    setFeedback(null);
    setMarkingUserId(targetUserId);
    const { error } = await supabase.rpc('submit_staff_attendance', {
      p_event_id: id,
      p_target_user_id: targetUserId,
      p_staff_latitude: geo.latitude,
      p_staff_longitude: geo.longitude,
      p_staff_accuracy: geo.accuracy,
      p_note: staffNote.trim() || null,
    });
    setMarkingUserId(null);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({
      type: 'ok',
      text: 'Kehadiran peserta berhasil dicatat sebagai pencatatan staf.',
    });
    await loadAll();
  }

  async function handleUseCurrentLocationForEvent() {
    try {
      const reading = await getCurrentLocation();
      setLatInput(String(reading.latitude));
      setLonInput(String(reading.longitude));
      setFeedback({
        type: 'ok',
        text: `Koordinat perangkat saat ini (${reading.latitude}, ${reading.longitude}) dimasukkan ke form.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membaca GPS.',
      });
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !id) return;
    setFeedback(null);
    setSavingSettings(true);

    const { error } = await supabase.rpc('update_event_attendance_settings', {
      p_event_id: id,
      p_latitude: Number(latInput),
      p_longitude: Number(lonInput),
      p_radius_meters: Number(radiusInput),
      p_max_accuracy_meters: Number(maxAccInput),
      p_open_at: openAtInput ? new Date(openAtInput).toISOString() : null,
      p_late_after_at: lateAtInput ? new Date(lateAtInput).toISOString() : null,
      p_close_at: closeAtInput ? new Date(closeAtInput).toISOString() : null,
    });
    setSavingSettings(false);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({ type: 'ok', text: 'Pengaturan lokasi dan jam absensi disimpan.' });
    await loadAll();
  }

  async function handleFinalize() {
    if (!supabase || !id) return;
    setFeedback(null);
    const { data, error } = await supabase.rpc('finalize_event_attendance', {
      p_event_id: id,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    const res = data as { finalized_absent?: number; pending_leaves?: number } | null;
    setFeedback({
      type: 'ok',
      text: `Finalisasi selesai: ${res?.finalized_absent ?? 0} peserta ditetapkan Tidak Hadir. ${
        res?.pending_leaves
          ? `Masih ada ${res.pending_leaves} pengajuan izin/sakit yang menunggu keputusan.`
          : ''
      }`,
    });
    await loadAll();
  }

  async function handleAdminCorrect() {
    if (!supabase || !id || !correctTarget) return;
    if (correctReason.trim().length < 3) {
      setFeedback({ type: 'err', text: 'Alasan koreksi wajib diisi.' });
      return;
    }
    setFeedback(null);
    const { error } = await supabase.rpc('admin_correct_attendance', {
      p_event_id: id,
      p_target_user_id: correctTarget.user_id,
      p_new_status: correctStatus,
      p_is_late: correctLate,
      p_reason: correctReason.trim(),
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setCorrectTarget(null);
    setCorrectReason('');
    setFeedback({
      type: 'ok',
      text: `Koreksi absensi untuk ${correctTarget.profile?.full_name} berhasil dicatat di audit log.`,
    });
    await loadAll();
  }

  if (loading) {
    return (
      <div className="card-surface p-8 text-center text-sm text-slate-500">
        Memuat halaman absensi kegiatan...
      </div>
    );
  }

  if (!event) {
    return (
      <div className="card-surface p-8 text-center">
        <p className="text-sm text-slate-600">Kegiatan tidak ditemukan.</p>
        <Link to="/absensi" className="btn-primary mt-4">
          Kembali
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/absensi"
          className="inline-flex items-center gap-1 text-xs font-semibold text-tealbrand hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Absensi
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold text-navy">{event.name}</h1>
        <p className="mt-1 text-xs text-slate-600">
          Lokasi: <strong>{event.location_name || '—'}</strong> · Radius diizinkan:{' '}
          <strong>{event.radius_meters} meter</strong> · Batas akurasi GPS:{' '}
          <strong>{event.max_accuracy_meters} meter</strong>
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
          onClick={() => setTab('mandiri')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'mandiri'
              ? 'bg-tealbrand text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          Absensi Mandiri (GPS)
        </button>
        {isStaff && (
          <button
            type="button"
            onClick={() => setTab('staf')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === 'staf'
                ? 'bg-tealbrand text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Catat oleh Staf
          </button>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('kelola')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === 'kelola'
                ? 'bg-tealbrand text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            Pengaturan &amp; Koreksi
          </button>
        )}
      </div>

      {/* TAB 1: ABSENSI MANDIRI GPS */}
      {tab === 'mandiri' && (
        <div className="space-y-4">
          <div className="card-surface p-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-surface p-3.5">
                <p className="text-xs text-slate-500">Jam Buka</p>
                <p className="mt-1 text-xs font-bold text-navy">
                  {formatDateTimeWIB(event.attendance_open_at)}
                </p>
              </div>
              <div className="rounded-xl bg-surface p-3.5">
                <p className="text-xs text-slate-500">Batas Keterlambatan</p>
                <p className="mt-1 text-xs font-bold text-navy">
                  {formatDateTimeWIB(event.late_after_at)}
                </p>
              </div>
              <div className="rounded-xl bg-surface p-3.5">
                <p className="text-xs text-slate-500">Jam Tutup</p>
                <p className="mt-1 text-xs font-bold text-navy">
                  {formatDateTimeWIB(event.attendance_close_at)}
                </p>
              </div>
            </div>

            {!isMandatory ? (
              <div className="mt-5 rounded-xl border border-slate-200 bg-surface p-4 text-sm text-slate-600">
                Anda tidak termasuk daftar peserta wajib untuk kegiatan ini.
              </div>
            ) : myAttendance ? (
              <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Status Kehadiran Anda Tercatat
                </p>
                <p className="mt-1 text-lg font-extrabold text-navy">
                  {ATTENDANCE_STATUS_LABELS[myAttendance.status]}
                  {myAttendance.is_late ? ' (Terlambat)' : ''}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Metode: {ATTENDANCE_METHOD_LABELS[myAttendance.method]} · Waktu server:{' '}
                  {formatDateTimeWIB(myAttendance.server_recorded_at)}
                  {myAttendance.distance_meters !== null &&
                    ` · Jarak: ${myAttendance.distance_meters} m`}
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={checkingGeo}
                    onClick={() => void handleCheckLocation()}
                    className="btn-secondary"
                  >
                    <MapPin className="h-4 w-4 text-tealbrand" aria-hidden="true" />
                    {checkingGeo ? 'Membaca GPS...' : 'Periksa Lokasi Saya'}
                  </button>

                  <button
                    type="button"
                    disabled={
                      submittingSelf ||
                      !geo ||
                      !isWindowOpen ||
                      !isWithinRadius ||
                      !isAccuracyOk
                    }
                    onClick={() => void handleSelfAttend()}
                    className="btn-primary"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {submittingSelf ? 'Mencatat...' : 'Absen Hadir'}
                  </button>
                </div>

                {geoError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    {geoError}
                  </div>
                )}

                {geo && (
                  <div className="rounded-2xl border border-slate-200 bg-surface p-4 text-xs space-y-1.5">
                    <p>
                      Jarak Anda dari titik kegiatan:{' '}
                      <strong
                        className={
                          isWithinRadius ? 'text-emerald-700' : 'text-red-600'
                        }
                      >
                        {previewDistance !== null
                          ? `${previewDistance} meter`
                          : 'Titik lokasi kegiatan belum diatur'}
                      </strong>{' '}
                      (maks. {event.radius_meters} m)
                    </p>
                    <p>
                      Akurasi GPS perangkat:{' '}
                      <strong
                        className={isAccuracyOk ? 'text-emerald-700' : 'text-red-600'}
                      >
                        {geo.accuracy} meter
                      </strong>{' '}
                      (maks. {event.max_accuracy_meters} m)
                    </p>
                    <p>
                      Status jadwal absensi:{' '}
                      <strong className={isWindowOpen ? 'text-emerald-700' : 'text-red-600'}>
                        {isWindowOpen ? 'Sedang Dibuka' : 'Di Luar Jam Absensi'}
                      </strong>
                    </p>
                  </div>
                )}

                <div className="flex items-start gap-2 rounded-xl bg-surface p-3 text-xs leading-relaxed text-slate-600">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-tealbrand" aria-hidden="true" />
                  <span>
                    Validasi jarak dan waktu resmi dilakukan langsung di server database.
                    Lokasi hanya dibaca sekali saat Anda menekan tombol (tidak melacak
                    terus-menerus). GPS browser tidak menjamin 100% bebas pemalsuan;
                    karena itu metode absensi tercatat untuk audit.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: STAF ABSENSI */}
      {tab === 'staf' && isStaff && (
        <div className="space-y-4">
          <div className="card-surface p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-navy">
                  Pencatatan Kehadiran oleh Staf
                </h2>
                <p className="text-xs text-slate-600">
                  Staf wajib berada di dalam radius kegiatan dan memastikan peserta benar-benar
                  hadir secara fisik. Lokasi staf tidak membuktikan lokasi peserta.
                </p>
              </div>
              <button
                type="button"
                disabled={checkingGeo}
                onClick={() => void handleCheckLocation()}
                className="btn-secondary text-xs"
              >
                <MapPin className="h-4 w-4 text-tealbrand" aria-hidden="true" />
                {checkingGeo ? 'Membaca GPS Staf...' : 'Verifikasi Lokasi Staf'}
              </button>
            </div>

            {geo && (
              <p className="text-xs text-slate-600">
                Lokasi staf: jarak <strong>{previewDistance ?? '—'} m</strong> · akurasi{' '}
                <strong>{geo.accuracy} m</strong>
              </p>
            )}

            <input
              type="text"
              value={staffNote}
              onChange={(e) => setStaffNote(e.target.value)}
              placeholder="Catatan/alasan opsional pencatatan manual (mis. HP peserta lowbat)"
              className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
            />
          </div>

          <div className="card-surface overflow-x-auto p-5">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Peserta Wajib</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Metode</th>
                  <th className="py-2 text-right">Aksi Staf</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {participants.map((pt) => {
                  const rec = attByUser.get(pt.user_id);
                  const stKey = rec?.status ?? 'belum_absen';
                  return (
                    <tr key={pt.id}>
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-navy">{pt.profile?.full_name}</p>
                        <p className="text-xs text-slate-500">NIM {pt.profile?.nim}</p>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ATTENDANCE_STATUS_BADGE[stKey]}`}
                        >
                          {ATTENDANCE_STATUS_LABELS[stKey]}
                          {rec?.is_late ? ' (Terlambat)' : ''}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">
                        {rec ? ATTENDANCE_METHOD_LABELS[rec.method] : '—'}
                      </td>
                      <td className="py-2.5 text-right">
                        {!rec && (
                          <button
                            type="button"
                            disabled={!geo || !isWithinRadius || !isAccuracyOk || markingUserId === pt.user_id}
                            onClick={() => void handleStaffMark(pt.user_id)}
                            className="btn-primary px-3 py-1.5 text-xs"
                          >
                            {markingUserId === pt.user_id ? 'Mencatat...' : 'Catat Hadir'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PENGATURAN & KOREKSI ADMIN */}
      {tab === 'kelola' && isAdmin && (
        <div className="space-y-6">
          <form onSubmit={handleSaveSettings} className="card-surface space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-navy">
                Pengaturan Titik GPS, Radius &amp; Jadwal Absensi
              </h2>
              <button
                type="button"
                onClick={() => void handleUseCurrentLocationForEvent()}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <MapPin className="h-3.5 w-3.5 text-tealbrand" aria-hidden="true" />
                Gunakan Lokasi Saat Ini
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Latitude
                </label>
                <input
                  required
                  type="number"
                  step="any"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  placeholder="-6.732023"
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Longitude
                </label>
                <input
                  required
                  type="number"
                  step="any"
                  value={lonInput}
                  onChange={(e) => setLonInput(e.target.value)}
                  placeholder="108.552316"
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Radius (meter)
                </label>
                <input
                  required
                  type="number"
                  min={10}
                  value={radiusInput}
                  onChange={(e) => setRadiusInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Maks. Akurasi GPS (meter)
                </label>
                <input
                  required
                  type="number"
                  min={10}
                  value={maxAccInput}
                  onChange={(e) => setMaxAccInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Jam Buka Absensi
                </label>
                <input
                  required
                  type="datetime-local"
                  value={openAtInput}
                  onChange={(e) => setOpenAtInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Batas Keterlambatan (opsional)
                </label>
                <input
                  type="datetime-local"
                  value={lateAtInput}
                  onChange={(e) => setLateAtInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Jam Tutup Absensi
                </label>
                <input
                  required
                  type="datetime-local"
                  value={closeAtInput}
                  onChange={(e) => setCloseAtInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => void handleFinalize()}
                className="btn-secondary text-xs sm:text-sm"
              >
                <Clock className="h-4 w-4 text-goldaccent-dark" aria-hidden="true" />
                Finalisasi Tidak Hadir (Pasca Tutup)
              </button>
              <button type="submit" disabled={savingSettings} className="btn-primary">
                {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Absensi'}
              </button>
            </div>
          </form>

          <div className="card-surface overflow-x-auto p-6">
            <h2 className="mb-3 inline-flex items-center gap-2 text-base font-bold text-navy">
              <Users className="h-4 w-4 text-tealbrand" aria-hidden="true" />
              Daftar Kehadiran &amp; Koreksi Admin ({participants.length} Peserta Wajib)
            </h2>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Peserta</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Metode</th>
                  <th className="py-2 pr-4">Waktu Server</th>
                  <th className="py-2 text-right">Koreksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {participants.map((pt) => {
                  const rec = attByUser.get(pt.user_id);
                  const stKey = rec?.status ?? 'belum_absen';
                  return (
                    <tr key={pt.id}>
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-navy">{pt.profile?.full_name}</p>
                        <p className="text-xs text-slate-500">NIM {pt.profile?.nim}</p>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ATTENDANCE_STATUS_BADGE[stKey]}`}
                        >
                          {ATTENDANCE_STATUS_LABELS[stKey]}
                          {rec?.is_late ? ' (Terlambat)' : ''}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">
                        {rec ? ATTENDANCE_METHOD_LABELS[rec.method] : '—'}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-500">
                        {rec ? formatDateTimeWIB(rec.server_recorded_at) : '—'}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setCorrectTarget(pt);
                            setCorrectStatus(rec?.status ?? 'hadir');
                            setCorrectLate(rec?.is_late ?? false);
                            setCorrectReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-navy hover:border-tealbrand/50"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          Koreksi
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Koreksi Admin */}
      {correctTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-soft">
            <h3 className="text-lg font-extrabold text-navy">Koreksi Absensi (Audit Log)</h3>
            <p className="mt-1 text-sm text-slate-600">
              Peserta: <strong>{correctTarget.profile?.full_name}</strong>
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Status Baru
                </label>
                <select
                  value={correctStatus}
                  onChange={(e) => setCorrectStatus(e.target.value as AttendanceStatus)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                >
                  <option value="hadir">Hadir</option>
                  <option value="izin">Izin</option>
                  <option value="sakit">Sakit</option>
                  <option value="tidak_hadir">Tidak Hadir</option>
                </select>
              </div>
              {correctStatus === 'hadir' && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={correctLate}
                    onChange={(e) => setCorrectLate(e.target.checked)}
                    className="rounded border-slate-300 text-tealbrand"
                  />
                  Tandai sebagai Terlambat
                </label>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alasan Koreksi (wajib tercatat di audit log)
                </label>
                <textarea
                  rows={3}
                  value={correctReason}
                  onChange={(e) => setCorrectReason(e.target.value)}
                  placeholder="Jelaskan alasan koreksi secara jelas..."
                  className="w-full rounded-xl border border-slate-200 bg-surface p-3 text-sm text-navy"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectTarget(null)}
                className="btn-secondary px-4 py-2"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleAdminCorrect()}
                className="btn-primary px-4 py-2"
              >
                Simpan Koreksi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
