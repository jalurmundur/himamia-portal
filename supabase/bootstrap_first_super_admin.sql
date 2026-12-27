-- ============================================================================
-- PANDUAN MEMBUAT SUPER ADMIN PERTAMA SECARA AMAN
-- Jalankan SEKALI di Supabase Dashboard -> SQL Editor setelah Anda mendaftar
-- akun pertama melalui halaman /daftar di website.
-- ============================================================================
-- Ganti 'GANTI_DENGAN_NIM_ANDA' dengan NIM yang baru saja didaftarkan.

do $$
declare
  v_nim text := '250621019';
  v_user_id uuid;
  v_period_id uuid;
  v_super_admin_role_id uuid;
begin
  select id into v_user_id from public.profiles where nim = v_nim;
  if v_user_id is null then
    raise exception 'NIM % belum ditemukan. Daftar dulu melalui halaman /daftar.', v_nim;
  end if;

  select id into v_period_id from public.periods where is_active = true limit 1;
  select id into v_super_admin_role_id from public.roles where code = 'super_admin';

  update public.profiles
  set account_status = 'approved',
      is_active = true,
      approved_at = now(),
      updated_at = now()
  where id = v_user_id;

  insert into public.memberships (user_id, period_id, position_title, is_active)
  values (v_user_id, v_period_id, 'Super Admin Sistem', true)
  on conflict (user_id, period_id) do update
    set position_title = 'Super Admin Sistem',
        is_active = true,
        updated_at = now();

  insert into public.user_roles (user_id, role_id, period_id)
  values (v_user_id, v_super_admin_role_id, v_period_id)
  on conflict do nothing;

  insert into public.audit_logs (
    actor_id, actor_role_snapshot, action_type, module_name, record_id, after_data, reason, period_id
  ) values (
    v_user_id,
    'bootstrap',
    'BOOTSTRAP_SUPER_ADMIN',
    'profiles',
    v_user_id::text,
    jsonb_build_object('nim', v_nim, 'role', 'super_admin', 'account_status', 'approved'),
    'Penetapan Super Admin pertama melalui SQL Editor Supabase',
    v_period_id
  );

  raise notice 'Sukses! Akun NIM % sekarang menjadi Super Admin aktif.', v_nim;
end $$;
