import type { EventType, InternalNoteType, WorkProgramProgress } from '../types/database';

export const WORK_PROGRAM_STATUS_LABELS: Record<WorkProgramProgress, string> = {
  draf: 'Draf',
  direncanakan: 'Direncanakan',
  sedang_berjalan: 'Sedang Berjalan',
  selesai: 'Selesai',
  ditunda: 'Ditunda',
  dibatalkan: 'Dibatalkan',
};

export const WORK_PROGRAM_STATUS_BADGE: Record<WorkProgramProgress, string> = {
  draf: 'bg-slate-100 text-slate-600',
  direncanakan: 'bg-indigoaccent-soft text-indigoaccent-dark',
  sedang_berjalan: 'bg-tealbrand-soft text-tealbrand-dark',
  selesai: 'bg-emerald-50 text-emerald-700',
  ditunda: 'bg-amber-50 text-amber-700',
  dibatalkan: 'bg-red-50 text-red-700',
};

export const INTERNAL_NOTE_TYPE_LABELS: Record<InternalNoteType, string> = {
  draft_proker: 'Draf Proker',
  catatan_rapat: 'Catatan Rapat',
  pembagian_tugas: 'Pembagian Tugas',
  dokumen_internal: 'Dokumen Internal',
  draf_laporan: 'Draf Laporan',
};

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  rapat_rutin: 'Rapat Rutin',
  musma: 'MUSMA',
  seminar: 'Seminar',
  makrab: 'Makrab',
  lomba: 'Lomba',
  pengabdian_masyarakat: 'Pengabdian Masyarakat',
  lainnya: 'Lainnya',
};

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export const ATTENDANCE_STATUS_LABELS: Record<
  'hadir' | 'izin' | 'sakit' | 'tidak_hadir' | 'belum_absen',
  string
> = {
  hadir: 'Hadir',
  izin: 'Izin',
  sakit: 'Sakit',
  tidak_hadir: 'Tidak Hadir',
  belum_absen: 'Belum Absen',
};

export const ATTENDANCE_STATUS_BADGE: Record<
  'hadir' | 'izin' | 'sakit' | 'tidak_hadir' | 'belum_absen',
  string
> = {
  hadir: 'bg-emerald-50 text-emerald-700',
  izin: 'bg-indigoaccent-soft text-indigoaccent-dark',
  sakit: 'bg-amber-50 text-amber-700',
  tidak_hadir: 'bg-red-50 text-red-700',
  belum_absen: 'bg-slate-100 text-slate-600',
};

export const ATTENDANCE_METHOD_LABELS: Record<
  'self_gps' | 'staff_manual' | 'leave_approved' | 'system_close' | 'admin_correction',
  string
> = {
  self_gps: 'Absensi Mandiri (GPS)',
  staff_manual: 'Dicatat Staf Absensi',
  leave_approved: 'Izin/Sakit Disetujui',
  system_close: 'Penutupan Absensi',
  admin_correction: 'Koreksi Admin',
};
