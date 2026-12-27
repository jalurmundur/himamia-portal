import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  IdCard,
  Info,
  Lock,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { LogoPair } from '../components/brand/LogoPair';
import { MoleculePattern } from '../components/brand/MoleculePattern';
import { APP_IDENTITY, FIXED_DEPARTMENTS } from '../config/constants';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { DbDepartment, DbPeriod } from '../types/database';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter.'),
    nim: z
      .string()
      .trim()
      .regex(/^[0-9A-Za-z._-]{5,30}$/, 'NIM harus 5–30 karakter tanpa spasi.'),
    password: z.string().min(8, 'Password minimal 8 karakter.'),
    confirmPassword: z.string().min(1, 'Konfirmasi password wajib diisi.'),
    requestedDepartmentId: z.string().min(1, 'Pilih bidang yang diajukan.'),
    requestedPosition: z.string().trim().min(2, 'Jabatan yang diajukan wajib diisi.'),
    requestedPeriodId: z.string().min(1, 'Pilih periode kepengurusan.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Konfirmasi password tidak sama.',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { configured, registerWithNim } = useAuth();
  const navigate = useNavigate();

  const [departments, setDepartments] = useState<DbDepartment[]>([]);
  const [periods, setPeriods] = useState<DbPeriod[]>([]);
  const [loadingOptions, setLoadingOptions] = useState<boolean>(configured);
  const [serverError, setServerError] = useState<string | null>(null);
  const [registeredNim, setRegisteredNim] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      nim: '',
      password: '',
      confirmPassword: '',
      requestedDepartmentId: '',
      requestedPosition: 'Anggota',
      requestedPeriodId: '',
    },
  });

  useEffect(() => {
    if (!supabase) {
      setLoadingOptions(false);
      return;
    }

    let mounted = true;
    Promise.all([
      supabase.from('departments').select('*').eq('is_active', true).order('sort_order'),
      supabase.from('periods').select('*').eq('is_archived', false).order('start_date', { ascending: false }),
    ]).then(([deptRes, periodRes]) => {
      if (!mounted) return;
      const depts = (deptRes.data as DbDepartment[] | null) ?? [];
      const prds = (periodRes.data as DbPeriod[] | null) ?? [];
      setDepartments(depts);
      setPeriods(prds);
      const activePrd = prds.find((p) => p.is_active) ?? prds[0];
      if (activePrd) setValue('requestedPeriodId', activePrd.id);
      setLoadingOptions(false);
    });

    return () => {
      mounted = false;
    };
  }, [setValue]);

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null);
    const res = await registerWithNim({
      fullName: values.fullName,
      nim: values.nim,
      password: values.password,
      requestedDepartmentId: values.requestedDepartmentId,
      requestedPosition: values.requestedPosition,
      requestedPeriodId: values.requestedPeriodId,
    });
    if (res.error) {
      setServerError(res.error);
      return;
    }
    setRegisteredNim(values.nim);
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-navy px-4 py-10">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(8,127,140,0.30),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(198,163,90,0.18),transparent_45%)]"
      />
      <MoleculePattern className="absolute -left-16 bottom-0 h-72 w-auto opacity-75" />

      <div className="relative mx-auto w-full max-w-xl">
        <Link
          to="/login"
          className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-200 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Halaman Login
        </Link>

        <div className="rounded-3xl border border-white/15 bg-white p-7 shadow-soft sm:p-9">
          {registeredNim ? (
            <div className="py-4 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-extrabold text-navy">
                Pendaftaran Berhasil Dikirim
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Akun dengan NIM <strong>{registeredNim}</strong> saat ini berstatus{' '}
                <strong className="text-amber-700">Menunggu Persetujuan Admin</strong>.
                Anda baru dapat mengakses dashboard internal setelah admin menyetujui
                akun Anda.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/menunggu-verifikasi', { replace: true })}
                  className="btn-primary"
                >
                  Lihat Status Akun
                </button>
                <Link to="/" className="btn-secondary">
                  Ke Website Publik
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center text-center">
                <LogoPair variant="light" size="sm" showText={false} />
                <h1 className="mt-3 text-xl font-extrabold tracking-tight text-navy sm:text-2xl">
                  Daftar Akun Pengurus
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                  Cukup gunakan <strong>NIM</strong> dan <strong>password</strong> (tanpa
                  email). Setelah mendaftar, akun wajib disetujui admin terlebih dahulu.
                </p>
              </div>

              {!configured && (
                <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <span>
                    Koneksi Supabase belum diatur pada file <code>.env</code>. Daftar
                    bidang sementara menampilkan referensi 5 bidang tetap.
                  </span>
                </div>
              )}

              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-tealbrand/25 bg-tealbrand-soft/60 p-3 text-xs leading-relaxed text-navy">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-tealbrand" aria-hidden="true" />
                <span>
                  Bidang dan jabatan yang Anda pilih hanya berupa{' '}
                  <strong>pengajuan</strong>. Penetapan resmi bidang, jabatan, dan hak
                  akses ditentukan oleh admin saat verifikasi.
                </span>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="reg-name"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Nama Lengkap
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-name"
                        type="text"
                        {...register('fullName')}
                        placeholder="Sesuai data kemahasiswaan"
                        className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
                      />
                    </div>
                    {errors.fullName && (
                      <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-nim"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      NIM (Nomor Induk Mahasiswa)
                    </label>
                    <div className="relative">
                      <IdCard
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-nim"
                        type="text"
                        inputMode="numeric"
                        {...register('nim')}
                        placeholder="Contoh: 230611001"
                        className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
                      />
                    </div>
                    {errors.nim && (
                      <p className="mt-1 text-xs text-red-600">{errors.nim.message}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-period"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Periode Kepengurusan
                    </label>
                    <select
                      id="reg-period"
                      {...register('requestedPeriodId')}
                      disabled={loadingOptions}
                      className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
                    >
                      <option value="">Pilih periode...</option>
                      {periods.length > 0 ? (
                        periods.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} {p.is_active ? '(Aktif)' : ''}
                          </option>
                        ))
                      ) : (
                        <option value="default">{APP_IDENTITY.defaultPeriod}</option>
                      )}
                    </select>
                    {errors.requestedPeriodId && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.requestedPeriodId.message}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="reg-dept"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Bidang yang Diajukan
                    </label>
                    <select
                      id="reg-dept"
                      {...register('requestedDepartmentId')}
                      disabled={loadingOptions}
                      className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
                    >
                      <option value="">Pilih salah satu bidang...</option>
                      {departments.length > 0
                        ? departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))
                        : FIXED_DEPARTMENTS.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                    </select>
                    {errors.requestedDepartmentId && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.requestedDepartmentId.message}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="reg-position"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Jabatan yang Diajukan
                    </label>
                    <input
                      id="reg-position"
                      type="text"
                      {...register('requestedPosition')}
                      placeholder="Contoh: Anggota, Koordinator, Sekretaris, Bendahara"
                      className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
                    />
                    {errors.requestedPosition && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.requestedPosition.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-password"
                        type="password"
                        autoComplete="new-password"
                        {...register('password')}
                        placeholder="Minimal 8 karakter"
                        className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
                      />
                    </div>
                    {errors.password && (
                      <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-confirm"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Konfirmasi Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-confirm"
                        type="password"
                        autoComplete="new-password"
                        {...register('confirmPassword')}
                        placeholder="Ulangi password"
                        className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
                      />
                    </div>
                    {errors.confirmPassword && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.confirmPassword.message}
                      </p>
                    )}
                  </div>
                </div>

                {serverError && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{serverError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || !configured}
                  className="btn-primary w-full py-2.5"
                >
                  {isSubmitting ? 'Mengirim pendaftaran...' : 'Kirim Pendaftaran Akun'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
