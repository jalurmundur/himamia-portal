import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  Info,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateTimeWIB } from '../../lib/formatters';
import {
  ATTENDANCE_METHOD_LABELS,
  ATTENDANCE_STATUS_BADGE,
  ATTENDANCE_STATUS_LABELS,
} from '../../lib/labels';
import { supabase } from '../../lib/supabase';
import type { DbAttendance, DbEvent } from '../../types/database';

export function AttendanceHomePage() {
  const { user, isAdmin } = useAuth();
  const { selectedPeriodId, selectedPeriod } = usePeriod();

  const [events, setEvents] = useState<DbEvent[]>([]);
  const [participantEventIds, setParticipantEventIds] = useState<Set<string>>(new Set());
  const [staffEventIds, setStaffEventIds] = useState<Set<string>>(new Set());
  const [myAttendances, setMyAttendances] = useState<DbAttendance[]>([]);
  const [allPeriodAttendances, setAllPeriodAttendances] = useState<DbAttendance[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!supabase || !user || !selectedPeriodId) return;
    setLoading(true);

    const [evRes, partRes, stRes, attRes] = await Promise.all([
      supabase
        .from('events')
        .select('*')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('start_at', { ascending: false }),
      supabase.from('event_participants').select('event_id').eq('user_id', user.id),
      supabase.from('event_staff').select('event_id').eq('user_id', user.id),
      supabase
        .from('attendance')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active_record', true),
    ]);

    const evList = (evRes.data as DbEvent[] | null) ?? [];
    setEvents(evList);
    setParticipantEventIds(
      new Set(((partRes.data as { event_id: string }[] | null) ?? []).map((x) => x.event_id))
    );
    setStaffEventIds(
      new Set(((stRes.data as { event_id: string }[] | null) ?? []).map((x) => x.event_id))
    );
    setMyAttendances((attRes.data as DbAttendance[] | null) ?? []);

    if (isAdmin && evList.length > 0) {
      const { data: adminAtt } = await supabase
        .from('attendance')
        .select('*')
        .in(
          'event_id',
          evList.map((e) => e.id)
        )
        .eq('is_active_record', true);
      setAllPeriodAttendances((adminAtt as DbAttendance[] | null) ?? []);
    } else {
      setAllPeriodAttendances([]);
    }

    setLoading(false);
  }, [user, selectedPeriodId, isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const recap = useMemo(() => {
    const mandatoryEvents = events.filter((e) => participantEventIds.has(e.id));
    const attMap = new Map(myAttendances.map((a) => [a.event_id, a]));
    let hadir = 0;
    let izin = 0;
    let sakit = 0;
    let tidakHadir = 0;
    let terlambat = 0;

    for (const ev of mandatoryEvents) {
      const rec = attMap.get(ev.id);
      if (!rec) continue;
      if (rec.status === 'hadir') {
        hadir += 1;
        if (rec.is_late) terlambat += 1;
      } else if (rec.status === 'izin') {
        izin += 1;
      } else if (rec.status === 'sakit') {
        sakit += 1;
      } else if (rec.status === 'tidak_hadir') {
        tidakHadir += 1;
      }
    }

    const totalWajib = mandatoryEvents.length;
    const denom = totalWajib - izin - sakit;
    const percentage =
      denom > 0 ? Math.round((hadir / denom) * 1000) / 10 : null;

    return {
      totalWajib,
      hadir,
      izin,
      sakit,
      tidakHadir,
      terlambat,
      percentage,
      attMap,
    };
  }, [events, participantEventIds, myAttendances]);

  const relevantEvents = events.filter(
    (e) => isAdmin || participantEventIds.has(e.id) || staffEventIds.has(e.id)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Absensi GPS &amp; Rekap</h1>
          <p className="mt-1 text-sm text-slate-600">
            Periode {selectedPeriod?.name ?? '—'}. Lakukan absensi mandiri di lokasi
            kegiatan atau pantau rekap kehadiran pribadi.
          </p>
        </div>
        <Link to="/absensi/izin" className="btn-secondary">
          Ajukan Izin / Sakit
        </Link>
      </div>

      {/* Ringkasan Kehadiran Pribadi */}
      <div className="card-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy">Ringkasan Kehadiran Pribadi</h2>
          <span className="text-xs font-semibold text-tealbrand">
            Persentase:{' '}
            {recap.percentage === null ? '—' : `${recap.percentage}%`}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl bg-surface p-3.5 text-center">
            <p className="text-xs text-slate-500">Kegiatan Wajib</p>
            <p className="mt-1 text-xl font-extrabold text-navy">{recap.totalWajib}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3.5 text-center">
            <p className="text-xs text-emerald-700">Hadir</p>
            <p className="mt-1 text-xl font-extrabold text-emerald-700">{recap.hadir}</p>
          </div>
          <div className="rounded-xl bg-indigoaccent-soft p-3.5 text-center">
            <p className="text-xs text-indigoaccent-dark">Izin</p>
            <p className="mt-1 text-xl font-extrabold text-indigoaccent-dark">{recap.izin}</p>
          </div>
          <div className="rounded-xl bg-amber-50 p-3.5 text-center">
            <p className="text-xs text-amber-700">Sakit</p>
            <p className="mt-1 text-xl font-extrabold text-amber-700">{recap.sakit}</p>
          </div>
          <div className="rounded-xl bg-red-50 p-3.5 text-center">
            <p className="text-xs text-red-700">Tidak Hadir</p>
            <p className="mt-1 text-xl font-extrabold text-red-700">{recap.tidakHadir}</p>
          </div>
          <div className="rounded-xl bg-goldaccent-soft p-3.5 text-center">
            <p className="text-xs text-goldaccent-dark">Terlambat</p>
            <p className="mt-1 text-xl font-extrabold text-goldaccent-dark">{recap.terlambat}</p>
          </div>
        </div>

        <p className="mt-4 flex items-start gap-2 rounded-xl bg-surface p-3 text-xs leading-relaxed text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-tealbrand" aria-hidden="true" />
          <span>
            <strong>Rumus Persentase:</strong> Hadir ÷ (Total Kegiatan Wajib − Izin
            Disetujui − Sakit Disetujui) × 100%. Keterlambatan tetap dihitung Hadir dan
            ditampilkan terpisah agar transparan.
          </span>
        </p>
      </div>

      {/* Ringkasan Admin Periode */}
      {isAdmin && allPeriodAttendances.length > 0 && (
        <div className="card-surface p-5">
          <h2 className="text-sm font-bold text-navy">
            Rekap Keseluruhan Periode {selectedPeriod?.name} (Admin)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Total catatan absensi aktif: <strong>{allPeriodAttendances.length}</strong>{' '}
            (Hadir: {allPeriodAttendances.filter((a) => a.status === 'hadir').length},
            Izin: {allPeriodAttendances.filter((a) => a.status === 'izin').length},
            Sakit: {allPeriodAttendances.filter((a) => a.status === 'sakit').length},
            Tidak Hadir:{' '}
            {allPeriodAttendances.filter((a) => a.status === 'tidak_hadir').length}).
          </p>
        </div>
      )}

      {/* Daftar Kegiatan */}
      <div>
        <h2 className="mb-3 text-lg font-bold text-navy">Daftar Kegiatan</h2>
        {loading ? (
          <div className="card-surface p-8 text-center text-sm text-slate-500">
            Memuat daftar absensi...
          </div>
        ) : relevantEvents.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="Belum ada kegiatan absensi"
            description="Kegiatan di mana Anda menjadi peserta wajib atau staf absensi akan tampil di sini."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {relevantEvents.map((ev) => {
              const isMandatory = participantEventIds.has(ev.id);
              const isStaff = staffEventIds.has(ev.id);
              const rec = recap.attMap.get(ev.id);
              const statusKey = rec?.status ?? 'belum_absen';

              return (
                <Link
                  key={ev.id}
                  to={`/absensi/kegiatan/${ev.id}`}
                  className="card-surface group flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-tealbrand/40 hover:shadow-soft"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {isMandatory && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ATTENDANCE_STATUS_BADGE[statusKey]}`}
                        >
                          {ATTENDANCE_STATUS_LABELS[statusKey]}
                          {rec?.is_late ? ' (Terlambat)' : ''}
                        </span>
                      )}
                      {isStaff && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-goldaccent-soft px-2.5 py-0.5 text-[11px] font-bold text-goldaccent-dark">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          Staf Absensi
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Radius {ev.radius_meters} m
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-base font-bold text-navy group-hover:text-tealbrand-dark">
                    {ev.name}
                  </h3>

                  <div className="mt-2 space-y-1 text-xs text-slate-500">
                    <p className="inline-flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-tealbrand" aria-hidden="true" />
                      {formatDateTimeWIB(ev.start_at)}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-goldaccent-dark" aria-hidden="true" />
                      {ev.location_name || 'Lokasi belum diatur'}
                    </p>
                  </div>

                  {rec && (
                    <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                      Metode: {ATTENDANCE_METHOD_LABELS[rec.method]} ·{' '}
                      {formatDateTimeWIB(rec.server_recorded_at)}
                    </p>
                  )}

                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-tealbrand">
                    Buka Halaman Absensi
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
