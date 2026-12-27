import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Globe,
  Lock,
  Plus,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateTimeWIB, translateAuthError } from '../../lib/formatters';
import {
  INTERNAL_NOTE_TYPE_LABELS,
  WORK_PROGRAM_STATUS_BADGE,
  WORK_PROGRAM_STATUS_LABELS,
  slugify,
} from '../../lib/labels';
import { supabase } from '../../lib/supabase';
import type {
  DbDepartment,
  DbDepartmentPost,
  DbInternalNote,
  DbWorkProgram,
  InternalNoteType,
  PublishStatus,
} from '../../types/database';

export function DepartmentWorkspacePage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, memberships, roles, isAdmin } = useAuth();
  const { selectedPeriodId, selectedPeriod } = usePeriod();

  const [tab, setTab] = useState<'internal' | 'publik' | 'proker'>('internal');
  const [dept, setDept] = useState<DbDepartment | null>(null);
  const [notes, setNotes] = useState<DbInternalNote[]>([]);
  const [posts, setPosts] = useState<DbDepartmentPost[]>([]);
  const [prokers, setProkers] = useState<DbWorkProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form catatan internal
  const [noteTitle, setNoteTitle] = useState('');
  const [noteType, setNoteType] = useState<InternalNoteType>('catatan_rapat');
  const [noteContent, setNoteContent] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  // Form konten publik
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postStatus, setPostStatus] = useState<PublishStatus>('draft');

  const isMember =
    dept !== null &&
    (isAdmin ||
      memberships.some((m) => m.department_id === dept.id && m.is_active) ||
      roles.some(
        (r) =>
          r.department_id === dept.id &&
          (r.role?.code === 'dept_member' || r.role?.code === 'dept_coordinator')
      ));

  const canPublish =
    dept !== null &&
    (isAdmin ||
      roles.some((r) => r.department_id === dept.id && r.role?.code === 'dept_coordinator'));

  const loadWorkspace = useCallback(async () => {
    if (!supabase || !slug) return;
    setLoading(true);
    const { data: d } = await supabase
      .from('departments')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();
    const typedDept = (d as DbDepartment | null) ?? null;
    setDept(typedDept);

    if (typedDept && selectedPeriodId) {
      const [nRes, pRes, wRes] = await Promise.all([
        supabase
          .from('internal_notes')
          .select('*')
          .eq('department_id', typedDept.id)
          .eq('period_id', selectedPeriodId)
          .is('archived_at', null)
          .order('updated_at', { ascending: false }),
        supabase
          .from('department_posts')
          .select('*')
          .eq('department_id', typedDept.id)
          .eq('period_id', selectedPeriodId)
          .is('archived_at', null)
          .order('updated_at', { ascending: false }),
        supabase
          .from('work_programs')
          .select('*')
          .eq('department_id', typedDept.id)
          .eq('period_id', selectedPeriodId)
          .is('archived_at', null)
          .order('created_at', { ascending: false }),
      ]);
      setNotes((nRes.data as DbInternalNote[] | null) ?? []);
      setPosts((pRes.data as DbDepartmentPost[] | null) ?? []);
      setProkers((wRes.data as DbWorkProgram[] | null) ?? []);
    }
    setLoading(false);
  }, [slug, selectedPeriodId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  async function handleSaveNote(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !dept || !selectedPeriodId) return;
    setFeedback(null);

    if (editingNoteId) {
      const { error } = await supabase
        .from('internal_notes')
        .update({
          title: noteTitle.trim(),
          note_type: noteType,
          content: noteContent.trim(),
        })
        .eq('id', editingNoteId);
      if (error) {
        setFeedback({ type: 'err', text: translateAuthError(error.message) });
        return;
      }
      setFeedback({ type: 'ok', text: 'Catatan internal diperbarui (revisi naik otomatis).' });
    } else {
      const { error } = await supabase.from('internal_notes').insert({
        department_id: dept.id,
        period_id: selectedPeriodId,
        note_type: noteType,
        title: noteTitle.trim(),
        content: noteContent.trim(),
        created_by: user?.id ?? null,
        updated_by: user?.id ?? null,
      });
      if (error) {
        setFeedback({ type: 'err', text: translateAuthError(error.message) });
        return;
      }
      setFeedback({ type: 'ok', text: 'Catatan internal berhasil disimpan.' });
    }

    setEditingNoteId(null);
    setNoteTitle('');
    setNoteContent('');
    await loadWorkspace();
  }

  async function handleArchiveNote(id: string) {
    if (!supabase || !window.confirm('Arsipkan catatan internal ini?')) return;
    const { error } = await supabase
      .from('internal_notes')
      .update({ archived_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    await loadWorkspace();
  }

  async function handleCreatePost(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !dept || !selectedPeriodId) return;
    setFeedback(null);
    const { error } = await supabase.from('department_posts').insert({
      department_id: dept.id,
      period_id: selectedPeriodId,
      title: postTitle.trim(),
      slug: `${slugify(postTitle)}-${Date.now().toString().slice(-4)}`,
      content: postContent.trim(),
      status: canPublish ? postStatus : 'draft',
      created_by: user?.id ?? null,
      updated_by: user?.id ?? null,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setPostTitle('');
    setPostContent('');
    setPostStatus('draft');
    setFeedback({
      type: 'ok',
      text: canPublish && postStatus === 'published'
        ? 'Konten bidang berhasil dipublikasikan ke halaman publik.'
        : 'Draf konten bidang berhasil disimpan.',
    });
    await loadWorkspace();
  }

  async function handlePostStatus(id: string, nextStatus: PublishStatus) {
    if (!supabase) return;
    setFeedback(null);
    const { error } = await supabase
      .from('department_posts')
      .update({
        status: nextStatus,
        archived_at: nextStatus === 'archived' ? new Date().toISOString() : null,
      })
      .eq('id', id);
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    await loadWorkspace();
  }

  if (loading) {
    return (
      <div className="card-surface p-8 text-center text-sm text-slate-500">
        Memuat ruang bidang...
      </div>
    );
  }

  if (!dept) {
    return (
      <div className="card-surface p-8 text-center">
        <p className="text-sm text-slate-600">Bidang tidak ditemukan.</p>
        <Link to="/bidang-internal" className="btn-primary mt-4">
          Kembali
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/bidang-internal"
          className="inline-flex items-center gap-1 text-xs font-semibold text-tealbrand hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Daftar Bidang
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold text-navy">{dept.name}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Periode {selectedPeriod?.name ?? '—'} ·{' '}
          {isMember
            ? 'Anda memiliki akses kelola ruang bidang ini.'
            : 'Anda hanya dapat melihat informasi umum; ruang internal terkunci khusus anggota bidang ini dan admin.'}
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
          onClick={() => setTab('internal')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'internal'
              ? 'bg-tealbrand text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Ruang Internal ({notes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('publik')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'publik'
              ? 'bg-tealbrand text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          Konten Publik ({posts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('proker')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
            tab === 'proker'
              ? 'bg-tealbrand text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Program Kerja Bidang ({prokers.length})
        </button>
      </div>

      {tab === 'internal' && (
        <div className="space-y-5">
          {!isMember ? (
            <EmptyState
              icon={Lock}
              title="Ruang internal terkunci"
              description="Hanya anggota bidang ini dan admin berwenang yang dapat membaca atau menambah catatan internal, draf proker, dan draf laporan."
            />
          ) : (
            <>
              <form onSubmit={handleSaveNote} className="card-surface p-6 space-y-4">
                <h2 className="text-base font-bold text-navy">
                  {editingNoteId ? 'Edit Catatan Internal' : 'Tambah Catatan Internal'}
                </h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Judul
                    </label>
                    <input
                      required
                      type="text"
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      placeholder="Contoh: Notulensi Rapat Koordinasi Minggu 1"
                      className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Jenis
                    </label>
                    <select
                      value={noteType}
                      onChange={(e) => setNoteType(e.target.value as InternalNoteType)}
                      className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                    >
                      {Object.entries(INTERNAL_NOTE_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Isi Catatan / Draf / Pembagian Tugas
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    placeholder="Tulis rincian catatan internal bidang di sini..."
                    className="w-full rounded-xl border border-slate-200 bg-surface p-3 text-sm text-navy"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  {editingNoteId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(null);
                        setNoteTitle('');
                        setNoteContent('');
                      }}
                      className="btn-secondary"
                    >
                      Batal Edit
                    </button>
                  )}
                  <button type="submit" className="btn-primary">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {editingNoteId ? 'Simpan Revisi' : 'Simpan Catatan'}
                  </button>
                </div>
              </form>

              {notes.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="Belum ada catatan internal"
                  description="Gunakan ruang ini untuk draf proker, catatan rapat, pembagian tugas, dan draf laporan bidang."
                />
              ) : (
                <div className="space-y-3">
                  {notes.map((n) => (
                    <div key={n.id} className="card-surface p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="rounded-full bg-indigoaccent-soft px-2.5 py-0.5 text-[11px] font-bold text-indigoaccent-dark">
                            {INTERNAL_NOTE_TYPE_LABELS[n.note_type]}
                          </span>
                          <span className="ml-2 text-[11px] font-semibold text-slate-400">
                            Revisi #{n.revision_number}
                          </span>
                          <h3 className="mt-2 text-base font-bold text-navy">{n.title}</h3>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(n.id);
                              setNoteTitle(n.title);
                              setNoteType(n.note_type);
                              setNoteContent(n.content);
                            }}
                            className="btn-secondary px-3 py-1 text-xs"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleArchiveNote(n.id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            Arsipkan
                          </button>
                        </div>
                      </div>
                      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                        {n.content}
                      </p>
                      <p className="mt-3 text-[11px] text-slate-400">
                        Diperbarui: {formatDateTimeWIB(n.updated_at)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'publik' && (
        <div className="space-y-5">
          {isMember && (
            <form onSubmit={handleCreatePost} className="card-surface p-6 space-y-4">
              <h2 className="text-base font-bold text-navy">Buat Konten Bidang</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Judul
                  </label>
                  <input
                    required
                    type="text"
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="Contoh: Laporan Kegiatan Seminar Kimia Nasional"
                    className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Status
                  </label>
                  <select
                    value={canPublish ? postStatus : 'draft'}
                    disabled={!canPublish}
                    onChange={(e) => setPostStatus(e.target.value as PublishStatus)}
                    className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy disabled:opacity-60"
                  >
                    <option value="draft">Draf (internal)</option>
                    {canPublish && <option value="published">Publikasikan</option>}
                  </select>
                </div>
              </div>
              <textarea
                required
                rows={4}
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                placeholder="Tulis informasi atau ringkasan dokumentasi publik..."
                className="w-full rounded-xl border border-slate-200 bg-surface p-3 text-sm text-navy"
              />
              <div className="flex items-center justify-between gap-2">
                {!canPublish ? (
                  <p className="text-xs text-slate-500">
                    Konten tersimpan sebagai draf hingga dipublikasikan Koordinator Bidang
                    atau Admin.
                  </p>
                ) : (
                  <span />
                )}
                <button type="submit" className="btn-primary">
                  Simpan Konten
                </button>
              </div>
            </form>
          )}

          {posts.length === 0 ? (
            <EmptyState
              icon={Globe}
              title="Belum ada konten bidang"
              description="Konten yang dipublikasikan akan otomatis tampil di halaman publik bidang ini."
            />
          ) : (
            <div className="space-y-3">
              {posts.map((p) => (
                <div key={p.id} className="card-surface p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          p.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {p.status === 'published' ? 'Dipublikasikan' : 'Draf'}
                      </span>
                      <h3 className="mt-2 text-base font-bold text-navy">{p.title}</h3>
                    </div>
                    {isMember && (
                      <div className="flex gap-2">
                        {canPublish && p.status !== 'published' && (
                          <button
                            type="button"
                            onClick={() => void handlePostStatus(p.id, 'published')}
                            className="btn-primary px-3 py-1 text-xs"
                          >
                            Publikasikan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handlePostStatus(p.id, 'archived')}
                          className="btn-secondary px-3 py-1 text-xs"
                        >
                          Arsipkan
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
                    {p.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'proker' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Link to="/program-kerja-internal" className="btn-primary text-xs sm:text-sm">
              Kelola Semua Program Kerja
            </Link>
          </div>
          {prokers.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada program kerja bidang ini"
              description="Tambahkan program kerja dari menu Program Kerja."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {prokers.map((w) => (
                <div key={w.id} className="card-surface p-5">
                  <div className="flex flex-wrap gap-2">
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
                      {w.publish_status === 'published' ? 'Publik' : 'Draf Internal'}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-navy">{w.name}</h3>
                  <p className="mt-1 text-xs text-slate-600">{w.description || '—'}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
