import { AlertCircle, CheckCircle2, Lock, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTimeWIB, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';

export function ProfilePage() {
  const { profile, roles, memberships, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function handleSaveName(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !profile) return;
    setNameMsg(null);
    if (fullName.trim().length < 3) {
      setNameMsg({ type: 'err', text: 'Nama lengkap minimal 3 karakter.' });
      return;
    }
    setSavingName(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim() })
      .eq('id', profile.id);
    setSavingName(false);

    if (error) {
      setNameMsg({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    await refreshProfile();
    setNameMsg({ type: 'ok', text: 'Nama profil berhasil diperbarui.' });
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setPassMsg(null);
    if (newPassword.length < 8) {
      setPassMsg({ type: 'err', text: 'Password baru minimal 8 karakter.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({ type: 'err', text: 'Konfirmasi password tidak cocok.' });
      return;
    }
    setSavingPass(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPass(false);

    if (error) {
      setPassMsg({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    setPassMsg({ type: 'ok', text: 'Password berhasil diubah.' });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">Profil &amp; Password</h1>
        <p className="mt-1 text-sm text-slate-600">
          NIM dan hak akses dikelola oleh admin agar data organisasi tetap akurat.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy">Informasi Akun</h2>
          <form onSubmit={handleSaveName} className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                NIM (Identitas Login)
              </label>
              <input
                type="text"
                readOnly
                value={profile?.nim ?? ''}
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-sm font-semibold text-slate-600"
              />
            </div>

            <div>
              <label
                htmlFor="prof-name"
                className="mb-1.5 block text-xs font-semibold text-slate-600"
              >
                Nama Lengkap
              </label>
              <input
                id="prof-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
              />
            </div>

            <div className="text-xs text-slate-500">
              Disetujui pada: <strong>{formatDateTimeWIB(profile?.approved_at)}</strong>
            </div>

            {nameMsg && (
              <div
                className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
                  nameMsg.type === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {nameMsg.type === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{nameMsg.text}</span>
              </div>
            )}

            <button type="submit" disabled={savingName} className="btn-primary">
              <Save className="h-4 w-4" aria-hidden="true" />
              {savingName ? 'Menyimpan...' : 'Simpan Perubahan Nama'}
            </button>
          </form>
        </div>

        <div className="card-surface p-6">
          <h2 className="inline-flex items-center gap-2 text-base font-bold text-navy">
            <Lock className="h-4 w-4 text-tealbrand" aria-hidden="true" />
            Ganti Password
          </h2>
          <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="new-pass"
                className="mb-1.5 block text-xs font-semibold text-slate-600"
              >
                Password Baru
              </label>
              <input
                id="new-pass"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-pass"
                className="mb-1.5 block text-xs font-semibold text-slate-600"
              >
                Konfirmasi Password Baru
              </label>
              <input
                id="confirm-pass"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password baru"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
              />
            </div>

            {passMsg && (
              <div
                className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
                  passMsg.type === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {passMsg.type === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{passMsg.text}</span>
              </div>
            )}

            <button type="submit" disabled={savingPass} className="btn-primary">
              {savingPass ? 'Memperbarui...' : 'Ubah Password'}
            </button>
          </form>
        </div>
      </div>

      <div className="card-surface p-6">
        <h2 className="text-base font-bold text-navy">Riwayat Jabatan &amp; Role</h2>
        {memberships.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Belum ada riwayat jabatan tercatat.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Periode</th>
                  <th className="py-2 pr-4">Bidang</th>
                  <th className="py-2 pr-4">Jabatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {memberships.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-4 font-semibold text-navy">
                      {m.period?.name ?? '—'}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">
                      {m.department?.name ?? 'Pengurus Inti / Umum'}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">{m.position_title}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          <span className="text-xs font-semibold text-slate-500">Role aktif:</span>
          {roles.length === 0 ? (
            <span className="text-xs text-slate-500">Pengurus aktif</span>
          ) : (
            roles.map((r) => (
              <span
                key={r.id}
                className="rounded-full bg-tealbrand-soft px-2.5 py-0.5 text-xs font-semibold text-tealbrand-dark"
              >
                {r.role?.name ?? r.role?.code}
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
