import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ExternalLink,
  FileText,
  Plus,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateID, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type { DbDocument, DbEvent, DocumentType } from '../../types/database';

const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  surat_masuk: 'Surat Masuk',
  surat_keluar: 'Surat Keluar',
  notulensi: 'Notulensi Rapat',
  berita_acara: 'Berita Acara',
  arsip_kegiatan: 'Arsip Kegiatan',
};

export function SecretaryPage() {
  const { user, isAdmin, roleCodes } = useAuth();
  const { selectedPeriodId, selectedPeriod } = usePeriod();
  const canManage = isAdmin || roleCodes.includes('secretary');
  const canView = canManage || roleCodes.includes('core_board');

  const [docs, setDocs] = useState<DbDocument[]>([]);
  const [events, setEvents] = useState<DbEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('semua');
  const [eventFilter, setEventFilter] = useState('semua');

  // Form
  const [docType, setDocType] = useState<DocumentType>('surat_masuk');
  const [docNumber, setDocNumber] = useState('');
  const [docDate, setDocDate] = useState(new Date().toISOString().slice(0, 10));
  const [sender, setSender] = useState('');
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Umum');
  const [eventId, setEventId] = useState('');
  const [visibility, setVisibility] = useState<'internal' | 'public'>('internal');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!supabase || !selectedPeriodId) return;
    setLoading(true);
    const [dRes, eRes] = await Promise.all([
      supabase
        .from('documents')
        .select('*, event:events(id, name)')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('document_date', { ascending: false }),
      supabase
        .from('events')
        .select('id, name')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('name'),
    ]);
    setDocs((dRes.data as DbDocument[] | null) ?? []);
    setEvents((eRes.data as DbEvent[] | null) ?? []);
    setLoading(false);
  }, [selectedPeriodId]);

  useEffect(() => {
    if (canView) void loadData();
  }, [canView, loadData]);

  if (!canView) {
    return (
      <div className="card-surface mx-auto max-w-lg p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-red-600" aria-hidden="true" />
        <h1 className="text-lg font-extrabold text-navy">Akses Terbatas</h1>
        <p className="mt-1 text-sm text-slate-600">
          Menu Administrasi Sekretaris hanya dapat diakses oleh Sekretaris, Pengurus Inti,
          dan Admin berwenang.
        </p>
      </div>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !selectedPeriodId || !user) return;
    setFeedback(null);
    setSubmitting(true);

    let filePath: string | null = null;
    let fileName: string | null = null;
    if (file) {
      const ext = file.name.split('.').pop() ?? 'pdf';
      const path = `${selectedPeriodId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: upErr } = await supabase.storage
        .from('secretariat-docs')
        .upload(path, file);
      if (upErr) {
        setSubmitting(false);
        setFeedback({ type: 'err', text: `Gagal mengunggah berkas (${ext}): ${upErr.message}` });
        return;
      }
      filePath = path;
      fileName = file.name;
    }

    const { error } = await supabase.from('documents').insert({
      period_id: selectedPeriodId,
      event_id: eventId || null,
      doc_type: docType,
      document_number: docNumber.trim(),
      document_date: docDate,
      sender: sender.trim(),
      recipient: recipient.trim(),
      subject: subject.trim(),
      category: category.trim() || 'Umum',
      file_path: filePath,
      file_name: fileName,
      visibility,
      uploaded_by: user.id,
    });
    setSubmitting(false);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }

    setDocNumber('');
    setSender('');
    setRecipient('');
    setSubject('');
    setEventId('');
    setVisibility('internal');
    setFile(null);
    setShowForm(false);
    setFeedback({ type: 'ok', text: 'Dokumen administrasi berhasil disimpan.' });
    await loadData();
  }

  async function handleOpenFile(path: string) {
    if (!supabase) return;
    const { data, error } = await supabase.storage
      .from('secretariat-docs')
      .createSignedUrl(path, 120);
    if (error || !data?.signedUrl) {
      setFeedback({ type: 'err', text: 'Tidak dapat membuka berkas.' });
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function handleArchive(doc: DbDocument) {
    if (!supabase || !window.confirm(`Arsipkan dokumen "${doc.subject}"?`)) return;
    await supabase
      .from('documents')
      .update({ archived_at: new Date().toISOString() })
      .eq('id', doc.id);
    await loadData();
  }

  const filtered = docs.filter((d) => {
    const matchType = typeFilter === 'semua' || d.doc_type === typeFilter;
    const matchEv = eventFilter === 'semua' || d.event_id === eventFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      q === '' ||
      d.subject.toLowerCase().includes(q) ||
      d.document_number.toLowerCase().includes(q) ||
      d.sender.toLowerCase().includes(q) ||
      d.recipient.toLowerCase().includes(q);
    return matchType && matchEv && matchQ;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Administrasi Sekretaris</h1>
          <p className="mt-1 text-sm text-slate-600">
            Periode {selectedPeriod?.name ?? '—'}. Arsip surat masuk/keluar, notulensi
            rapat, berita acara, dan dokumen kegiatan (bawaan bersifat internal).
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showForm ? 'Tutup Form' : 'Tambah Dokumen'}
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

      {showForm && canManage && (
        <form onSubmit={handleSubmit} className="card-surface space-y-4 p-6">
          <h2 className="text-base font-bold text-navy">Unggah Dokumen / Arsip Surat</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Jenis Dokumen
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Nomor Surat / Dokumen
              </label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder="Contoh: 012/SEK/HIMAMIA/X/2026"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Tanggal Dokumen
              </label>
              <input
                required
                type="date"
                value={docDate}
                onChange={(e) => setDocDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Perihal / Judul
              </label>
              <input
                required
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Pengirim
              </label>
              <input
                type="text"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Penerima / Tujuan
              </label>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Kategori
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Contoh: Undangan / SK / Notulensi"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Kegiatan Terkait (opsional)
              </label>
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                <option value="">Umum (tidak terikat kegiatan)</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Sifat Dokumen
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'internal' | 'public')}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
              >
                <option value="internal">Internal (bawaan)</option>
                <option value="public">Publik (disengaja)</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Berkas PDF / Word (.pdf, .doc, .docx)
              </label>
              <input
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-tealbrand-soft file:px-4 file:py-2 file:text-xs file:font-semibold file:text-tealbrand-dark"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Menyimpan...' : 'Simpan Dokumen'}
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
            placeholder="Cari nomor surat, perihal, pengirim..."
            className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm text-navy"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
        >
          <option value="semua">Semua Jenis Dokumen</option>
          {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
        >
          <option value="semua">Semua Kegiatan</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat arsip dokumen...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Belum ada dokumen administrasi"
          description="Surat masuk/keluar, notulensi rapat, dan berita acara yang diunggah sekretaris akan muncul di sini."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((d) => (
            <div key={d.id} className="card-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-indigoaccent-soft px-2.5 py-0.5 text-[11px] font-bold text-indigoaccent-dark">
                      {DOC_TYPE_LABELS[d.doc_type]}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                      {d.visibility === 'public' ? 'Publik' : 'Internal'}
                    </span>
                    {d.document_number && (
                      <span className="text-xs font-semibold text-tealbrand">
                        No: {d.document_number}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-base font-bold text-navy">{d.subject}</h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Tanggal: {formatDateID(d.document_date)}
                    {d.sender && ` · Dari: ${d.sender}`}
                    {d.recipient && ` · Kepada: ${d.recipient}`}
                    {d.event && ` · Kegiatan: ${d.event.name}`}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {d.file_path && (
                    <button
                      type="button"
                      onClick={() => void handleOpenFile(d.file_path!)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      Buka Berkas
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => void handleArchive(d)}
                      className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                      title="Arsipkan dokumen"
                    >
                      <Archive className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
