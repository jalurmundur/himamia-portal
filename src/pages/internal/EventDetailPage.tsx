import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTimeWIB, translateAuthError } from '../../lib/formatters';
import { EVENT_TYPE_LABELS } from '../../lib/labels';
import { supabase } from '../../lib/supabase';
import type {
  DbDepartment,
  DbEvent,
  DbEventDivision,
  DbEventMember,
  DbEventParticipant,
  DbEventStaff,
  DbProfile,
} from '../../types/database';

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { isAdmin, user } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'panitia' | 'peserta' | 'staf'>('panitia');
  const [event, setEvent] = useState<DbEvent | null>(null);
  const [divisions, setDivisions] = useState<DbEventDivision[]>([]);
  const [members, setMembers] = useState<DbEventMember[]>([]);
  const [participants, setParticipants] = useState<DbEventParticipant[]>([]);
  const [staff, setStaff] = useState<DbEventStaff[]>([]);
  const [profiles, setProfiles] = useState<DbProfile[]>([]);
  const [departments, setDepartments] = useState<DbDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Forms panitia
  const [divName, setDivName] = useState('');
  const [divCoordId, setDivCoordId] = useState('');
  const [memDivId, setMemDivId] = useState('');
  const [memUserId, setMemUserId] = useState('');
  const [memRoleTitle, setMemRoleTitle] = useState('Anggota Divisi');

  // Forms peserta wajib
  const [bulkMode, setBulkMode] = useState<
    'all_active' | 'department' | 'position' | 'division' | 'all_committee' | 'individuals'
  >('all_active');
  const [bulkDeptId, setBulkDeptId] = useState('');
  const [bulkDivId, setBulkDivId] = useState('');
  const [bulkPosition, setBulkPosition] = useState('');
  const [bulkUserId, setBulkUserId] = useState('');

  // Form staf absensi
  const [staffUserId, setStaffUserId] = useState('');

  const isManager =
    isAdmin || divisions.some((d) => d.coordinator_id && d.coordinator_id === user?.id);

  const loadAll = useCallback(async () => {
    if (!supabase || !id) return;
    setLoading(true);
    const [eRes, divRes, memRes, partRes, stRes, profRes, deptRes] = await Promise.all([
      supabase.from('events').select('*, work_program:work_programs(id, name)').eq('id', id).maybeSingle(),
      supabase
        .from('event_divisions')
        .select('*, coordinator:profiles!event_divisions_coordinator_id_fkey(id, full_name, nim)')
        .eq('event_id', id)
        .order('name'),
      supabase
        .from('event_members')
        .select('*, profile:profiles!event_members_user_id_fkey(id, full_name, nim)')
        .eq('event_id', id),
      supabase
        .from('event_participants')
        .select('*, profile:profiles!event_participants_user_id_fkey(id, full_name, nim)')
        .eq('event_id', id)
        .order('added_at'),
      supabase
        .from('event_staff')
        .select('*, profile:profiles!event_staff_user_id_fkey(id, full_name, nim)')
        .eq('event_id', id),
      supabase.from('profiles').select('id, full_name, nim').eq('account_status', 'approved').eq('is_active', true).order('full_name'),
      supabase.from('departments').select('*').order('sort_order'),
    ]);

    setEvent((eRes.data as DbEvent | null) ?? null);
    const divs = (divRes.data as DbEventDivision[] | null) ?? [];
    setDivisions(divs);
    if (divs.length > 0 && !memDivId) setMemDivId(divs[0].id);
    setMembers((memRes.data as DbEventMember[] | null) ?? []);
    setParticipants((partRes.data as DbEventParticipant[] | null) ?? []);
    setStaff((stRes.data as DbEventStaff[] | null) ?? []);
    setProfiles((profRes.data as DbProfile[] | null) ?? []);
    setDepartments((deptRes.data as DbDepartment[] | null) ?? []);
    setLoading(false);
  }, [id, memDivId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleAddDivision(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !id) return;
    setFeedback(null);
    const { error } = await supabase.from('event_divisions').insert({
      event_id: id,
      name: divName.trim(),
      coordinator_id: divCoordId || null,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setDivName('');
    setDivCoordId('');
    setFeedback({ type: 'ok', text: 'Divisi kepanitiaan ditambahkan.' });
    await loadAll();
  }

  async function handleAddMember(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !id) return;
    setFeedback(null);
    const { error } = await supabase.from('event_members').insert({
      event_id: id,
      division_id: memDivId,
      user_id: memUserId,
      role_title: memRoleTitle.trim() || 'Anggota Divisi',
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setMemUserId('');
    setFeedback({ type: 'ok', text: 'Anggota panitia ditambahkan ke divisi.' });
    await loadAll();
  }

  async function handleRemoveMember(memberId: string) {
    if (!supabase) return;
    await supabase.from('event_members').delete().eq('id', memberId);
    await loadAll();
  }

  async function handleBulkAddParticipants(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !id) return;
    setFeedback(null);

    const { data, error } = await supabase.rpc('add_event_participants_bulk', {
      p_event_id: id,
      p_mode: bulkMode,
      p_department_id: bulkMode === 'department' ? bulkDeptId || null : null,
      p_division_id: bulkMode === 'division' ? bulkDivId || null : null,
      p_position_title: bulkMode === 'position' ? bulkPosition.trim() || null : null,
      p_user_ids: bulkMode === 'individuals' && bulkUserId ? [bulkUserId] : null,
    });

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `${data ?? 0} peserta wajib baru ditambahkan (peserta ganda otomatis dicegah).`,
    });
    setBulkUserId('');
    await loadAll();
  }

  async function handleRemoveParticipant(participantId: string) {
    if (!supabase) return;
    await supabase.from('event_participants').delete().eq('id', participantId);
    await loadAll();
  }

  async function handleAssignStaff(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !id || !staffUserId) return;
    setFeedback(null);
    const { error } = await supabase.rpc('assign_event_staff', {
      p_event_id: id,
      p_user_id: staffUserId,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setStaffUserId('');
    setFeedback({ type: 'ok', text: 'Staf absensi khusus kegiatan berhasil ditunjuk.' });
    await loadAll();
  }

  async function handleRemoveStaff(userId: string) {
    if (!supabase || !id) return;
    const { error } = await supabase.rpc('remove_event_staff', {
      p_event_id: id,
      p_user_id: userId,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    await loadAll();
  }

  async function handleArchiveEvent() {
    if (!supabase || !id || !window.confirm('Arsipkan kegiatan ini?')) return;
    const { error } = await supabase
      .from('events')
      .update({ archived_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    navigate('/kegiatan', { replace: true });
  }

  if (loading) {
    return (
      <div className="card-surface p-8 text-center text-sm text-slate-500">
        Memuat detail kegiatan...
      </div>
    );
  }

  if (!event) {
    return (
      <div className="card-surface p-8 text-center">
        <p className="text-sm text-slate-600">Kegiatan tidak ditemukan.</p>
        <Link to="/kegiatan" className="btn-primary mt-4">
          Kembali
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/kegiatan"
            className="inline-flex items-center gap-1 text-xs font-semibold text-tealbrand hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Semua Kegiatan
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigoaccent-soft px-2.5 py-0.5 text-[11px] font-bold text-indigoaccent-dark">
              {EVENT_TYPE_LABELS[event.event_type]}
            </span>
            {event.work_program && (
              <span className="rounded-full bg-tealbrand-soft px-2.5 py-0.5 text-[11px] font-bold text-tealbrand-dark">
                Proker: {event.work_program.name}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-navy">{event.name}</h1>
          <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="h-3.5 w-3.5 text-tealbrand" aria-hidden="true" />
              {formatDateTimeWIB(event.start_at)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-goldaccent-dark" aria-hidden="true" />
              {event.location_name}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to={`/absensi/kegiatan/${event.id}`} className="btn-primary px-4 py-2 text-xs">
            Buka Absensi GPS
          </Link>
          {isAdmin && (
            <button
              type="button"
              onClick={() => void handleArchiveEvent()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
              Arsipkan Kegiatan
            </button>
          )}
        </div>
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
          onClick={() => setTab('panitia')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'panitia'
              ? 'bg-tealbrand text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          Divisi &amp; Panitia ({divisions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('peserta')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'peserta'
              ? 'bg-tealbrand text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Peserta Wajib ({participants.length})
        </button>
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
          Staf Absensi ({staff.length})
        </button>
      </div>

      {/* TAB PANITIA */}
      {tab === 'panitia' && (
        <div className="space-y-5">
          {isManager && (
            <div className="grid gap-4 lg:grid-cols-2">
              <form onSubmit={handleAddDivision} className="card-surface space-y-3 p-5">
                <h2 className="text-sm font-bold text-navy">Tambah Divisi Kepanitiaan</h2>
                <input
                  required
                  type="text"
                  value={divName}
                  onChange={(e) => setDivName(e.target.value)}
                  placeholder="Contoh: Divisi Acara / Logistik / Konsumsi / PDD"
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
                <select
                  value={divCoordId}
                  onChange={(e) => setDivCoordId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                >
                  <option value="">Koordinator divisi (opsional)</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.nim})
                    </option>
                  ))}
                </select>
                <button type="submit" className="btn-primary px-4 py-2 text-xs">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Tambah Divisi
                </button>
              </form>

              <form onSubmit={handleAddMember} className="card-surface space-y-3 p-5">
                <h2 className="text-sm font-bold text-navy">Tambah Anggota ke Divisi</h2>
                <select
                  required
                  value={memDivId}
                  onChange={(e) => setMemDivId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                >
                  <option value="">Pilih divisi...</option>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    required
                    value={memUserId}
                    onChange={(e) => setMemUserId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                  >
                    <option value="">Pilih pengurus...</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name} ({p.nim})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={memRoleTitle}
                    onChange={(e) => setMemRoleTitle(e.target.value)}
                    placeholder="Peran (mis. Anggota)"
                    className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                  />
                </div>
                <button
                  type="submit"
                  disabled={divisions.length === 0}
                  className="btn-primary px-4 py-2 text-xs"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Tambahkan ke Divisi
                </button>
              </form>
            </div>
          )}

          {divisions.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Belum ada divisi kepanitiaan"
              description="Susunan panitia kegiatan terpisah dari bidang tetap sehingga satu pengurus bisa ditempatkan pada divisi berbeda di tiap kegiatan."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {divisions.map((div) => {
                const divMembers = members.filter((m) => m.division_id === div.id);
                return (
                  <div key={div.id} className="card-surface p-5">
                    <h3 className="text-base font-bold text-navy">{div.name}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Koordinator: {div.coordinator?.full_name ?? 'Belum ditentukan'}
                    </p>
                    <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                      {divMembers.length === 0 ? (
                        <li className="text-xs text-slate-400">Belum ada anggota.</li>
                      ) : (
                        divMembers.map((m) => (
                          <li
                            key={m.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2 text-xs"
                          >
                            <span>
                              <strong className="text-navy">{m.profile?.full_name}</strong>{' '}
                              <span className="text-slate-500">({m.role_title})</span>
                            </span>
                            {isManager && (
                              <button
                                type="button"
                                onClick={() => void handleRemoveMember(m.id)}
                                className="text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB PESERTA WAJIB */}
      {tab === 'peserta' && (
        <div className="space-y-5">
          {isManager && (
            <form onSubmit={handleBulkAddParticipants} className="card-surface space-y-4 p-5">
              <h2 className="text-sm font-bold text-navy">
                Tambah Peserta Wajib (Otomatis Anti-Duplikasi)
              </h2>
              <div className="grid gap-3 md:grid-cols-3">
                <select
                  value={bulkMode}
                  onChange={(e) => setBulkMode(e.target.value as typeof bulkMode)}
                  className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                >
                  <option value="all_active">Seluruh Pengurus Aktif</option>
                  <option value="department">Berdasarkan Bidang</option>
                  <option value="position">Berdasarkan Jabatan</option>
                  <option value="division">Berdasarkan Divisi Panitia</option>
                  <option value="all_committee">Seluruh Anggota Panitia</option>
                  <option value="individuals">Individu Tertentu</option>
                </select>

                {bulkMode === 'department' && (
                  <select
                    required
                    value={bulkDeptId}
                    onChange={(e) => setBulkDeptId(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                  >
                    <option value="">Pilih bidang...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                )}

                {bulkMode === 'position' && (
                  <input
                    required
                    type="text"
                    value={bulkPosition}
                    onChange={(e) => setBulkPosition(e.target.value)}
                    placeholder="Contoh: Koordinator / Anggota"
                    className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                  />
                )}

                {bulkMode === 'division' && (
                  <select
                    required
                    value={bulkDivId}
                    onChange={(e) => setBulkDivId(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                  >
                    <option value="">Pilih divisi...</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                )}

                {bulkMode === 'individuals' && (
                  <select
                    required
                    value={bulkUserId}
                    onChange={(e) => setBulkUserId(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                  >
                    <option value="">Pilih pengurus...</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name} ({p.nim})
                      </option>
                    ))}
                  </select>
                )}

                <button type="submit" className="btn-primary px-4 py-2 text-xs sm:text-sm">
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Tambahkan Peserta
                </button>
              </div>
            </form>
          )}

          {participants.length === 0 ? (
            <EmptyState
              icon={UserPlus}
              title="Belum ada peserta wajib"
              description="Daftar peserta wajib menjadi dasar rekap absensi pada Tahap 5. Pengurus yang tidak diwajibkan tidak akan tercatat tidak hadir."
            />
          ) : (
            <div className="card-surface overflow-x-auto p-5">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Nama</th>
                    <th className="py-2 pr-4">NIM</th>
                    <th className="py-2 pr-4">Sumber Kelompok</th>
                    {isManager && <th className="py-2 text-right">Hapus</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {participants.map((pt) => (
                    <tr key={pt.id}>
                      <td className="py-2.5 pr-4 font-semibold text-navy">
                        {pt.profile?.full_name ?? '—'}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">{pt.profile?.nim ?? '—'}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-500">{pt.source_group}</td>
                      {isManager && (
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => void handleRemoveParticipant(pt.id)}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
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
      )}

      {/* TAB STAF ABSENSI */}
      {tab === 'staf' && (
        <div className="space-y-5">
          {isAdmin && (
            <form onSubmit={handleAssignStaff} className="card-surface flex flex-col gap-3 p-5 sm:flex-row">
              <select
                required
                value={staffUserId}
                onChange={(e) => setStaffUserId(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                <option value="">Pilih pengurus untuk ditunjuk sebagai staf absensi...</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.nim})
                  </option>
                ))}
              </select>
              <button type="submit" className="btn-primary px-5 py-2 text-xs sm:text-sm">
                Tunjuk Staf Absensi
              </button>
            </form>
          )}

          {staff.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="Belum ada staf absensi ditunjuk"
              description="Staf absensi khusus kegiatan hanya dapat mencatat absensi manual pada kegiatan yang ditugaskan kepadanya (Tahap 5)."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {staff.map((st) => (
                <div
                  key={st.id}
                  className="card-surface flex items-center justify-between gap-3 p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-navy">{st.profile?.full_name}</p>
                    <p className="text-xs text-slate-500">NIM {st.profile?.nim}</p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveStaff(st.user_id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
