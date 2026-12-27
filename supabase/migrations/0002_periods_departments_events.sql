-- ============================================================================
-- HIMAMIA PORTAL — TAHAP 4
-- Migrasi 0002: Periode Kepengurusan, Bidang Tetap, Ruang Internal,
--               Program Kerja, Kegiatan, Kepanitiaan, Peserta Wajib & Staf
-- ============================================================================
-- Jalankan di Supabase Dashboard -> SQL Editor setelah 0001_core_auth_roles.sql

-- ----------------------------------------------------------------------------
-- 1. TABEL BARU
-- ----------------------------------------------------------------------------

create table if not exists public.department_posts (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete cascade,
  period_id uuid not null references public.periods (id) on delete restrict,
  title text not null,
  slug text not null,
  content text not null default '',
  cover_url text,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_dept_posts_lookup
  on public.department_posts (department_id, period_id, status);

create table if not exists public.internal_notes (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete cascade,
  period_id uuid not null references public.periods (id) on delete restrict,
  note_type text not null default 'catatan_rapat'
    check (note_type in ('draft_proker', 'catatan_rapat', 'pembagian_tugas', 'dokumen_internal', 'draf_laporan')),
  title text not null,
  content text not null default '',
  revision_number integer not null default 1,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_internal_notes_lookup
  on public.internal_notes (department_id, period_id, note_type);

create table if not exists public.work_programs (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete restrict,
  period_id uuid not null references public.periods (id) on delete restrict,
  name text not null,
  description text not null default '',
  objective text not null default '',
  person_in_charge uuid references public.profiles (id) on delete set null,
  planned_date date,
  executed_date date,
  location text not null default '',
  progress_status text not null default 'draf'
    check (progress_status in ('draf', 'direncanakan', 'sedang_berjalan', 'selesai', 'ditunda', 'dibatalkan')),
  publish_status text not null default 'draft'
    check (publish_status in ('draft', 'published', 'archived')),
  result_report text not null default '',
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_work_programs_lookup
  on public.work_programs (period_id, department_id, progress_status, publish_status);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.periods (id) on delete restrict,
  work_program_id uuid references public.work_programs (id) on delete set null,
  name text not null,
  event_type text not null default 'rapat_rutin'
    check (event_type in ('rapat_rutin', 'musma', 'seminar', 'makrab', 'lomba', 'pengabdian_masyarakat', 'lainnya')),
  description text not null default '',
  location_name text not null default '',
  start_at timestamptz not null,
  end_at timestamptz,
  -- Kolom lokasi & jadwal absensi GPS (disiapkan untuk Tahap 5)
  latitude numeric(10, 7),
  longitude numeric(10, 7),
  radius_meters integer not null default 100 check (radius_meters > 0),
  max_accuracy_meters integer not null default 100 check (max_accuracy_meters > 0),
  attendance_open_at timestamptz,
  late_after_at timestamptz,
  attendance_close_at timestamptz,
  is_public_doc boolean not null default false,
  archived_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_events_period_start
  on public.events (period_id, start_at desc);

create table if not exists public.event_divisions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null,
  coordinator_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint event_divisions_unique_name unique (event_id, name)
);

create table if not exists public.event_members (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  division_id uuid not null references public.event_divisions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role_title text not null default 'Anggota Divisi',
  created_at timestamptz not null default now(),
  constraint event_members_unique unique (division_id, user_id)
);

create table if not exists public.event_staff (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  assigned_by uuid references public.profiles (id) on delete set null,
  assigned_at timestamptz not null default now(),
  constraint event_staff_unique unique (event_id, user_id)
);

create table if not exists public.event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  source_group text not null default 'manual',
  added_at timestamptz not null default now(),
  constraint event_participants_unique unique (event_id, user_id)
);

-- View publik aman untuk anggota bidang (TANPA NIM dan TANPA data sensitif!)
create or replace view public.public_department_members as
select
  m.period_id,
  m.department_id,
  m.position_title,
  p.full_name,
  per.name as period_name
from public.memberships m
join public.profiles p on p.id = m.user_id
join public.periods per on per.id = m.period_id
where m.is_public_visible = true
  and m.is_active = true
  and p.account_status = 'approved'
  and p.is_active = true
  and per.is_archived = false;

-- ----------------------------------------------------------------------------
-- 2. HELPER KEAMANAN CAKUPAN BIDANG & KEGIATAN
-- ----------------------------------------------------------------------------

create or replace function public.is_dept_member(
  p_department_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin(p_user_id)
    or exists (
      select 1
      from public.memberships m
      join public.profiles p on p.id = m.user_id
      where m.user_id = p_user_id
        and m.department_id = p_department_id
        and m.is_active = true
        and p.account_status = 'approved'
        and p.is_active = true
    )
    or exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      join public.profiles p on p.id = ur.user_id
      where ur.user_id = p_user_id
        and ur.department_id = p_department_id
        and r.code in ('dept_member', 'dept_coordinator')
        and p.account_status = 'approved'
        and p.is_active = true
    );
$$;

create or replace function public.is_dept_coordinator(
  p_department_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin(p_user_id)
    or exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      join public.profiles p on p.id = ur.user_id
      where ur.user_id = p_user_id
        and ur.department_id = p_department_id
        and r.code = 'dept_coordinator'
        and p.account_status = 'approved'
        and p.is_active = true
    );
$$;

create or replace function public.is_event_manager(
  p_event_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin(p_user_id)
    or exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = p_user_id
        and ur.event_id = p_event_id
        and r.code = 'event_lead'
    )
    or exists (
      select 1
      from public.event_divisions ed
      where ed.event_id = p_event_id
        and ed.coordinator_id = p_user_id
    );
$$;

-- ----------------------------------------------------------------------------
-- 3. TRIGGER AUDIT LOG OTOMATIS & REVISI RUANG INTERNAL
-- ----------------------------------------------------------------------------

create or replace function public.bump_internal_note_revision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'UPDATE' then
    new.revision_number := coalesce(old.revision_number, 1) + 1;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_bump_internal_note_revision on public.internal_notes;
create trigger trg_bump_internal_note_revision
  before update on public.internal_notes
  for each row execute function public.bump_internal_note_revision();

create or replace function public.generic_audit_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_record_id text;
  v_period_id uuid;
  v_event_id uuid;
  v_before jsonb;
  v_after jsonb;
begin
  if tg_op = 'INSERT' then
    v_record_id := new.id::text;
    v_before := null;
    v_after := to_jsonb(new);
  elsif tg_op = 'UPDATE' then
    v_record_id := new.id::text;
    v_before := to_jsonb(old);
    v_after := to_jsonb(new);
  else
    v_record_id := old.id::text;
    v_before := to_jsonb(old);
    v_after := null;
  end if;

  if tg_table_name in ('department_posts', 'internal_notes', 'work_programs', 'events') then
    v_period_id := nullif(coalesce(v_after ->> 'period_id', v_before ->> 'period_id'), '')::uuid;
  end if;
  if tg_table_name = 'events' then
    v_event_id := v_record_id::uuid;
  end if;

  insert into public.audit_logs (
    actor_id,
    actor_role_snapshot,
    action_type,
    module_name,
    record_id,
    before_data,
    after_data,
    period_id,
    event_id
  ) values (
    auth.uid(),
    case when auth.uid() is null then 'system' else public.get_role_snapshot(auth.uid()) end,
    tg_op,
    tg_table_name,
    v_record_id,
    v_before,
    v_after,
    v_period_id,
    v_event_id
  );

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_audit_department_posts on public.department_posts;
create trigger trg_audit_department_posts
  after insert or update or delete on public.department_posts
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_internal_notes on public.internal_notes;
create trigger trg_audit_internal_notes
  after insert or update or delete on public.internal_notes
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_work_programs on public.work_programs;
create trigger trg_audit_work_programs
  after insert or update or delete on public.work_programs
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_events on public.events;
create trigger trg_audit_events
  after insert or update or delete on public.events
  for each row execute function public.generic_audit_trigger();

-- Batasi publikasi konten bidang & proker hanya untuk Admin / Koordinator Bidang
create or replace function public.protect_publish_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_status text;
  v_new_status text;
begin
  new.updated_at := now();
  new.updated_by := auth.uid();

  if tg_table_name = 'department_posts' then
    v_new_status := new.status;
    v_old_status := case when tg_op = 'UPDATE' then old.status else 'draft' end;
    if v_new_status = 'published' and v_old_status <> 'published' then
      if not public.is_dept_coordinator(new.department_id) then
        raise exception 'Hanya Koordinator Bidang atau Admin yang dapat mempublikasikan konten ke publik.';
      end if;
      new.published_at := coalesce(new.published_at, now());
    end if;
  elsif tg_table_name = 'work_programs' then
    v_new_status := new.publish_status;
    v_old_status := case when tg_op = 'UPDATE' then old.publish_status else 'draft' end;
    if v_new_status = 'published' and v_old_status <> 'published' then
      if not public.is_dept_coordinator(new.department_id) then
        raise exception 'Hanya Koordinator Bidang atau Admin yang dapat mempublikasikan program kerja ke publik.';
      end if;
      new.published_at := coalesce(new.published_at, now());
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_dept_post_publish on public.department_posts;
create trigger trg_protect_dept_post_publish
  before insert or update on public.department_posts
  for each row execute function public.protect_publish_status();

drop trigger if exists trg_protect_work_program_publish on public.work_programs;
create trigger trg_protect_work_program_publish
  before insert or update on public.work_programs
  for each row execute function public.protect_publish_status();

-- ----------------------------------------------------------------------------
-- 4. RPC PERIODE, PESERTA WAJIB & STAF ABSENSI
-- ----------------------------------------------------------------------------

create or replace function public.create_period(
  p_name text,
  p_start_date date,
  p_end_date date,
  p_activate boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat membuat periode baru.';
  end if;
  if p_end_date < p_start_date then
    raise exception 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.';
  end if;

  if p_activate then
    update public.periods set is_active = false where is_active = true;
  end if;

  insert into public.periods (name, start_date, end_date, is_active, is_archived)
  values (btrim(p_name), p_start_date, p_end_date, coalesce(p_activate, false), false)
  returning id into v_id;

  perform public.write_audit_log(
    'CREATE_PERIOD',
    'periods',
    v_id::text,
    null,
    jsonb_build_object('name', p_name, 'start_date', p_start_date, 'end_date', p_end_date, 'is_active', p_activate),
    'Pembuatan periode kepengurusan baru',
    v_id
  );

  return v_id;
end;
$$;

create or replace function public.set_active_period(p_period_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat mengganti periode aktif.';
  end if;

  update public.periods set is_active = false where is_active = true;
  update public.periods set is_active = true, is_archived = false where id = p_period_id;

  perform public.write_audit_log(
    'SET_ACTIVE_PERIOD',
    'periods',
    p_period_id::text,
    null,
    jsonb_build_object('is_active', true),
    'Pergantian periode kepengurusan aktif',
    p_period_id
  );
end;
$$;

create or replace function public.archive_period(
  p_period_id uuid,
  p_archive boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_active boolean;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat mengarsipkan periode.';
  end if;

  select is_active into v_is_active from public.periods where id = p_period_id;
  if p_archive and v_is_active then
    raise exception 'Tidak dapat mengarsipkan periode yang sedang aktif. Aktifkan periode lain terlebih dahulu.';
  end if;

  update public.periods set is_archived = p_archive where id = p_period_id;

  perform public.write_audit_log(
    case when p_archive then 'ARCHIVE_PERIOD' else 'UNARCHIVE_PERIOD' end,
    'periods',
    p_period_id::text,
    null,
    jsonb_build_object('is_archived', p_archive),
    case when p_archive then 'Pengarsipan periode lama' else 'Pembukaan arsip periode' end,
    p_period_id
  );
end;
$$;

create or replace function public.add_event_participants_bulk(
  p_event_id uuid,
  p_mode text,
  p_department_id uuid default null,
  p_division_id uuid default null,
  p_position_title text default null,
  p_user_ids uuid[] default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period_id uuid;
  v_inserted integer := 0;
begin
  if not public.is_event_manager(p_event_id) then
    raise exception 'Anda tidak memiliki izin mengelola peserta wajib pada kegiatan ini.';
  end if;

  select period_id into v_period_id from public.events where id = p_event_id;
  if v_period_id is null then
    raise exception 'Kegiatan tidak ditemukan.';
  end if;

  if p_mode = 'all_active' then
    insert into public.event_participants (event_id, user_id, source_group)
    select p_event_id, p.id, 'all_active'
    from public.profiles p
    where p.account_status = 'approved' and p.is_active = true
    on conflict (event_id, user_id) do nothing;
    get diagnostics v_inserted = row_count;

  elsif p_mode = 'department' and p_department_id is not null then
    insert into public.event_participants (event_id, user_id, source_group)
    select p_event_id, m.user_id, 'department'
    from public.memberships m
    join public.profiles p on p.id = m.user_id
    where m.period_id = v_period_id
      and m.department_id = p_department_id
      and m.is_active = true
      and p.account_status = 'approved'
      and p.is_active = true
    on conflict (event_id, user_id) do nothing;
    get diagnostics v_inserted = row_count;

  elsif p_mode = 'position' and btrim(coalesce(p_position_title, '')) <> '' then
    insert into public.event_participants (event_id, user_id, source_group)
    select p_event_id, m.user_id, 'position:' || btrim(p_position_title)
    from public.memberships m
    join public.profiles p on p.id = m.user_id
    where m.period_id = v_period_id
      and lower(m.position_title) = lower(btrim(p_position_title))
      and m.is_active = true
      and p.account_status = 'approved'
      and p.is_active = true
    on conflict (event_id, user_id) do nothing;
    get diagnostics v_inserted = row_count;

  elsif p_mode = 'division' and p_division_id is not null then
    insert into public.event_participants (event_id, user_id, source_group)
    select p_event_id, em.user_id, 'division'
    from public.event_members em
    where em.event_id = p_event_id and em.division_id = p_division_id
    on conflict (event_id, user_id) do nothing;
    get diagnostics v_inserted = row_count;

  elsif p_mode = 'all_committee' then
    insert into public.event_participants (event_id, user_id, source_group)
    select distinct p_event_id, em.user_id, 'all_committee'
    from public.event_members em
    where em.event_id = p_event_id
    on conflict (event_id, user_id) do nothing;
    get diagnostics v_inserted = row_count;

  elsif p_mode = 'individuals' and p_user_ids is not null then
    insert into public.event_participants (event_id, user_id, source_group)
    select p_event_id, unnest(p_user_ids), 'individual'
    on conflict (event_id, user_id) do nothing;
    get diagnostics v_inserted = row_count;
  else
    raise exception 'Mode atau parameter pemilihan peserta wajib tidak lengkap.';
  end if;

  perform public.write_audit_log(
    'ADD_PARTICIPANTS_BULK',
    'event_participants',
    p_event_id::text,
    null,
    jsonb_build_object('mode', p_mode, 'inserted_count', v_inserted),
    'Penambahan peserta wajib kegiatan tanpa duplikasi',
    v_period_id,
    p_event_id
  );

  return v_inserted;
end;
$$;

create or replace function public.assign_event_staff(
  p_event_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period_id uuid;
  v_role_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat menunjuk staf absensi.';
  end if;

  select period_id into v_period_id from public.events where id = p_event_id;
  select id into v_role_id from public.roles where code = 'attendance_staff';

  insert into public.event_staff (event_id, user_id, assigned_by)
  values (p_event_id, p_user_id, auth.uid())
  on conflict (event_id, user_id) do nothing;

  if v_role_id is not null then
    insert into public.user_roles (user_id, role_id, period_id, event_id, assigned_by)
    values (p_user_id, v_role_id, v_period_id, p_event_id, auth.uid())
    on conflict do nothing;
  end if;

  perform public.write_audit_log(
    'ASSIGN_EVENT_STAFF',
    'event_staff',
    p_event_id::text,
    null,
    jsonb_build_object('event_id', p_event_id, 'staff_user_id', p_user_id),
    'Penunjukan staf absensi khusus kegiatan',
    v_period_id,
    p_event_id
  );
end;
$$;

create or replace function public.remove_event_staff(
  p_event_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period_id uuid;
  v_role_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat mencabut staf absensi.';
  end if;

  select period_id into v_period_id from public.events where id = p_event_id;
  select id into v_role_id from public.roles where code = 'attendance_staff';

  delete from public.event_staff where event_id = p_event_id and user_id = p_user_id;
  if v_role_id is not null then
    delete from public.user_roles
    where user_id = p_user_id and role_id = v_role_id and event_id = p_event_id;
  end if;

  perform public.write_audit_log(
    'REMOVE_EVENT_STAFF',
    'event_staff',
    p_event_id::text,
    jsonb_build_object('event_id', p_event_id, 'staff_user_id', p_user_id),
    null,
    'Pencabutan staf absensi kegiatan',
    v_period_id,
    p_event_id
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

alter table public.department_posts enable row level security;
alter table public.internal_notes enable row level security;
alter table public.work_programs enable row level security;
alter table public.events enable row level security;
alter table public.event_divisions enable row level security;
alter table public.event_members enable row level security;
alter table public.event_staff enable row level security;
alter table public.event_participants enable row level security;

-- department_posts
drop policy if exists "dept_posts_public_read" on public.department_posts;
create policy "dept_posts_public_read"
  on public.department_posts for select
  using (
    (status = 'published' and archived_at is null)
    or public.is_dept_member(department_id)
    or public.is_admin()
  );

drop policy if exists "dept_posts_dept_write" on public.department_posts;
create policy "dept_posts_dept_write"
  on public.department_posts for insert
  with check (public.is_dept_member(department_id));

drop policy if exists "dept_posts_dept_update" on public.department_posts;
create policy "dept_posts_dept_update"
  on public.department_posts for update
  using (public.is_dept_member(department_id))
  with check (public.is_dept_member(department_id));

-- internal_notes: HANYA anggota bidang terkait & Admin (tidak terbuka untuk bidang lain atau publik!)
drop policy if exists "internal_notes_select" on public.internal_notes;
create policy "internal_notes_select"
  on public.internal_notes for select
  using (public.is_dept_member(department_id));

drop policy if exists "internal_notes_insert" on public.internal_notes;
create policy "internal_notes_insert"
  on public.internal_notes for insert
  with check (public.is_dept_member(department_id));

drop policy if exists "internal_notes_update" on public.internal_notes;
create policy "internal_notes_update"
  on public.internal_notes for update
  using (public.is_dept_member(department_id))
  with check (public.is_dept_member(department_id));

-- work_programs
drop policy if exists "work_programs_select" on public.work_programs;
create policy "work_programs_select"
  on public.work_programs for select
  using (
    (publish_status = 'published' and archived_at is null)
    or public.is_approved_active()
  );

drop policy if exists "work_programs_insert" on public.work_programs;
create policy "work_programs_insert"
  on public.work_programs for insert
  with check (public.is_dept_member(department_id));

drop policy if exists "work_programs_update" on public.work_programs;
create policy "work_programs_update"
  on public.work_programs for update
  using (public.is_dept_member(department_id))
  with check (public.is_dept_member(department_id));

-- events & kepanitiaan
drop policy if exists "events_select_approved" on public.events;
create policy "events_select_approved"
  on public.events for select
  using (public.is_approved_active());

drop policy if exists "events_insert_admin" on public.events;
create policy "events_insert_admin"
  on public.events for insert
  with check (public.is_admin());

drop policy if exists "events_update_manager" on public.events;
create policy "events_update_manager"
  on public.events for update
  using (public.is_event_manager(id))
  with check (public.is_event_manager(id));

drop policy if exists "event_divisions_select" on public.event_divisions;
create policy "event_divisions_select"
  on public.event_divisions for select
  using (public.is_approved_active());

drop policy if exists "event_divisions_manage" on public.event_divisions;
create policy "event_divisions_manage"
  on public.event_divisions for all
  using (public.is_event_manager(event_id))
  with check (public.is_event_manager(event_id));

drop policy if exists "event_members_select" on public.event_members;
create policy "event_members_select"
  on public.event_members for select
  using (public.is_approved_active());

drop policy if exists "event_members_manage" on public.event_members;
create policy "event_members_manage"
  on public.event_members for all
  using (public.is_event_manager(event_id))
  with check (public.is_event_manager(event_id));

drop policy if exists "event_staff_select" on public.event_staff;
create policy "event_staff_select"
  on public.event_staff for select
  using (public.is_approved_active());

drop policy if exists "event_participants_select" on public.event_participants;
create policy "event_participants_select"
  on public.event_participants for select
  using (public.is_approved_active());

drop policy if exists "event_participants_delete" on public.event_participants;
create policy "event_participants_delete"
  on public.event_participants for delete
  using (public.is_event_manager(event_id));

-- ----------------------------------------------------------------------------
-- 6. GRANT EKSPLISIT POSTGRESQL
-- ----------------------------------------------------------------------------

grant select on public.department_posts, public.work_programs to anon, authenticated;
grant select on public.public_department_members to anon, authenticated;
grant insert, update on public.department_posts, public.work_programs to authenticated;
grant select, insert, update on public.internal_notes to authenticated;
grant select, insert, update on public.events to authenticated;
grant select, insert, update, delete on public.event_divisions, public.event_members to authenticated;
grant select on public.event_staff to authenticated;
grant select, insert, delete on public.event_participants to authenticated;

grant execute on function public.is_dept_member(uuid, uuid) to authenticated;
grant execute on function public.is_dept_coordinator(uuid, uuid) to authenticated;
grant execute on function public.is_event_manager(uuid, uuid) to authenticated;
grant execute on function public.create_period(text, date, date, boolean) to authenticated;
grant execute on function public.set_active_period(uuid) to authenticated;
grant execute on function public.archive_period(uuid, boolean) to authenticated;
grant execute on function public.add_event_participants_bulk(uuid, text, uuid, uuid, text, uuid[]) to authenticated;
grant execute on function public.assign_event_staff(uuid, uuid) to authenticated;
grant execute on function public.remove_event_staff(uuid, uuid) to authenticated;
