import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Send,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { formatDateTimeWIB, translateAuthError } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type { DbEvent, DbLeaveRequest, LeaveRequestType } from '../../types/database';

export function LeaveRequestsPage() {
  const { user, isAdmin, roles } = useAuth();
  const { selectedPeriodId } = usePeriod();

  const [events, setEvents] = useState<DbEvent[]>([]);
  const [requests, setRequests] = useState<DbLeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [eventId, setEventId] = useState('');
  const [requestType, setRequestType] = useState<LeaveRequestType>('izin');
  const [reason, setReason] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isCoordinator = roles.some((r) => r.role?.code === 'dept_coordinator');
  const canProcess = isAdmin || isCoordinator;

  const loadData = useCallback(async () => {
    if (!supabase || !selectedPeriodId) return;
    setLoading(true);
    const [evRes, lrRes] = await Promise.all([
      supabase
        .from('events')
        .select('id, name, start_at, period_id')
        .eq('period_id', selectedPeriodId)
        .is('archived_at', null)
        .order('start_at', { ascending: false }),
      supabase
        .from('leave_requests')
        .select(
          '*, event:events(id, name, start_at, period_id), profile:profiles!leave_requests_user_id_fkey(id, full_name, nim), decider:profiles!leave_requests_decided_by_fkey(id, full_name)'
        )
        .order('submitted_at', { ascending: false }),
    ]);
    setEvents((evRes.data as DbEvent[] | null) ?? []);
    setRequests((lrRes.data as DbLeaveRequest[] | null) ?? []);
    setLoading(false);
  }, [selectedPeriodId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user || !eventId) return;
    setFeedback(null);
    setSubmitting(true);

    let evidencePath: string | null = null;
    if (evidenceFile) {
      const ext = evidenceFile.name.split('.').pop() ?? 'bin';
      const path = `${user.id}/${eventId}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('leave-proofs')
        .upload(path, evidenceFile, { upsert: false });
      if (upErr) {
        setSubmitting(false);
        setFeedback({ type: 'err', text: `Gagal mengunggah bukti: ${upErr.message}` });
        return;
      }
      evidencePath = path;
    }

    const { error } = await supabase.from('leave_requests').insert({
      event_id: eventId,
      user_id: user.id,
      request_type: requestType,
      reason: reason.trim(),
      evidence_path: evidencePath,
      status: 'menunggu',
    });
    setSubmitting(false);

    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setEventId('');
    setReason('');
    setEvidenceFile(null);
    setFeedback({
      type: 'ok',
      text: 'Pengajuan izin/sakit berhasil dikirim. Bukti Anda disimpan privat.',
    });
    await loadData();
  }

  async function handleOpenEvidence(path: string) {
    if (!supabase) return;
    const { data, error } = await supabase.storage
      .from('leave-proofs')
      .createSignedUrl(path, 120);
    if (error || !data?.signedUrl) {
      setFeedback({
        type: 'err',
        text: error?.message ?? 'Tidak memiliki akses membuka bukti ini.',
      });
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function handleDecide(req: DbLeaveRequest, decision: 'disetujui' | 'ditolak') {
    if (!supabase) return;
    const note = window.prompt(
      `Catatan keputusan (${decision}) untuk ${req.profile?.full_name ?? 'pengurus'}:`,
      decision === 'disetujui' ? 'Disetujui sesuai keterangan' : ''
    );
    if (note === null) return;

    setFeedback(null);
    const { error } = await supabase.rpc('decide_leave_request', {
      p_request_id: req.id,
      p_decision: decision,
      p_decision_note: note.trim() || null,
    });
    if (error) {
      setFeedback({ type: 'err', text: translateAuthError(error.message) });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Pengajuan ${req.request_type} telah ${decision}.`,
    });
    await loadData();
  }

  const myRequests = requests.filter((r) => r.user_id === user?.id);
  const approvalQueue = requests.filter((r) => r.user_id !== user?.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">Pengajuan Izin &amp; Sakit</h1>
        <p className="mt-1 text-sm text-slate-600">
          Ajukan izin atau sakit dari luar lokasi kegiatan. Bukti pendukung bersifat
          privat dan hanya dapat dilihat oleh Anda, Koordinator Bidang Anda, dan Admin.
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

      <form onSubmit={handleSubmit} className="card-surface space-y-4 p-6">
        <h2 className="text-base font-bold text-navy">Form Pengajuan Izin / Sakit</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Kegiatan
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
                  {ev.name} ({formatDateTimeWIB(ev.start_at)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Jenis Pengajuan
            </label>
            <select
              value={requestType}
              onChange={(e) => setRequestType(e.target.value as LeaveRequestType)}
              className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-navy"
            >
              <option value="izin">Izin</option>
              <option value="sakit">Sakit</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Alasan
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan alasan izin atau sakit..."
              className="w-full rounded-xl border border-slate-200 bg-surface p-3 text-sm text-navy"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Bukti Pendukung Privat (PDF / Foto, opsional)
            </label>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-tealbrand-soft file:px-4 file:py-2 file:text-xs file:font-semibold file:text-tealbrand-dark"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={submitting} className="btn-primary">
            <Send className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Mengirim...' : 'Kirim Pengajuan'}
          </button>
        </div>
      </form>

      {/* Pengajuan Saya */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-navy">Pengajuan Saya</h2>
        {loading ? (
          <div className="card-surface p-6 text-center text-sm text-slate-500">
            Memuat pengajuan...
          </div>
        ) : myRequests.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title="Belum ada pengajuan izin atau sakit"
            description="Riwayat pengajuan izin dan sakit Anda akan tampil di sini beserta status keputusannya."
          />
        ) : (
          <div className="space-y-3">
            {myRequests.map((r) => (
              <div key={r.id} className="card-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-indigoaccent-soft px-2.5 py-0.5 text-[11px] font-bold uppercase text-indigoaccent-dark">
                      {r.request_type}
                    </span>
                    <h3 className="mt-1.5 text-base font-bold text-navy">
                      {r.event?.name ?? 'Kegiatan'}
                    </h3>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                      r.status === 'disetujui'
                        ? 'bg-emerald-50 text-emerald-700'
                        : r.status === 'ditolak'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-700">{r.reason}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>Diajukan: {formatDateTimeWIB(r.submitted_at)}</span>
                  {r.evidence_path && (
                    <button
                      type="button"
                      onClick={() => void handleOpenEvidence(r.evidence_path!)}
                      className="inline-flex items-center gap-1 font-semibold text-tealbrand hover:underline"
                    >
                      Lihat Bukti Privat
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {r.decision_note && (
                  <p className="mt-2 rounded-lg bg-surface px-3 py-2 text-xs text-slate-600">
                    Catatan keputusan ({r.decider?.full_name ?? 'Admin'}):{' '}
                    <strong>{r.decision_note}</strong>
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Antrean Persetujuan Koordinator / Admin */}
      {canProcess && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-navy">
            Antrean Persetujuan Izin &amp; Sakit ({approvalQueue.length})
          </h2>
          {approvalQueue.length === 0 ? (
            <EmptyState
              icon={FileCheck2}
              title="Tidak ada pengajuan untuk diproses"
              description="Pengajuan izin/sakit anggota bidang Anda (atau seluruh bidang untuk Admin) akan tampil di sini."
            />
          ) : (
            <div className="space-y-3">
              {approvalQueue.map((r) => (
                <div key={r.id} className="card-surface p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-navy">
                        {r.profile?.full_name} (NIM {r.profile?.nim})
                      </p>
                      <p className="text-xs text-slate-500">
                        {r.event?.name} ·{' '}
                        <span className="uppercase font-semibold">{r.request_type}</span> ·{' '}
                        {formatDateTimeWIB(r.submitted_at)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                        r.status === 'disetujui'
                          ? 'bg-emerald-50 text-emerald-700'
                          : r.status === 'ditolak'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{r.reason}</p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    {r.evidence_path ? (
                      <button
                        type="button"
                        onClick={() => void handleOpenEvidence(r.evidence_path!)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-tealbrand hover:underline"
                      >
                        Buka Bukti Privat
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Tanpa lampiran bukti</span>
                    )}

                    {r.status === 'menunggu' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDecide(r, 'ditolak')}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Tolak
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDecide(r, 'disetujui')}
                          className="btn-primary px-3.5 py-1.5 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Setujui
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
