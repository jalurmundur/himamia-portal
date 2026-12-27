import { ArrowRight, Building2, Lock, Unlock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { supabase } from '../../lib/supabase';
import type { DbDepartment } from '../../types/database';

export function DepartmentsInternalPage() {
  const { memberships, roles, isAdmin } = useAuth();
  const { selectedPeriod } = usePeriod();
  const [departments, setDepartments] = useState<DbDepartment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('departments')
      .select('*')
      .order('sort_order')
      .then(({ data }) => {
        setDepartments((data as DbDepartment[] | null) ?? []);
        setLoading(false);
      });
  }, []);

  function canManage(deptId: string): boolean {
    if (isAdmin) return true;
    if (memberships.some((m) => m.department_id === deptId && m.is_active)) return true;
    return roles.some(
      (r) =>
        r.department_id === deptId &&
        (r.role?.code === 'dept_member' || r.role?.code === 'dept_coordinator')
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">
          Bidang Tetap &amp; Ruang Internal
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Periode {selectedPeriod?.name ?? '—'}. Anggota bidang hanya dapat mengelola
          ruang internal dan konten milik bidangnya sendiri.
        </p>
      </div>

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat daftar bidang...
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => {
            const access = canManage(dept.id);
            return (
              <Link
                key={dept.id}
                to={`/bidang-internal/${dept.slug}`}
                className="card-surface group flex flex-col p-6 transition hover:-translate-y-0.5 hover:border-tealbrand/40 hover:shadow-soft"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-tealbrand-soft text-tealbrand">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      access
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {access ? (
                      <>
                        <Unlock className="h-3 w-3" aria-hidden="true" />
                        Akses Kelola
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Terbatas
                      </>
                    )}
                  </span>
                </div>

                <h2 className="mt-4 text-base font-bold leading-snug text-navy group-hover:text-tealbrand-dark">
                  {dept.name}
                </h2>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600">
                  {dept.description}
                </p>

                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-tealbrand">
                  Buka Ruang Bidang
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
