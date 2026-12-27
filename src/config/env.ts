export const ENV = {
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL ?? '').trim(),
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
  timezone: (import.meta.env.VITE_APP_TIMEZONE ?? 'Asia/Jakarta').trim(),
  nimAuthDomain: (import.meta.env.VITE_NIM_AUTH_DOMAIN ?? 'nim.himamia-umc.local').trim(),
} as const;

export const isSupabaseConfigured =
  ENV.supabaseUrl.length > 0 && ENV.supabaseAnonKey.length > 0;
