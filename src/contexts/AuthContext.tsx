import type { Session, User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { isSupabaseConfigured } from '../config/env';
import { translateAuthError } from '../lib/formatters';
import { nimToInternalAuthId, normalizeNim } from '../lib/nimAuth';
import { supabase } from '../lib/supabase';
import type {
  DbMembership,
  DbPeriod,
  DbProfile,
  DbUserRole,
} from '../types/database';

export interface RegisterPayload {
  fullName: string;
  nim: string;
  password: string;
  requestedDepartmentId: string;
  requestedPosition: string;
  requestedPeriodId: string;
}

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: DbProfile | null;
  profileError: string | null;
  roles: DbUserRole[];
  roleCodes: string[];
  memberships: DbMembership[];
  activePeriod: DbPeriod | null;
  isApproved: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  signInWithNim: (nim: string, password: string) => Promise<{ error: string | null }>;
  registerWithNim: (payload: RegisterPayload) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<DbProfile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [roles, setRoles] = useState<DbUserRole[]>([]);
  const [memberships, setMemberships] = useState<DbMembership[]>([]);
  const [activePeriod, setActivePeriod] = useState<DbPeriod | null>(null);

  const loadAccountData = useCallback(async (userId: string) => {
    if (!supabase) return;

    const { data: prof, error: profErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (profErr) {
      setProfile(null);
      setProfileError(profErr.message);
      setRoles([]);
      setMemberships([]);
      return;
    }

    if (!prof) {
      setProfile(null);
      setProfileError(
        'Data profil akun belum ditemukan di tabel profiles. Pastikan migrasi SQL sudah dijalankan sebelum mendaftar.'
      );
      setRoles([]);
      setMemberships([]);
      return;
    }

    setProfileError(null);
    const typedProfile = prof as DbProfile;
    setProfile(typedProfile);

    const { data: periodRow } = await supabase
      .from('periods')
      .select('*')
      .eq('is_active', true)
      .maybeSingle();
    setActivePeriod((periodRow as DbPeriod | null) ?? null);

    // Role & riwayat jabatan hanya bisa dibaca setelah akun disetujui dan aktif
    if (typedProfile.account_status === 'approved' && typedProfile.is_active) {
      const [{ data: roleRows }, { data: membershipRows }] = await Promise.all([
        supabase
          .from('user_roles')
          .select('*, role:roles(id, code, name)')
          .eq('user_id', userId),
        supabase
          .from('memberships')
          .select(
            '*, department:departments(id, name, short_name), period:periods(id, name, is_active)'
          )
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
      ]);
      setRoles((roleRows as DbUserRole[] | null) ?? []);
      setMemberships((membershipRows as DbMembership[] | null) ?? []);
    } else {
      setRoles([]);
      setMemberships([]);
    }
  }, []);

  const clearAccountState = useCallback(() => {
    setProfile(null);
    setProfileError(null);
    setRoles([]);
    setMemberships([]);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        await loadAccountData(data.session.user.id);
      }
      if (mounted) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.user) {
        const uid = nextSession.user.id;
        setTimeout(() => {
          if (mounted) void loadAccountData(uid);
        }, 0);
      } else {
        clearAccountState();
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadAccountData, clearAccountState]);

  const signInWithNim = useCallback(async (rawNim: string, password: string) => {
    if (!supabase) {
      return { error: 'Koneksi Supabase belum dikonfigurasi pada file .env.' };
    }
    const authId = nimToInternalAuthId(rawNim);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: authId,
      password,
    });
    if (error) {
      return { error: translateAuthError(error.message) };
    }
    if (data.user) {
      await loadAccountData(data.user.id);
    }
    return { error: null };
  }, [loadAccountData]);

  const registerWithNim = useCallback(async (payload: RegisterPayload) => {
    if (!supabase) {
      return { error: 'Koneksi Supabase belum dikonfigurasi pada file .env.' };
    }
    const nim = normalizeNim(payload.nim);
    const authId = nimToInternalAuthId(nim);

    const { data, error } = await supabase.auth.signUp({
      email: authId,
      password: payload.password,
      options: {
        data: {
          full_name: payload.fullName.trim(),
          nim,
          requested_department_id: payload.requestedDepartmentId || null,
          requested_position: payload.requestedPosition.trim(),
          requested_period_id: payload.requestedPeriodId || null,
        },
      },
    });

    if (error) {
      return { error: translateAuthError(error.message) };
    }
    if (data.session?.user) {
      await loadAccountData(data.session.user.id);
    }
    return { error: null };
  }, [loadAccountData]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    clearAccountState();
    setSession(null);
  }, [clearAccountState]);

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return;
    await loadAccountData(session.user.id);
  }, [session, loadAccountData]);

  const roleCodes = useMemo(
    () =>
      roles
        .map((r) => r.role?.code)
        .filter((code): code is string => typeof code === 'string'),
    [roles]
  );

  const isApproved =
    profile !== null && profile.account_status === 'approved' && profile.is_active;
  const isSuperAdmin = isApproved && roleCodes.includes('super_admin');
  const isAdmin = isApproved && (isSuperAdmin || roleCodes.includes('admin'));

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: isSupabaseConfigured,
      loading,
      session,
      user: session?.user ?? null,
      profile,
      profileError,
      roles,
      roleCodes,
      memberships,
      activePeriod,
      isApproved,
      isAdmin,
      isSuperAdmin,
      signInWithNim,
      registerWithNim,
      signOut,
      refreshProfile,
    }),
    [
      loading,
      session,
      profile,
      profileError,
      roles,
      roleCodes,
      memberships,
      activePeriod,
      isApproved,
      isAdmin,
      isSuperAdmin,
      signInWithNim,
      registerWithNim,
      signOut,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
