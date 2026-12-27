import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTimeWIB, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type {
  DbDepartment,
  DbPeriod,
  DbProfile,
  DbRole,
} from '../../types/database';

interface ApprovalDraft {
  departmentId: string;
  periodId: string;
  positionTitle: string;
  roleCodes: string[];
}

export function AdminVerificationPage() {
  const { isSuperAdmin } = useAuth();
  const [pendingUsers, setPendingUsers] = useState<DbProfile[]>([]);
  const [departments, setDepartments] = useState<DbDepartment[]>([]);
  const [periods, setPeriods] = useState<DbPeriod[]>([]);
  const [roles, setRoles] = useState<DbRole[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ApprovalDraft>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<DbProfile | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [pRes, dRes, prRes, rRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('*')
        .eq('account_status', 'pending')
        .order('created_at', { ascending: true }),
      supabase.from('departments').select('*').order('sort_order'),
      supabase.from('periods').select('*').order('start_date', { ascending: false }),
      supabase.from('roles').select('*').order('sort_order'),
    ]);

    const pList = (pRes.data as DbProfile[] | null) ?? [];
    const prList = (prRes.data as DbPeriod[] | null) ?? [];
    const defaultPeriodId = prList.find((p) => p.is_active)?.id ?? prList[0]?.id ?? '';

    setPendingUsers(pList);
    setDepartments((dRes.data as DbDepartment[] | null) ?? []);
    setPeriods(prList);
    setRoles((rRes.data as DbRole[] | null) ?? []);

    const nextDrafts: Record<string, ApprovalDraft> = {};
    for (const u of pList) {
      nextDrafts[u.id] = {
        departmentId: u.requested_department_id ?? '',
        periodId: u.requested_period_id ?? defaultPeriodId,
        positionTitle: u.requested_position ?? 'Anggota',
        roleCodes: ['dept_member'],
      };
    }
    setDrafts(nextDrafts);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function updateDraft(userId: string, patch: Partial<ApprovalDraft>) {
    setDrafts((prev) => ({
      ...prev,
      [userId]: { ...prev[userId], ...patch },
    }));
  }

  function toggleRole(userId: string, code: string) {
    const current = drafts[userId]?.roleCodes ?? [];
    const next = current.includes(code)
      ? current.filter((c) => c !== code)
      : [...current, code];
    updateDraft(userId, { roleCodes: next });
  }

  async function handleApprove(user: DbProfile) {
    if (!supabase) return;
    const draft = drafts[user.id];
    if (!draft?.periodId) {
      setFeedback({ type: 'err', text: 'Pilih periode kepengurusan terlebih dahulu.' });
      return;
    }

    setFeedback(null);
    setBusyId(user.id);
    const { error } = await supabase.rpc('approve_user_account', {
      p_target_user_id: user.id,
      p_period_id: draft.periodId,
      p_department_id: draft.departmentId || null,
      p_position_title: draft.positionTitle.trim() || 'Anggota',
      p_role_codes: draft.roleCodes.length > 0 ? draft.roleCodes : ['dept_member'],
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Akun ${user.full_name} (NIM ${user.nim}) berhasil disetujui dan diaktifkan.`,
    });
    await loadData();
  }

  async function handleRejectSubmit() {
    if (!supabase || !rejectTarget) return;
    if (rejectReason.trim().length < 3) {
      setFeedback({ type: 'err', text: 'Alasan penolakan wajib diisi.' });
      return;
    }

    setFeedback(null);
    setBusyId(rejectTarget.id);
    const { error } = await supabase.rpc('reject_user_account', {
      p_target_user_id: rejectTarget.id,
      p_reason: rejectReason.trim(),
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Pendaftaran ${rejectTarget.full_name} telah ditolak dan tercatat di audit log.`,
    });
    setRejectTarget(null);
    setRejectReason('');
    await loadData();
  }

  const assignableRoles = roles.filter((r) =>
    isSuperAdmin ? true : !['admin', 'super_admin'].includes(r.code)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Verifikasi Akun Pendaftar</h1>
          <p className="mt-1 text-sm text-slate-600">
            Periksa data pendaftar baru, sesuaikan bidang/jabatan/role, lalu setujui atau
            tolak.
          </p>
        </div>
        <button type="button" onClick={() => void loadData()} className="btn-secondary">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Muat Ulang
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

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat antrean pendaftar...
        </div>
      ) : pendingUsers.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="Tidak ada pendaftar yang menunggu verifikasi"
          description="Akun pengurus baru yang mendaftar melalui halaman /daftar akan muncul di sini."
        />
      ) : (
        <div className="space-y-4">
          {pendingUsers.map((user) => {
            const draft = drafts[user.id];
            if (!draft) return null;
            return (
              <div key={user.id} className="card-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-navy">{user.full_name}</h2>
                    <p className="text-sm text-slate-600">
                      NIM: <strong className="text-navy">{user.nim}</strong> · Daftar:{' '}
                      {formatDateTimeWIB(user.created_at)}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                    Menunggu Persetujuan
                  </span>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Periode
                    </label>
                    <select
                      value={draft.periodId}
                      onChange={(e) => updateDraft(user.id, { periodId: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                    >
                      {periods.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Bidang Ditetapkan
                    </label>
                    <select
                      value={draft.departmentId}
                      onChange={(e) =>
                        updateDraft(user.id, { departmentId: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                    >
                      <option value="">Tanpa bidang (Pengurus Inti/Umum)</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Jabatan Ditetapkan
                    </label>
                    <input
                      type="text"
                      value={draft.positionTitle}
                      onChange={(e) =>
                        updateDraft(user.id, { positionTitle: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold text-slate-600">
                    Role Awal (bisa pilih lebih dari satu)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {assignableRoles.map((role) => {
                      const active = draft.roleCodes.includes(role.code);
                      return (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => toggleRole(user.id, role.code)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                            active
                              ? 'border-tealbrand bg-tealbrand text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-tealbrand/50'
                          }`}
                        >
                          {role.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap justify-end gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={busyId === user.id}
                    onClick={() => {
                      setRejectTarget(user);
                      setRejectReason('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    Tolak
                  </button>
                  <button
                    type="button"
                    disabled={busyId === user.id}
                    onClick={() => void handleApprove(user)}
                    className="btn-primary px-5 py-2"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {busyId === user.id ? 'Memproses...' : 'Setujui & Aktifkan Akun'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tolak Pendaftaran */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-soft">
            <h3 className="text-lg font-extrabold text-navy">Tolak Pendaftaran</h3>
            <p className="mt-1 text-sm text-slate-600">
              Pendaftaran <strong>{rejectTarget.full_name}</strong> (NIM{' '}
              {rejectTarget.nim}) akan ditolak.
            </p>
            <label
              htmlFor="reject-reason"
              className="mt-4 mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Alasan penolakan (wajib)
            </label>
            <textarea
              id="reject-reason"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: NIM tidak terdaftar sebagai pengurus aktif periode ini."
              className="w-full rounded-xl border border-slate-200 bg-surface p-3 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="btn-secondary px-4 py-2"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() => void handleRejectSubmit()}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                Konfirmasi Tolak
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
