import { ENV } from '../config/env';

export function formatDateTimeWIB(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: ENV.timezone,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  return `${formatted.replace('.', ':')} WIB`;
}

export function formatDateID(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: ENV.timezone,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatRupiah(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return 'Rp0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Mengubah pesan error Supabase Auth/DB menjadi bahasa Indonesia yang ramah
 * tanpa membocorkan istilah email internal.
 */
export function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'NIM atau password yang Anda masukkan salah.';
  }
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'NIM tersebut sudah terdaftar. Silakan login atau hubungi admin.';
  }
  if (lower.includes('password should be at least')) {
    return 'Password terlalu pendek. Gunakan minimal 8 karakter.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Pengaturan Supabase belum mematikan "Confirm email". Hubungi admin untuk mematikan opsi tersebut di dashboard Supabase.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Gagal terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.';
  }
  if (lower.includes('rate limit')) {
    return 'Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba kembali.';
  }
  return message.replace(/email/gi, 'NIM');
}
