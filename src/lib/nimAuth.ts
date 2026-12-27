import { ENV } from '../config/env';

/**
 * Normalisasi input NIM (menghapus spasi & merapikan huruf kecil untuk mapping internal).
 */
export function normalizeNim(raw: string): string {
  return raw.trim().replace(/\s+/g, '');
}

/**
 * Pemetaan internal NIM -> identifier Auth Supabase.
 * Nilai ini TIDAK PERNAH ditampilkan ke pengguna karena aplikasi hanya memakai NIM & password.
 */
export function nimToInternalAuthId(rawNim: string): string {
  const clean = normalizeNim(rawNim).toLowerCase();
  return `${clean}@${ENV.nimAuthDomain}`;
}

export function isValidNimFormat(rawNim: string): boolean {
  const clean = normalizeNim(rawNim);
  return /^[0-9A-Za-z._-]{5,30}$/.test(clean);
}
