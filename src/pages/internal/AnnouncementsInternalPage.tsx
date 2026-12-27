import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Globe,
  Lock,
  Megaphone,
  Plus,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateTimeWIB, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type {
  AnnouncementScope,
  DbAnnouncement,
  DbDepartment,
  DbEvent,
  DbProfile,
} from '../../types/database';

const SCOPE_LABELS: Record<AnnouncementScope, string> = {
  all: 'Seluruh Pengurus',
  department: 'Bidang Tertentu',
  event_committee: 'Panitia Kegiatan Tertentu',
  user: 'Pengguna Tertentu',
};

export function AnnouncementsInternalPage() {
  const { user, isAdmin, roleCodes } = useAuth();
  const { selectedPeriodId, selectedPeriod } = usePeriod();
  const canCreate = isAdmin || roleCodes.includes('secretary');

  const [items, setItems] = useState<DbAnnouncement[]>([]);
  const [departments, setDepartments] = useState<DbDepartment[]>([]);
  const [events, setEvents] = useState<DbEvent[]>([]);
  const [profiles, setProfiles] = useState<DbProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<'internal' | 'public'>('internal');
  const [scope, setScope] = useState<AnnouncementScope>('all');
  const [deptId, setDeptId] = useState('');
  const [eventId, setEventId] = useState('');
  const [targetUserId, setTargetUserId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!supabase || !selectedPeriodId) return;
    setLoading(true);
    const [aRes, dRes, eRes, pRes] = await Promise.all([
      supabase
        .from('announcements')
        .select('*')
        .eq('period_id', selectedPeriodId)
        .neq('status', 'archived')
        .order('published_at', { ascending: false }),
      supabase.from('departments').select('*').order('sort_order'),
      supabase
        .from('events')
        .select('id, name')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('name'),
      canCreate
        ? supabase
            .from('profiles')
            .select('id, full_name, nim')
            .eq('account_status', 'approved')
            .eq('is_active', true)
            .order('full_name')
        : Promise.resolve({ data: [] }),
    ]);
    setItems((aRes.data as DbAnnouncement[] | null) ?? []);
    setDepartments((dRes.data as DbDepartment[] | null) ?? []);
    setEvents((eRes.data as DbEvent[] | null) ?? []);
    setProfiles((pRes.data as DbProfile[] | null) ?? []);
    setLoading(false);
  }, [selectedPeriodId, canCreate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !selectedPeriodId || !user) return;
    setFeedback(null);
    setSubmitting(true);

    const { error } = await supabase.from('announcements').insert({
      period_id: selectedPeriodId,
      target_scope: visibility === 'public' ? 'all' : scope,
      department_id: scope === 'department' ? deptId || null : null,
      event_id: scope === 'event_committee' ? eventId || null : null,
      target_user_id: scope === 'user' ? targetUserId || null : null,
      visibility,
      title: title.trim(),
      content: content.trim(),
      status: 'published',
      published_at: new Date().toISOString(),
      created_by: user.id,
    });
    setSubmitting(false);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }

    setTitle('');
    setContent('');
    setShowForm(false);
    setFeedback({
      type: 'ok',
      text: 'Pengumuman berhasil diterbitkan dan notifikasi otomatis dikirim ke penerima.',
    });
    await loadData();
  }

  async function handleArchive(id: string) {
    if (!supabase || !window.confirm('Arsipkan pengumuman ini?')) return;
    await supabase.from('announcements').update({ status: 'archived' }).eq('id', id);
    await loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Pengumuman</h1>
          <p className="mt-1 text-sm text-slate-600">
            Periode {selectedPeriod?.name ?? '—'}. Pengumuman dapat ditujukan untuk
            seluruh pengurus, bidang tertentu, panitia kegiatan, atau individu.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showForm ? 'Tutup Form' : 'Buat Pengumuman'}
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

      {showForm && canCreate && (
        <form onSubmit={handleCreate} className="card-surface space-y-4 p-6">
          <h2 className="text-base font-bold text-navy">Terbitkan Pengumuman Baru</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Judul Pengumuman
              </label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Sifat Pengumuman
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'internal' | 'public')}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                <option value="internal">Internal Pengurus</option>
                <option value="public">Publik (tampil juga di Website Publik)</option>
              </select>
            </div>

            {visibility === 'internal' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Target Penerima
                </label>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as AnnouncementScope)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                >
                  {Object.entries(SCOPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {visibility === 'internal' && scope === 'department' && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Pilih Bidang
                </label>
                <select
                  required
                  value={deptId}
                  onChange={(e) => setDeptId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                >
                  <option value="">Pilih bidang...</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {visibility === 'internal' && scope === 'event_committee' && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Pilih Panitia Kegiatan
                </label>
                <select
                  required
                  value={eventId}
                  onChange={(e) => setEventId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
                >
                  <option value="">Pilih kegiatan...</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {visibility === 'internal' && scope === 'user' && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Pilih Pengurus Tujuan
                </label>
                <select
                  required
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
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
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Isi Pengumuman
              </label>
              <textarea
                required
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface p-3 text-sm text-navy"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Menerbitkan...' : 'Terbitkan Pengumuman'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat pengumuman...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          accent="indigo"
          title="Belum ada pengumuman"
          description="Pengumuman resmi untuk Anda atau seluruh pengurus akan tampil di sini."
        />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <article key={a.id} className="card-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      a.visibility === 'public'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-indigoaccent-soft text-indigoaccent-dark'
                    }`}
                  >
                    {a.visibility === 'public' ? (
                      <>
                        <Globe className="h-3 w-3" aria-hidden="true" />
                        Publik
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Internal · {SCOPE_LABELS[a.target_scope]}
                      </>
                    )}
                  </span>
                  <span className="text-xs text-slate-400">
                    {formatDateTimeWIB(a.published_at ?? a.created_at)}
                  </span>
                </div>

                {canCreate && (
                  <button
                    type="button"
                    onClick={() => void handleArchive(a.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                    title="Arsipkan"
                  >
                    <Archive className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              <h2 className="mt-2 text-lg font-bold text-navy">{a.title}</h2>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {a.content}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
