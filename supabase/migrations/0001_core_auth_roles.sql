-- ============================================================================
-- HIMAMIA PORTAL — TAHAP 3
-- Migrasi 0001: Core, Periode, Bidang, Profil (NIM tanpa email), Role,
--               Keanggotaan, Audit Log Append-Only, RLS & RPC Admin
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TABEL UTAMA
-- ----------------------------------------------------------------------------

create table if not exists public.periods (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  start_date date not null,
  end_date date not null,
  is_active boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  constraint periods_date_order check (end_date >= start_date)
);

-- Pastikan hanya ada satu periode aktif utama
create unique index if not exists idx_periods_single_active
  on public.periods (is_active)
  where is_active = true;

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null unique,
  short_name text not null,
  description text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null default '',
  sort_order integer not null default 0
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  nim text not null unique,
  account_status text not null default 'pending'
    check (account_status in ('pending', 'approved', 'rejected', 'inactive')),
  is_active boolean not null default false,
  avatar_url text,
  requested_department_id uuid references public.departments (id) on delete set null,
  requested_position text,
  requested_period_id uuid references public.periods (id) on delete set null,
  rejection_reason text,
  approved_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_nim_format check (nim ~ '^[0-9A-Za-z._-]{5,30}$')
);

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  period_id uuid not null references public.periods (id) on delete restrict,
  department_id uuid references public.departments (id) on delete set null,
  position_title text not null default 'Anggota',
  is_public_visible boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint memberships_unique_user_period unique (user_id, period_id)
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role_id uuid not null references public.roles (id) on delete restrict,
  period_id uuid references public.periods (id) on delete cascade,
  department_id uuid references public.departments (id) on delete set null,
  event_id uuid,
  assigned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_user_roles_unique_scope
  on public.user_roles (
    user_id,
    role_id,
    coalesce(period_id, '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(event_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_role_snapshot text,
  server_time timestamptz not null default now(),
  action_type text not null,
  module_name text not null,
  record_id text not null,
  before_data jsonb,
  after_data jsonb,
  reason text,
  period_id uuid references public.periods (id) on delete set null,
  event_id uuid
);

create index if not exists idx_audit_logs_server_time on public.audit_logs (server_time desc);
create index if not exists idx_audit_logs_module on public.audit_logs (module_name, action_type);
create index if not exists idx_profiles_status on public.profiles (account_status, is_active);

-- ----------------------------------------------------------------------------
-- 2. SEED DATA RESMI (PERIODE AWAL, 5 BIDANG TETAP, 10 ROLE)
-- ----------------------------------------------------------------------------

insert into public.periods (name, start_date, end_date, is_active, is_archived)
values ('2026/2027', '2026-09-01', '2027-08-31', true, false)
on conflict (name) do nothing;

insert into public.departments (slug, name, short_name, description, sort_order) values
  ('publikasi-dekorasi-dokumentasi', 'Bidang Publikasi, Dekorasi dan Dokumentasi', 'PDD',
   'Mengelola identitas visual, informasi publik, publikasi kegiatan, serta dokumentasi organisasi.', 1),
  ('pengabdian-masyarakat', 'Bidang Pengabdian Masyarakat', 'Pengmas',
   'Menghadirkan kontribusi nyata keilmuan kimia dan kepedulian sosial bagi masyarakat sekitar.', 2),
  ('pembinaan-pengembangan-profesi', 'Bidang Pembinaan dan Pengembangan Profesi', 'P3',
   'Mendorong kompetensi akademik, riset, literasi kimia, serta kesiapan profesi mahasiswa.', 3),
  ('pengembangan-aparat-organisasi', 'Bidang Pengembangan Aparat dan Organisasi', 'PAO',
   'Menjaga kaderisasi, tata kelola internal, soliditas pengurus, dan keberlanjutan organisasi.', 4),
  ('strategi-kebijakan-advokasi', 'Bidang Strategi Kebijakan dan Advokasi Mahasiswa Pendidikan Kimia', 'SKAMPK',
   'Menampung aspirasi, mengkaji isu strategis, dan mengadvokasi kepentingan mahasiswa Pendidikan Kimia.', 5)
on conflict (slug) do nothing;

insert into public.roles (code, name, description, sort_order) values
  ('super_admin', 'Super Admin', 'Pengelolaan tertinggi sistem termasuk penunjukan Admin.', 1),
  ('admin', 'Admin', 'Mengelola akun, periode, kegiatan, penugasan, dan audit log.', 2),
  ('core_board', 'Ketua / Pengurus Inti', 'Pengurus inti organisasi dan penilai HIMAMIA Awards.', 3),
  ('secretary', 'Sekretaris', 'Mengelola surat masuk/keluar, notulensi, dan arsip organisasi.', 4),
  ('treasurer', 'Bendahara', 'Mengelola kas utama, kas kegiatan, tagihan, pembayaran, dan ekspor Excel.', 5),
  ('dept_coordinator', 'Koordinator Bidang', 'Mengelola bidang terkait dan memproses izin/sakit anggota bidangnya.', 6),
  ('dept_member', 'Anggota Bidang', 'Mengelola konten dan ruang internal bidang sendiri.', 7),
  ('attendance_staff', 'Staf Absensi Kegiatan', 'Mencatat absensi manual pada kegiatan yang ditugaskan.', 8),
  ('event_lead', 'Ketua Pelaksana / Koordinator Divisi', 'Memimpin operasional kegiatan atau divisi kepanitiaan.', 9),
  ('committee_member', 'Anggota Panitia Kegiatan', 'Anggota kepanitiaan pada kegiatan tertentu.', 10)
on conflict (code) do nothing;

-- ----------------------------------------------------------------------------
-- 3. HELPER FUNCTIONS (KEAMANAN & PENGECEKAN ROLE)
-- ----------------------------------------------------------------------------

create or replace function public.is_approved_active(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_user_id
      and p.account_status = 'approved'
      and p.is_active = true
  );
$$;

create or replace function public.has_role(p_role_code text, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = p_user_id
      and r.code = p_role_code
      and p.account_status = 'approved'
      and p.is_active = true
  );
$$;

create or replace function public.is_super_admin(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role('super_admin', p_user_id);
$$;

create or replace function public.is_admin(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role('admin', p_user_id) or public.has_role('super_admin', p_user_id);
$$;

create or replace function public.get_role_snapshot(p_user_id uuid default auth.uid())
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select string_agg(distinct r.code, ', ' order by r.code)
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = p_user_id
    ),
    'none'
  );
$$;

create or replace function public.write_audit_log(
  p_action_type text,
  p_module_name text,
  p_record_id text,
  p_before jsonb default null,
  p_after jsonb default null,
  p_reason text default null,
  p_period_id uuid default null,
  p_event_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_logs (
    actor_id,
    actor_role_snapshot,
    action_type,
    module_name,
    record_id,
    before_data,
    after_data,
    reason,
    period_id,
    event_id
  ) values (
    auth.uid(),
    case when auth.uid() is null then 'system' else public.get_role_snapshot(auth.uid()) end,
    p_action_type,
    p_module_name,
    p_record_id,
    p_before,
    p_after,
    p_reason,
    p_period_id,
    p_event_id
  );
end;
$$;

-- Helper aman parsing UUID dari metadata registrasi
create or replace function public.safe_uuid(p_text text)
returns uuid
language plpgsql
immutable
as $$
begin
  if p_text is null or btrim(p_text) = '' then
    return null;
  end if;
  return p_text::uuid;
exception when others then
  return null;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. TRIGGER: REGISTRASI PENGGUNA BARU (SELALU PENDING, TANPA EMAIL)
-- ----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_nim text;
  v_name text;
begin
  v_nim := btrim(coalesce(v_meta ->> 'nim', ''));
  if v_nim = '' then
    -- Fallback bila user dibuat manual dari dashboard Supabase Auth
    v_nim := split_part(coalesce(new.email, new.id::text), '@', 1);
  end if;

  v_name := btrim(coalesce(v_meta ->> 'full_name', ''));
  if v_name = '' then
    v_name := 'Pengurus ' || v_nim;
  end if;

  -- PENTING: status selalu dipaksa 'pending' & is_active = false
  -- Pengguna tidak bisa memberikan akses atau role kepada dirinya sendiri.
  insert into public.profiles (
    id,
    full_name,
    nim,
    account_status,
    is_active,
    requested_department_id,
    requested_position,
    requested_period_id
  ) values (
    new.id,
    v_name,
    v_nim,
    'pending',
    false,
    public.safe_uuid(v_meta ->> 'requested_department_id'),
    nullif(btrim(coalesce(v_meta ->> 'requested_position', '')), ''),
    public.safe_uuid(v_meta ->> 'requested_period_id')
  );

  insert into public.audit_logs (
    actor_id, actor_role_snapshot, action_type, module_name, record_id, after_data, reason
  ) values (
    new.id,
    'applicant',
    'REGISTER',
    'profiles',
    new.id::text,
    jsonb_build_object('nim', v_nim, 'full_name', v_name, 'account_status', 'pending'),
    'Pendaftaran akun baru menunggu persetujuan admin'
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Cegah pengguna biasa mengubah kolom sensitif pada profilnya sendiri
create or replace function public.protect_profile_sensitive_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();

  -- Jika diubah dari role klien biasa (bukan postgres/service_role/admin)
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if new.nim is distinct from old.nim
       or new.account_status is distinct from old.account_status
       or new.is_active is distinct from old.is_active
       or new.approved_at is distinct from old.approved_at
       or new.approved_by is distinct from old.approved_by
       or new.rejection_reason is distinct from old.rejection_reason then
      raise exception 'Anda tidak memiliki izin mengubah status akun, NIM, atau hak akses.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_profile_fields on public.profiles;
create trigger trg_protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_sensitive_fields();

-- ----------------------------------------------------------------------------
-- 5. RPC ADMIN (SETUJUI, TOLAK, AKTIF/NONAKTIF, KELOLA ROLE & KEANGGOTAAN)
-- ----------------------------------------------------------------------------

create or replace function public.approve_user_account(
  p_target_user_id uuid,
  p_period_id uuid,
  p_department_id uuid default null,
  p_position_title text default 'Anggota',
  p_role_codes text[] default array['dept_member']
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_code text;
  v_role_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat menyetujui akun.';
  end if;

  select to_jsonb(p) into v_before from public.profiles p where p.id = p_target_user_id;
  if v_before is null then
    raise exception 'Akun tidak ditemukan.';
  end if;

  -- Cegah admin biasa memberikan role admin/super_admin
  if ('super_admin' = any(p_role_codes) or 'admin' = any(p_role_codes))
     and not public.is_super_admin() then
    raise exception 'Hanya Super Admin yang dapat memberikan role Admin atau Super Admin.';
  end if;

  update public.profiles
  set account_status = 'approved',
      is_active = true,
      rejection_reason = null,
      approved_at = now(),
      approved_by = auth.uid(),
      updated_at = now()
  where id = p_target_user_id;

  insert into public.memberships (user_id, period_id, department_id, position_title, is_active)
  values (p_target_user_id, p_period_id, p_department_id, coalesce(nullif(btrim(p_position_title), ''), 'Anggota'), true)
  on conflict (user_id, period_id) do update
    set department_id = excluded.department_id,
        position_title = excluded.position_title,
        is_active = true,
        updated_at = now();

  if p_role_codes is not null then
    foreach v_code in array p_role_codes loop
      select id into v_role_id from public.roles where code = v_code;
      if v_role_id is not null then
        insert into public.user_roles (user_id, role_id, period_id, department_id, assigned_by)
        values (p_target_user_id, v_role_id, p_period_id, p_department_id, auth.uid())
        on conflict do nothing;
      end if;
    end loop;
  end if;

  select to_jsonb(p) into v_after from public.profiles p where p.id = p_target_user_id;

  perform public.write_audit_log(
    'APPROVE_ACCOUNT',
    'profiles',
    p_target_user_id::text,
    v_before,
    jsonb_build_object(
      'profile', v_after,
      'department_id', p_department_id,
      'position_title', p_position_title,
      'role_codes', p_role_codes
    ),
    'Persetujuan akun pendaftar baru oleh admin',
    p_period_id
  );
end;
$$;

create or replace function public.reject_user_account(
  p_target_user_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat menolak pendaftaran.';
  end if;

  if btrim(coalesce(p_reason, '')) = '' then
    raise exception 'Alasan penolakan wajib diisi.';
  end if;

  if public.is_super_admin(p_target_user_id) and not public.is_super_admin() then
    raise exception 'Admin tidak dapat menolak akun Super Admin.';
  end if;

  select to_jsonb(p) into v_before from public.profiles p where p.id = p_target_user_id;
  if v_before is null then
    raise exception 'Akun tidak ditemukan.';
  end if;

  update public.profiles
  set account_status = 'rejected',
      is_active = false,
      rejection_reason = btrim(p_reason),
      updated_at = now()
  where id = p_target_user_id;

  select to_jsonb(p) into v_after from public.profiles p where p.id = p_target_user_id;

  perform public.write_audit_log(
    'REJECT_ACCOUNT',
    'profiles',
    p_target_user_id::text,
    v_before,
    v_after,
    btrim(p_reason)
  );
end;
$$;

create or replace function public.set_user_active_status(
  p_target_user_id uuid,
  p_is_active boolean,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat mengubah status aktif akun.';
  end if;

  if btrim(coalesce(p_reason, '')) = '' then
    raise exception 'Alasan perubahan status wajib diisi.';
  end if;

  if p_target_user_id = auth.uid() and not p_is_active then
    raise exception 'Anda tidak dapat menonaktifkan akun Anda sendiri.';
  end if;

  if (public.is_super_admin(p_target_user_id) or public.has_role('admin', p_target_user_id))
     and not public.is_super_admin() then
    raise exception 'Hanya Super Admin yang dapat mengubah status aktif Admin/Super Admin.';
  end if;

  select to_jsonb(p) into v_before from public.profiles p where p.id = p_target_user_id;
  if v_before is null then
    raise exception 'Akun tidak ditemukan.';
  end if;

  update public.profiles
  set is_active = p_is_active,
      account_status = case when p_is_active then 'approved' else 'inactive' end,
      updated_at = now()
  where id = p_target_user_id;

  select to_jsonb(p) into v_after from public.profiles p where p.id = p_target_user_id;

  perform public.write_audit_log(
    case when p_is_active then 'ACTIVATE_ACCOUNT' else 'DEACTIVATE_ACCOUNT' end,
    'profiles',
    p_target_user_id::text,
    v_before,
    v_after,
    btrim(p_reason)
  );
end;
$$;

create or replace function public.assign_user_role(
  p_target_user_id uuid,
  p_role_code text,
  p_period_id uuid default null,
  p_department_id uuid default null,
  p_reason text default 'Penetapan role oleh admin'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat menetapkan role.';
  end if;

  if p_role_code in ('admin', 'super_admin') and not public.is_super_admin() then
    raise exception 'Hanya Super Admin yang dapat memberikan role Admin atau Super Admin.';
  end if;

  select id into v_role_id from public.roles where code = p_role_code;
  if v_role_id is null then
    raise exception 'Role tidak valid.';
  end if;

  insert into public.user_roles (user_id, role_id, period_id, department_id, assigned_by)
  values (p_target_user_id, v_role_id, p_period_id, p_department_id, auth.uid())
  on conflict do nothing;

  perform public.write_audit_log(
    'ASSIGN_ROLE',
    'user_roles',
    p_target_user_id::text,
    null,
    jsonb_build_object('role_code', p_role_code, 'period_id', p_period_id, 'department_id', p_department_id),
    btrim(coalesce(p_reason, 'Penetapan role oleh admin')),
    p_period_id
  );
end;
$$;

create or replace function public.revoke_user_role(
  p_user_role_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_role_code text;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat mencabut role.';
  end if;

  if btrim(coalesce(p_reason, '')) = '' then
    raise exception 'Alasan pencabutan role wajib diisi.';
  end if;

  select ur.*, r.code as role_code into v_row
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  where ur.id = p_user_role_id;

  if v_row is null then
    raise exception 'Data role pengguna tidak ditemukan.';
  end if;

  v_role_code := v_row.role_code;
  if v_role_code in ('admin', 'super_admin') and not public.is_super_admin() then
    raise exception 'Hanya Super Admin yang dapat mencabut role Admin atau Super Admin.';
  end if;

  if v_row.user_id = auth.uid() and v_role_code = 'super_admin' then
    raise exception 'Anda tidak dapat mencabut role Super Admin milik sendiri.';
  end if;

  delete from public.user_roles where id = p_user_role_id;

  perform public.write_audit_log(
    'REVOKE_ROLE',
    'user_roles',
    v_row.user_id::text,
    jsonb_build_object('role_code', v_role_code, 'period_id', v_row.period_id, 'department_id', v_row.department_id),
    null,
    btrim(p_reason),
    v_row.period_id
  );
end;
$$;

create or replace function public.update_user_membership(
  p_target_user_id uuid,
  p_period_id uuid,
  p_department_id uuid default null,
  p_position_title text default 'Anggota',
  p_reason text default 'Pembaruan bidang/jabatan oleh admin'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat mengubah bidang/jabatan.';
  end if;

  select to_jsonb(m) into v_before
  from public.memberships m
  where m.user_id = p_target_user_id and m.period_id = p_period_id;

  insert into public.memberships (user_id, period_id, department_id, position_title, is_active)
  values (p_target_user_id, p_period_id, p_department_id, coalesce(nullif(btrim(p_position_title), ''), 'Anggota'), true)
  on conflict (user_id, period_id) do update
    set department_id = excluded.department_id,
        position_title = excluded.position_title,
        updated_at = now();

  select to_jsonb(m) into v_after
  from public.memberships m
  where m.user_id = p_target_user_id and m.period_id = p_period_id;

  perform public.write_audit_log(
    'UPDATE_MEMBERSHIP',
    'memberships',
    p_target_user_id::text,
    v_before,
    v_after,
    btrim(coalesce(p_reason, 'Pembaruan bidang/jabatan oleh admin')),
    p_period_id
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

alter table public.periods enable row level security;
alter table public.departments enable row level security;
alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.user_roles enable row level security;
alter table public.audit_logs enable row level security;

-- periods: publik dapat membaca periode non-arsip; admin kelola semua
drop policy if exists "periods_public_read" on public.periods;
create policy "periods_public_read"
  on public.periods for select
  using (not is_archived or public.is_approved_active());

drop policy if exists "periods_admin_manage" on public.periods;
create policy "periods_admin_manage"
  on public.periods for all
  using (public.is_admin())
  with check (public.is_admin());

-- departments: publik dapat membaca bidang aktif (dipakai juga di form daftar)
drop policy if exists "departments_public_read" on public.departments;
create policy "departments_public_read"
  on public.departments for select
  using (is_active = true or public.is_admin());

drop policy if exists "departments_admin_manage" on public.departments;
create policy "departments_admin_manage"
  on public.departments for all
  using (public.is_admin())
  with check (public.is_admin());

-- roles: hanya pengurus terverifikasi yang dapat membaca daftar role
drop policy if exists "roles_approved_read" on public.roles;
create policy "roles_approved_read"
  on public.roles for select
  using (public.is_approved_active());

-- profiles: pemilik baca diri sendiri; pengurus aktif baca profil aktif; admin baca semua
drop policy if exists "profiles_read_own" on public.profiles;
create policy "profiles_read_own"
  on public.profiles for select
  using (id = auth.uid());

drop policy if exists "profiles_read_approved_members" on public.profiles;
create policy "profiles_read_approved_members"
  on public.profiles for select
  using (public.is_approved_active() and account_status = 'approved');

drop policy if exists "profiles_read_admin_all" on public.profiles;
create policy "profiles_read_admin_all"
  on public.profiles for select
  using (public.is_admin());

drop policy if exists "profiles_update_own_safe" on public.profiles;
create policy "profiles_update_own_safe"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- memberships: pemilik baca riwayat sendiri; pengurus aktif baca yang aktif; admin kelola lewat RPC
drop policy if exists "memberships_read_own" on public.memberships;
create policy "memberships_read_own"
  on public.memberships for select
  using (user_id = auth.uid() and public.is_approved_active());

drop policy if exists "memberships_read_admin" on public.memberships;
create policy "memberships_read_admin"
  on public.memberships for select
  using (public.is_admin());

-- user_roles: pemilik baca role sendiri (setelah disetujui); admin baca semua
drop policy if exists "user_roles_read_own" on public.user_roles;
create policy "user_roles_read_own"
  on public.user_roles for select
  using (user_id = auth.uid() and public.is_approved_active());

drop policy if exists "user_roles_read_admin" on public.user_roles;
create policy "user_roles_read_admin"
  on public.user_roles for select
  using (public.is_admin());

-- audit_logs: hanya Admin / Super Admin dapat MEMBACA; TIDAK ADA INSERT/UPDATE/DELETE dari klien!
drop policy if exists "audit_logs_admin_read" on public.audit_logs;
create policy "audit_logs_admin_read"
  on public.audit_logs for select
  using (public.is_admin());

-- Pastikan hak akses level tabel PostgreSQL tersedia (terutama bila schema public pernah di-reset)
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on all tables in schema public to postgres, service_role;
grant all on all sequences in schema public to postgres, service_role;
grant all on all routines in schema public to postgres, service_role;

grant select on public.periods, public.departments to anon, authenticated;
grant insert, update, delete on public.periods, public.departments to authenticated;
grant select on public.roles, public.memberships, public.user_roles, public.audit_logs to authenticated;
grant select, update on public.profiles to authenticated;

-- Izinkan authenticated memanggil RPC publik/admin (validasi role tetap di dalam fungsi)
grant execute on function public.is_approved_active(uuid) to authenticated;
grant execute on function public.has_role(text, uuid) to authenticated;
grant execute on function public.is_admin(uuid) to authenticated;
grant execute on function public.is_super_admin(uuid) to authenticated;
grant execute on function public.approve_user_account(uuid, uuid, uuid, text, text[]) to authenticated;
grant execute on function public.reject_user_account(uuid, text) to authenticated;
grant execute on function public.set_user_active_status(uuid, boolean, text) to authenticated;
grant execute on function public.assign_user_role(uuid, text, uuid, uuid, text) to authenticated;
grant execute on function public.revoke_user_role(uuid, text) to authenticated;
grant execute on function public.update_user_membership(uuid, uuid, uuid, text, text) to authenticated;
