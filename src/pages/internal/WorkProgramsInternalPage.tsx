import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ClipboardList,
  Plus,
  Search,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateID, translateAuthError } from '../../lib/formatters';
import {
  WORK_PROGRAM_STATUS_BADGE,
  WORK_PROGRAM_STATUS_LABELS,
} from '../../lib/labels';
import { supabase } from '../../lib/supabase';
import type {
  DbDepartment,
  DbProfile,
  DbWorkProgram,
  PublishStatus,
  WorkProgramProgress,
} from '../../types/database';

export function WorkProgramsInternalPage() {
  const { user, memberships, roles, isAdmin } = useAuth();
  const { selectedPeriodId, selectedPeriod } = usePeriod();

  const [departments, setDepartments] = useState<DbDepartment[]>([]);
  const [profiles, setProfiles] = useState<DbProfile[]>([]);
  const [items, setItems] = useState<DbWorkProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('semua');
  const [statusFilter, setStatusFilter] = useState('semua');

  // Form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [description, setDescription] = useState('');
  const [objective, setObjective] = useState('');
  const [picId, setPicId] = useState('');
  const [plannedDate, setPlannedDate] = useState('');
  const [executedDate, setExecutedDate] = useState('');
  const [location, setLocation] = useState('');
  const [progressStatus, setProgressStatus] = useState<WorkProgramProgress>('direncanakan');
  const [publishStatus, setPublishStatus] = useState<PublishStatus>('draft');
  const [resultReport, setResultReport] = useState('');

  const loadData = useCallback(async () => {
    if (!supabase || !selectedPeriodId) return;
    setLoading(true);
    const [dRes, pRes, wRes] = await Promise.all([
      supabase.from('departments').select('*').order('sort_order'),
      supabase.from('profiles').select('id, full_name, nim').eq('account_status', 'approved').order('full_name'),
      supabase
        .from('work_programs')
        .select('*, department:departments(id, name, short_name, slug), pic:profiles!work_programs_person_in_charge_fkey(id, full_name)')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('created_at', { ascending: false }),
    ]);

    setDepartments((dRes.data as DbDepartment[] | null) ?? []);
    setProfiles((pRes.data as DbProfile[] | null) ?? []);
    setItems((wRes.data as DbWorkProgram[] | null) ?? []);
    setLoading(false);
  }, [selectedPeriodId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function canEditDept(deptId: string): boolean {
    if (isAdmin) return true;
    return (
      memberships.some((m) => m.department_id === deptId && m.is_active) ||
      roles.some((r) => r.department_id === deptId)
    );
  }

  function canPublishDept(deptId: string): boolean {
    if (isAdmin) return true;
    return roles.some(
      (r) => r.department_id === deptId && r.role?.code === 'dept_coordinator'
    );
  }

  function resetForm() {
    setEditingId(null);
    setName('');
    setDepartmentId('');
    setDescription('');
    setObjective('');
    setPicId('');
    setPlannedDate('');
    setExecutedDate('');
    setLocation('');
    setProgressStatus('direncanakan');
    setPublishStatus('draft');
    setResultReport('');
  }

  function openEdit(w: DbWorkProgram) {
    setEditingId(w.id);
    setName(w.name);
    setDepartmentId(w.department_id);
    setDescription(w.description);
    setObjective(w.objective);
    setPicId(w.person_in_charge ?? '');
    setPlannedDate(w.planned_date ?? '');
    setExecutedDate(w.executed_date ?? '');
    setLocation(w.location);
    setProgressStatus(w.progress_status);
    setPublishStatus(w.publish_status);
    setResultReport(w.result_report);
    setShowForm(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !selectedPeriodId) return;
    setFeedback(null);

    const payload = {
      department_id: departmentId,
      period_id: selectedPeriodId,
      name: name.trim(),
      description: description.trim(),
      objective: objective.trim(),
      person_in_charge: picId || null,
      planned_date: plannedDate || null,
      executed_date: executedDate || null,
      location: location.trim(),
      progress_status: progressStatus,
      publish_status: canPublishDept(departmentId) ? publishStatus : 'draft',
      result_report: resultReport.trim(),
      updated_by: user?.id ?? null,
    };

    const { error } = editingId
      ? await supabase.from('work_programs').update(payload).eq('id', editingId)
      : await supabase.from('work_programs').insert({ ...payload, created_by: user?.id ?? null });

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }

    setFeedback({
      type: 'ok',
      text: editingId ? 'Program kerja diperbarui.' : 'Program kerja berhasil ditambahkan.',
    });
    resetForm();
    setShowForm(false);
    await loadData();
  }

  async function handleArchive(w: DbWorkProgram) {
    if (!supabase || !window.confirm(`Arsipkan program kerja "${w.name}"?`)) return;
    const { error } = await supabase
      .from('work_programs')
      .update({ archived_at: new Date().toISOString(), publish_status: 'archived' })
      .eq('id', w.id);
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    await loadData();
  }

  const filtered = items.filter((w) => {
    const matchDept = deptFilter === 'semua' || w.department_id === deptFilter;
    const matchStatus = statusFilter === 'semua' || w.progress_status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      q === '' ||
      w.name.toLowerCase().includes(q) ||
      w.description.toLowerCase().includes(q);
    return matchDept && matchStatus && matchQ;
  });

  const editableDepartments = departments.filter((d) => canEditDept(d.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Program Kerja Internal</h1>
          <p className="mt-1 text-sm text-slate-600">
            Periode {selectedPeriod?.name ?? '—'}. Kelola draf, perkembangan, dan publikasi
            program kerja sesuai bidang Anda.
          </p>
        </div>
        {editableDepartments.length > 0 && (
          <button
            type="button"
            onClick={() => {
              resetForm();
              setDepartmentId(editableDepartments[0]?.id ?? '');
              setShowForm((s) => !s);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showForm ? 'Tutup Form' : 'Tambah Program Kerja'}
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
        <form onSubmit={handleSave} className="card-surface space-y-4 p-6">
          <h2 className="text-base font-bold text-navy">
            {editingId ? 'Edit Program Kerja' : 'Tambah Program Kerja Baru'}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Nama Program Kerja
              </label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Bidang Penanggung Jawab
              </label>
              <select
                required
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                <option value="">Pilih bidang...</option>
                {editableDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Penanggung Jawab (PIC)
              </label>
              <select
                value={picId}
                onChange={(e) => setPicId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                <option value="">Pilih pengurus...</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.nim})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Lokasi
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Aula UMC / Desa Binaan"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Tanggal Rencana
              </label>
              <input
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Tanggal Pelaksanaan
              </label>
              <input
                type="date"
                value={executedDate}
                onChange={(e) => setExecutedDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Status Pelaksanaan
              </label>
              <select
                value={progressStatus}
                onChange={(e) => setProgressStatus(e.target.value as WorkProgramProgress)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                {Object.entries(WORK_PROGRAM_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Status Publikasi
              </label>
              <select
                value={canPublishDept(departmentId) ? publishStatus : 'draft'}
                disabled={!canPublishDept(departmentId)}
                onChange={(e) => setPublishStatus(e.target.value as PublishStatus)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy disabled:opacity-60"
              >
                <option value="draft">Draf Internal</option>
                {canPublishDept(departmentId) && (
                  <option value="published">Dipublikasikan ke Website Publik</option>
                )}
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
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Tujuan
              </label>
              <textarea
                rows={2}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface p-3 text-sm text-navy"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Laporan Hasil Kegiatan (opsional)
              </label>
              <textarea
                rows={2}
                value={resultReport}
                onChange={(e) => setResultReport(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface p-3 text-sm text-navy"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="btn-secondary"
            >
              Batal
            </button>
            <button type="submit" className="btn-primary">
              Simpan Program Kerja
            </button>
          </div>
        </form>
      )}

      {/* Filter */}
      <div className="card-surface grid gap-3 p-4 md:grid-cols-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari program kerja..."
            className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm text-navy"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
        >
          <option value="semua">Semua Bidang</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
        >
          <option value="semua">Semua Status</option>
          {Object.entries(WORK_PROGRAM_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat program kerja...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Belum ada program kerja"
          description="Program kerja periode ini akan muncul di sini setelah ditambahkan oleh bidang atau admin."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((w) => (
            <div key={w.id} className="card-surface flex flex-col p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${WORK_PROGRAM_STATUS_BADGE[w.progress_status]}`}
                  >
                    {WORK_PROGRAM_STATUS_LABELS[w.progress_status]}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      w.publish_status === 'published'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {w.publish_status === 'published' ? 'Publik' : 'Draf'}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-tealbrand">
                  {w.department?.short_name}
                </span>
              </div>
              <h3 className="mt-2.5 text-base font-bold text-navy">{w.name}</h3>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-600">
                {w.description || 'Belum ada deskripsi.'}
              </p>
              <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <p>PIC: {w.pic?.full_name ?? 'Belum ditentukan'}</p>
                <p>
                  Rencana: {formatDateID(w.planned_date)} · Lokasi: {w.location || '—'}
                </p>
              </div>
              {canEditDept(w.department_id) && (
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(w)}
                    className="btn-secondary px-3 py-1 text-xs"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleArchive(w)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    Arsipkan
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
