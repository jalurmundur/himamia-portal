import {
  AlertCircle,
  CheckCircle2,
  History,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTimeWIB, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type {
  DbAuditLog,
  DbDepartment,
  DbMembership,
  DbPeriod,
  DbProfile,
  DbRole,
  DbUserRole,
} from '../../types/database';

export function AdminUsersPage() {
  const { user: currentUser, isSuperAdmin } = useAuth();
  const [tab, setTab] = useState<'users' | 'audit'>('users');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('semua');

  const [profiles, setProfiles] = useState<DbProfile[]>([]);
  const [departments, setDepartments] = useState<DbDepartment[]>([]);
  const [periods, setPeriods] = useState<DbPeriod[]>([]);
  const [roles, setRoles] = useState<DbRole[]>([]);
  const [userRoles, setUserRoles] = useState<DbUserRole[]>([]);
  const [memberships, setMemberships] = useState<DbMembership[]>([]);
  const [auditLogs, setAuditLogs] = useState<DbAuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [resetTarget, setResetTarget] = useState<DbProfile | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetReason, setResetReason] = useState('');
  const [resetting, setResetting] = useState(false);

  const [roleTarget, setRoleTarget] = useState<DbProfile | null>(null);
  const [selectedRoleCode, setSelectedRoleCode] = useState('dept_member');
  const [selectedRoleReason, setSelectedRoleReason] = useState('');

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [pRes, dRes, prRes, rRes, urRes, mRes, aRes] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('departments').select('*').order('sort_order'),
      supabase.from('periods').select('*').order('start_date', { ascending: false }),
      supabase.from('roles').select('*').order('sort_order'),
      supabase.from('user_roles').select('*, role:roles(id, code, name)'),
      supabase
        .from('memberships')
        .select('*, department:departments(id, name, short_name), period:periods(id, name, is_active)'),
      supabase.from('audit_logs').select('*').order('server_time', { ascending: false }).limit(50),
    ]);

    setProfiles((pRes.data as DbProfile[] | null) ?? []);
    setDepartments((dRes.data as DbDepartment[] | null) ?? []);
    setPeriods((prRes.data as DbPeriod[] | null) ?? []);
    setRoles((rRes.data as DbRole[] | null) ?? []);
    setUserRoles((urRes.data as DbUserRole[] | null) ?? []);
    setMemberships((mRes.data as DbMembership[] | null) ?? []);
    setAuditLogs((aRes.data as DbAuditLog[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activePeriod = periods.find((p) => p.is_active) ?? periods[0];

  const filteredProfiles = profiles.filter((p) => {
    const matchStatus = statusFilter === 'semua' || p.account_status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQuery =
      q === '' || p.full_name.toLowerCase().includes(q) || p.nim.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  async function handleToggleActive(target: DbProfile) {
    if (!supabase) return;
    const nextActive = !target.is_active;
    const reason = window.prompt(
      `Masukkan alasan untuk ${nextActive ? 'mengaktifkan' : 'menonaktifkan'} akun ${target.full_name}:`
    );
    if (!reason || reason.trim().length < 3) return;

    setFeedback(null);
    const { error } = await supabase.rpc('set_user_active_status', {
      p_target_user_id: target.id,
      p_is_active: nextActive,
      p_reason: reason.trim(),
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Status akun ${target.full_name} diperbarui menjadi ${nextActive ? 'Aktif' : 'Nonaktif'}.`,
    });
    await loadAll();
  }

  async function handleAssignRole() {
    if (!supabase || !roleTarget) return;
    setFeedback(null);
    const { error } = await supabase.rpc('assign_user_role', {
      p_target_user_id: roleTarget.id,
      p_role_code: selectedRoleCode,
      p_period_id: activePeriod?.id ?? null,
      p_department_id: null,
      p_reason: selectedRoleReason.trim() || 'Penambahan role melalui panel admin',
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({ type: 'ok', text: `Role berhasil ditambahkan untuk ${roleTarget.full_name}.` });
    setRoleTarget(null);
    setSelectedRoleReason('');
    await loadAll();
  }

  async function handleRevokeRole(ur: DbUserRole, ownerName: string) {
    if (!supabase) return;
    const reason = window.prompt(
      `Masukkan alasan pencabutan role "${ur.role?.name}" dari ${ownerName}:`
    );
    if (!reason || reason.trim().length < 3) return;

    setFeedback(null);
    const { error } = await supabase.rpc('revoke_user_role', {
      p_user_role_id: ur.id,
      p_reason: reason.trim(),
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({ type: 'ok', text: 'Role berhasil dicabut dan tercatat di audit log.' });
    await loadAll();
  }

  async function handleResetPassword() {
    if (!supabase || !resetTarget) return;
    if (newPassword.length < 8) {
      setFeedback({ type: 'err', text: 'Password baru minimal 8 karakter.' });
      return;
    }
    if (resetReason.trim().length < 3) {
      setFeedback({ type: 'err', text: 'Alasan reset password wajib diisi.' });
      return;
    }
    setFeedback(null);
    setResetting(true);
    const { data, error } = await supabase.functions.invoke('admin-reset-password', {
      body: {
        targetUserId: resetTarget.id,
        newPassword,
        reason: resetReason.trim(),
      },
    });
    setResetting(false);

    if (error || (data as { error?: string } | null)?.error) {
      setFeedback({
        type: 'err',
        text:
          (data as { error?: string } | null)?.error ??
          'Gagal memanggil fungsi reset password. Pastikan Edge Function "admin-reset-password" sudah di-deploy ke Supabase.',
      });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Password ${resetTarget.full_name} (NIM ${resetTarget.nim}) berhasil direset.`,
    });
    setResetTarget(null);
    setNewPassword('');
    setResetReason('');
    await loadAll();
  }

  const assignableRoles = roles.filter((r) =>
    isSuperAdmin ? true : !['admin', 'super_admin'].includes(r.code)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Manajemen Pengguna &amp; Role</h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola status aktif, multi-role, reset password tanpa email, dan riwayat
            perubahan akun.
          </p>
        </div>
        <button type="button" onClick={() => void loadAll()} className="btn-secondary">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Muat Ulang
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'users'
              ? 'bg-tealbrand text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          Daftar Pengguna ({profiles.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'audit'
              ? 'bg-tealbrand text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          Riwayat Perubahan Akun
        </button>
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

      {tab === 'users' ? (
        <div className="card-surface p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau NIM..."
                className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm text-navy"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy sm:w-48"
            >
              <option value="semua">Semua Status</option>
              <option value="approved">Disetujui (Aktif)</option>
              <option value="pending">Menunggu Verifikasi</option>
              <option value="inactive">Nonaktif</option>
              <option value="rejected">Ditolak</option>
            </select>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Memuat data pengguna...</p>
          ) : filteredProfiles.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Tidak ada pengguna yang cocok dengan filter.
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {filteredProfiles.map((p) => {
                const pRoles = userRoles.filter((ur) => ur.user_id === p.id);
                const pMembership = memberships.find(
                  (m) => m.user_id === p.id && m.period?.is_active
                );
                const reqDept = departments.find((d) => d.id === p.requested_department_id);
                const isSelf = p.id === currentUser?.id;

                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-slate-200 bg-surface/50 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-navy">{p.full_name}</p>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            NIM {p.nim}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              p.account_status === 'approved' && p.is_active
                                ? 'bg-emerald-50 text-emerald-700'
                                : p.account_status === 'pending'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {p.account_status === 'approved' && p.is_active
                              ? 'Aktif'
                              : p.account_status === 'pending'
                              ? 'Pending'
                              : p.account_status === 'rejected'
                              ? 'Ditolak'
                              : 'Nonaktif'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {pMembership
                            ? `${pMembership.position_title} — ${pMembership.department?.name ?? 'Pengurus Inti/Umum'}`
                            : `Pengajuan: ${p.requested_position ?? 'Anggota'} — ${reqDept?.name ?? 'Belum dipilih'}`}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRoleTarget(p);
                            setSelectedRoleCode('dept_member');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy hover:border-tealbrand/50"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Role
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(p);
                            setNewPassword('');
                            setResetReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy hover:border-goldaccent"
                        >
                          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          Reset Password
                        </button>
                        {!isSelf && p.account_status !== 'pending' && (
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(p)}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                              p.is_active
                                ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {p.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        )}
                      </div>
                    </div>

                    {pRoles.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-3">
                        {pRoles.map((ur) => (
                          <span
                            key={ur.id}
                            className="inline-flex items-center gap-1 rounded-full bg-tealbrand-soft px-2.5 py-0.5 text-[11px] font-semibold text-tealbrand-dark"
                          >
                            {ur.role?.name ?? ur.role?.code}
                            <button
                              type="button"
                              title="Cabut role"
                              onClick={() => void handleRevokeRole(ur, p.full_name)}
                              className="ml-0.5 rounded-full p-0.5 hover:bg-red-100 hover:text-red-700"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="card-surface p-5 sm:p-6">
          <h2 className="text-base font-bold text-navy">
            50 Riwayat Perubahan Terbaru (Audit Log)
          </h2>
          {auditLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Belum ada riwayat perubahan tercatat.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Waktu (WIB)</th>
                    <th className="py-2 pr-4">Aksi</th>
                    <th className="py-2 pr-4">Modul</th>
                    <th className="py-2 pr-4">Role Pelaku</th>
                    <th className="py-2">Alasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap py-2.5 pr-4 text-slate-600">
                        {formatDateTimeWIB(log.server_time)}
                      </td>
                      <td className="py-2.5 pr-4 font-bold text-navy">{log.action_type}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{log.module_name}</td>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {log.actor_role_snapshot ?? '—'}
                      </td>
                      <td className="py-2.5 text-slate-700">{log.reason ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Tambah Role */}
      {roleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-soft">
            <h3 className="text-lg font-extrabold text-navy">Tambah Role</h3>
            <p className="mt-1 text-sm text-slate-600">
              Untuk <strong>{roleTarget.full_name}</strong> (NIM {roleTarget.nim})
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Pilih Role
                </label>
                <select
                  value={selectedRoleCode}
                  onChange={(e) => setSelectedRoleCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                >
                  {assignableRoles.map((r) => (
                    <option key={r.id} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan / Alasan
                </label>
                <input
                  type="text"
                  value={selectedRoleReason}
                  onChange={(e) => setSelectedRoleReason(e.target.value)}
                  placeholder="Contoh: Ditunjuk sebagai bendahara periode ini"
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRoleTarget(null)}
                className="btn-secondary px-4 py-2"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleAssignRole()}
                className="btn-primary px-4 py-2"
              >
                Simpan Role
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Reset Password */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-soft">
            <h3 className="text-lg font-extrabold text-navy">Reset Password Pengguna</h3>
            <p className="mt-1 text-sm text-slate-600">
              Tetapkan password sementara baru untuk{' '}
              <strong>{resetTarget.full_name}</strong> (NIM {resetTarget.nim}).
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Password Baru (min. 8 karakter)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alasan Reset (wajib)
                </label>
                <input
                  type="text"
                  value={resetReason}
                  onChange={(e) => setResetReason(e.target.value)}
                  placeholder="Contoh: Pengurus lupa password"
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="btn-secondary px-4 py-2"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleResetPassword()}
                className="btn-primary px-4 py-2"
              >
                {resetting ? 'Mereset...' : 'Reset Password'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
