import { History, RefreshCw, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDateTimeWIB } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type { DbAuditLog, DbEvent, DbProfile } from '../../types/database';

export function AdminAuditLogPage() {
  const [logs, setLogs] = useState<DbAuditLog[]>([]);
  const [profiles, setProfiles] = useState<DbProfile[]>([]);
  const [events, setEvents] = useState<DbEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const [moduleFilter, setModuleFilter] = useState('semua');
  const [actionFilter, setActionFilter] = useState('semua');
  const [actorFilter, setActorFilter] = useState('semua');
  const [eventFilter, setEventFilter] = useState('semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    let query = supabase
      .from('audit_logs')
      .select('*')
      .order('server_time', { ascending: false })
      .limit(200);

    if (moduleFilter !== 'semua') query = query.eq('module_name', moduleFilter);
    if (actionFilter !== 'semua') query = query.eq('action_type', actionFilter);
    if (actorFilter !== 'semua') query = query.eq('actor_id', actorFilter);
    if (eventFilter !== 'semua') query = query.eq('event_id', eventFilter);
    if (dateFrom) query = query.gte('server_time', `${dateFrom}T00:00:00+07:00`);
    if (dateTo) query = query.lte('server_time', `${dateTo}T23:59:59+07:00`);

    const [lRes, pRes, eRes] = await Promise.all([
      query,
      supabase.from('profiles').select('id, full_name, nim').order('full_name'),
      supabase.from('events').select('id, name').order('start_at', { ascending: false }),
    ]);

    setLogs((lRes.data as DbAuditLog[] | null) ?? []);
    setProfiles((pRes.data as DbProfile[] | null) ?? []);
    setEvents((eRes.data as DbEvent[] | null) ?? []);
    setLoading(false);
  }, [moduleFilter, actionFilter, actorFilter, eventFilter, dateFrom, dateTo]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const eventMap = new Map(events.map((e) => [e.id, e]));

  const filtered = logs.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const actorName = l.actor_id ? profileMap.get(l.actor_id)?.full_name ?? '' : '';
    return (
      l.action_type.toLowerCase().includes(q) ||
      l.module_name.toLowerCase().includes(q) ||
      (l.reason ?? '').toLowerCase().includes(q) ||
      actorName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Audit Log Sistem</h1>
          <p className="mt-1 text-sm text-slate-600">
            Catatan otomatis anti-manipulasi (tidak dapat diubah atau dihapus) untuk
            absensi, role, akun, konten bidang, proker, dan kegiatan.
          </p>
        </div>
        <button type="button" onClick={() => void loadData()} className="btn-secondary">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Muat Ulang
        </button>
      </div>

      <div className="card-surface grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari aksi, pelaku, atau alasan..."
            className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-xs text-navy"
          />
        </div>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
        >
          <option value="semua">Semua Modul</option>
          <option value="attendance">Absensi</option>
          <option value="leave_requests">Izin &amp; Sakit</option>
          <option value="profiles">Akun &amp; Profil</option>
          <option value="user_roles">Role Pengguna</option>
          <option value="memberships">Keanggotaan</option>
          <option value="periods">Periode</option>
          <option value="work_programs">Program Kerja</option>
          <option value="department_posts">Konten Bidang</option>
          <option value="internal_notes">Ruang Internal Bidang</option>
          <option value="events">Kegiatan</option>
        </select>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
        >
          <option value="semua">Semua Jenis Tindakan</option>
          <option value="INSERT">INSERT</option>
          <option value="UPDATE">UPDATE</option>
          <option value="APPROVE_ACCOUNT">APPROVE_ACCOUNT</option>
          <option value="REJECT_ACCOUNT">REJECT_ACCOUNT</option>
          <option value="ASSIGN_ROLE">ASSIGN_ROLE</option>
          <option value="REVOKE_ROLE">REVOKE_ROLE</option>
          <option value="RESET_PASSWORD">RESET_PASSWORD</option>
        </select>

        <select
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
        >
          <option value="semua">Semua Pengguna Pelaku</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name} ({p.nim})
            </option>
          ))}
        </select>

        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs text-navy"
        >
          <option value="semua">Semua Kegiatan</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.name}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Dari tanggal"
            className="rounded-xl border border-slate-200 bg-surface px-2.5 py-2 text-xs text-navy"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Sampai tanggal"
            className="rounded-xl border border-slate-200 bg-surface px-2.5 py-2 text-xs text-navy"
          />
        </div>
      </div>

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat catatan audit log...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="Belum ada catatan audit log yang cocok"
          description="Setiap perubahan penting di sistem akan tercatat otomatis dengan waktu server."
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((log) => {
            const actor = log.actor_id ? profileMap.get(log.actor_id) : null;
            const ev = log.event_id ? eventMap.get(log.event_id) : null;
            const isOpen = expandedId === log.id;
            return (
              <div key={log.id} className="card-surface p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-navy px-2.5 py-0.5 font-bold text-white">
                      {log.action_type}
                    </span>
                    <span className="rounded-full bg-tealbrand-soft px-2.5 py-0.5 font-semibold text-tealbrand-dark">
                      {log.module_name}
                    </span>
                    <span className="font-semibold text-navy">
                      {actor ? `${actor.full_name} (${actor.nim})` : 'Sistem'}
                    </span>
                    <span className="text-slate-500">
                      [{log.actor_role_snapshot ?? '—'}]
                    </span>
                  </div>
                  <span className="text-slate-500">{formatDateTimeWIB(log.server_time)}</span>
                </div>

                {(log.reason || ev) && (
                  <p className="mt-2 text-slate-700">
                    {ev && <span className="font-semibold text-indigoaccent">Kegiatan: {ev.name} · </span>}
                    {log.reason && <span>Alasan: {log.reason}</span>}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : log.id)}
                  className="mt-2 font-semibold text-tealbrand hover:underline"
                >
                  {isOpen ? 'Tutup Detail Perubahan' : 'Lihat Data Sebelum & Sesudah'}
                </button>

                {isOpen && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-surface p-3">
                      <p className="mb-1 font-bold text-slate-600">Data Sebelum</p>
                      <pre className="max-h-48 overflow-auto text-[11px] text-slate-700">
                        {log.before_data ? JSON.stringify(log.before_data, null, 2) : '—'}
                      </pre>
                    </div>
                    <div className="rounded-xl bg-surface p-3">
                      <p className="mb-1 font-bold text-slate-600">Data Sesudah</p>
                      <pre className="max-h-48 overflow-auto text-[11px] text-slate-700">
                        {log.after_data ? JSON.stringify(log.after_data, null, 2) : '—'}
                      </pre>
                    </div>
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
