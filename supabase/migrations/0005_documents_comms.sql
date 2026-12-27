-- ============================================================================
-- HIMAMIA PORTAL — TAHAP 7
-- Migrasi 0005: Administrasi Sekretaris, Arsip Dokumen & Storage Privat,
--               Pengumuman (Publik & Internal Bertarget), dan Notifikasi In-App
-- ============================================================================
-- Jalankan di Supabase Dashboard -> SQL Editor setelah 0004_finance.sql

-- ----------------------------------------------------------------------------
-- 1. TABEL DOKUMEN, PENGUMUMAN & NOTIFIKASI
-- ----------------------------------------------------------------------------

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.periods (id) on delete restrict,
  event_id uuid references public.events (id) on delete set null,
  doc_type text not null check (
    doc_type in ('surat_masuk', 'surat_keluar', 'notulensi', 'berita_acara', 'arsip_kegiatan')
  ),
  document_number text not null default '',
  document_date date not null default current_date,
  sender text not null default '',
  recipient text not null default '',
  subject text not null,
  category text not null default 'Umum',
  file_path text,
  file_name text,
  visibility text not null default 'internal' check (visibility in ('internal', 'public')),
  uploaded_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_documents_lookup
  on public.documents (period_id, doc_type, document_date desc);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.periods (id) on delete restrict,
  department_id uuid references public.departments (id) on delete set null,
  event_id uuid references public.events (id) on delete set null,
  target_user_id uuid references public.profiles (id) on delete set null,
  target_scope text not null default 'all' check (
    target_scope in ('all', 'department', 'event_committee', 'user')
  ),
  visibility text not null default 'internal' check (visibility in ('internal', 'public')),
  title text not null,
  content text not null,
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz default now(),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_announcements_lookup
  on public.announcements (period_id, visibility, status, published_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  notif_type text not null,
  title text not null,
  message text not null,
  link_path text not null default '/dashboard',
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_read
  on public.notifications (user_id, is_read, created_at desc);

-- ----------------------------------------------------------------------------
-- 2. HELPER HAK AKSES SEKRETARIS & TARGET PENGUMUMAN
-- ----------------------------------------------------------------------------

create or replace function public.is_secretary_manager(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin(p_user_id)
    or public.has_role('secretary', p_user_id);
$$;

create or replace function public.can_view_announcement(
  p_row public.announcements,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    (p_row.visibility = 'public' and p_row.status = 'published')
    or (
      public.is_approved_active(p_user_id)
      and (
        public.is_admin(p_user_id)
        or (
          p_row.status = 'published'
          and (
            p_row.target_scope = 'all'
            or (p_row.target_scope = 'user' and p_row.target_user_id = p_user_id)
            or (p_row.target_scope = 'department' and p_row.department_id is not null and public.is_dept_member(p_row.department_id, p_user_id))
            or (p_row.target_scope = 'event_committee' and p_row.event_id is not null and exists (
              select 1 from public.event_members em where em.event_id = p_row.event_id and em.user_id = p_user_id
            ))
          )
        )
      )
    );
$$;

-- ----------------------------------------------------------------------------
-- 3. TRIGGER AUDIT LOG & NOTIFIKASI OTOMATIS IN-APP
-- ----------------------------------------------------------------------------

drop trigger if exists trg_audit_documents on public.documents;
create trigger trg_audit_documents
  after insert or update or delete on public.documents
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_announcements on public.announcements;
create trigger trg_audit_announcements
  after insert or update or delete on public.announcements
  for each row execute function public.generic_audit_trigger();

create or replace function public.notify_user(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_message text,
  p_link_path text default '/dashboard'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then return; end if;
  insert into public.notifications (user_id, notif_type, title, message, link_path)
  values (p_user_id, p_type, p_title, p_message, p_link_path);
end;
$$;

-- 1) Akun disetujui
create or replace function public.trg_notify_account_approved()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.account_status <> 'approved' and new.account_status = 'approved' then
    perform public.notify_user(
      new.id,
      'account_approved',
      'Akun Anda Disetujui',
      'Selamat bergabung! Akun pengurus Anda telah disetujui admin dan siap digunakan.',
      '/dashboard'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_account_approved on public.profiles;
create trigger trg_notify_account_approved
  after update on public.profiles
  for each row execute function public.trg_notify_account_approved();

-- 2) Pengajuan izin diproses
create or replace function public.trg_notify_leave_decided()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ev_name text;
begin
  if old.status = 'menunggu' and new.status in ('disetujui', 'ditolak') then
    select name into v_ev_name from public.events where id = new.event_id;
    perform public.notify_user(
      new.user_id,
      'leave_decided',
      'Pengajuan ' || initcap(new.request_type) || ' ' || initcap(new.status),
      'Pengajuan ' || new.request_type || ' Anda untuk kegiatan "' || coalesce(v_ev_name, 'Kegiatan') || '" telah ' || new.status || '.',
      '/absensi/izin'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_leave_decided on public.leave_requests;
create trigger trg_notify_leave_decided
  after update on public.leave_requests
  for each row execute function public.trg_notify_leave_decided();

-- 3) Tagihan baru
create or replace function public.trg_notify_bill_item()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
begin
  select title into v_title from public.bills where id = new.bill_id;
  perform public.notify_user(
    new.user_id,
    'bill_created',
    'Tagihan Kas Baru',
    'Terdapat tagihan "' || coalesce(v_title, 'Kas') || '" sebesar Rp' || to_char(new.amount_due, 'FM999G999G999') || '.',
    '/keuangan/tagihan'
  );
  return new;
end;
$$;

drop trigger if exists trg_notify_bill_item on public.bill_items;
create trigger trg_notify_bill_item
  after insert on public.bill_items
  for each row execute function public.trg_notify_bill_item();

-- 4) Pembayaran dicatat
create or replace function public.trg_notify_payment_recorded()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
begin
  select user_id into v_uid from public.bill_items where id = new.bill_item_id;
  perform public.notify_user(
    v_uid,
    'payment_recorded',
    'Pembayaran Kas Dicatat',
    'Pembayaran sebesar Rp' || to_char(new.amount, 'FM999G999G999') || ' telah dicatat oleh bendahara.',
    '/keuangan/tagihan'
  );
  return new;
end;
$$;

drop trigger if exists trg_notify_payment_recorded on public.payments;
create trigger trg_notify_payment_recorded
  after insert on public.payments
  for each row execute function public.trg_notify_payment_recorded();

-- 5) Penugasan kegiatan (panitia / staf) & kegiatan baru
create or replace function public.trg_notify_event_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ev_name text;
begin
  select name into v_ev_name from public.events where id = new.event_id;
  if tg_table_name = 'event_staff' then
    perform public.notify_user(
      new.user_id,
      'event_staff_assigned',
      'Penugasan Staf Absensi',
      'Anda ditunjuk sebagai Staf Absensi pada kegiatan "' || coalesce(v_ev_name, 'Kegiatan') || '".',
      '/absensi/kegiatan/' || new.event_id::text
    );
  elsif tg_table_name = 'event_members' then
    perform public.notify_user(
      new.user_id,
      'event_committee_assigned',
      'Penugasan Panitia Kegiatan',
      'Anda ditambahkan ke kepanitiaan kegiatan "' || coalesce(v_ev_name, 'Kegiatan') || '".',
      '/kegiatan/' || new.event_id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_event_staff on public.event_staff;
create trigger trg_notify_event_staff
  after insert on public.event_staff
  for each row execute function public.trg_notify_event_assignment();

drop trigger if exists trg_notify_event_member on public.event_members;
create trigger trg_notify_event_member
  after insert on public.event_members
  for each row execute function public.trg_notify_event_assignment();

-- 6) Pengumuman baru diterbitkan -> kirim notifikasi ke target
create or replace function public.trg_notify_announcement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    if new.target_scope = 'all' then
      insert into public.notifications (user_id, notif_type, title, message, link_path)
      select p.id, 'announcement', 'Pengumuman: ' || new.title, left(new.content, 120), '/pengumuman-internal'
      from public.profiles p
      where p.account_status = 'approved' and p.is_active = true;
    elsif new.target_scope = 'user' and new.target_user_id is not null then
      perform public.notify_user(new.target_user_id, 'announcement', 'Pengumuman: ' || new.title, left(new.content, 120), '/pengumuman-internal');
    elsif new.target_scope = 'department' and new.department_id is not null then
      insert into public.notifications (user_id, notif_type, title, message, link_path)
      select distinct m.user_id, 'announcement', 'Pengumuman: ' || new.title, left(new.content, 120), '/pengumuman-internal'
      from public.memberships m
      where m.department_id = new.department_id and m.period_id = new.period_id and m.is_active = true;
    elsif new.target_scope = 'event_committee' and new.event_id is not null then
      insert into public.notifications (user_id, notif_type, title, message, link_path)
      select distinct em.user_id, 'announcement', 'Pengumuman: ' || new.title, left(new.content, 120), '/pengumuman-internal'
      from public.event_members em
      where em.event_id = new.event_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_announcement on public.announcements;
create trigger trg_notify_announcement
  after insert or update on public.announcements
  for each row execute function public.trg_notify_announcement();

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) & STORAGE BUCKET
-- ----------------------------------------------------------------------------

alter table public.documents enable row level security;
alter table public.announcements enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "documents_read" on public.documents;
create policy "documents_read"
  on public.documents for select
  using (
    (visibility = 'public' and archived_at is null)
    or public.is_secretary_manager()
    or (public.is_approved_active() and archived_at is null and visibility = 'internal' and public.has_role('core_board'))
  );

drop policy if exists "documents_manage" on public.documents;
create policy "documents_manage"
  on public.documents for all
  using (public.is_secretary_manager())
  with check (public.is_secretary_manager());

drop policy if exists "announcements_select" on public.announcements;
create policy "announcements_select"
  on public.announcements for select
  using (public.can_view_announcement(announcements));

drop policy if exists "announcements_admin_manage" on public.announcements;
create policy "announcements_admin_manage"
  on public.announcements for all
  using (public.is_admin() or public.has_role('secretary'))
  with check (public.is_admin() or public.has_role('secretary'));

drop policy if exists "notifications_own_read" on public.notifications;
create policy "notifications_own_read"
  on public.notifications for select
  using (user_id = auth.uid());

drop policy if exists "notifications_own_update" on public.notifications;
create policy "notifications_own_update"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select on public.documents, public.announcements to anon, authenticated;
grant insert, update on public.documents, public.announcements to authenticated;
grant select, update on public.notifications to authenticated;
grant execute on function public.is_secretary_manager(uuid) to authenticated;

insert into storage.buckets (id, name, public)
values ('secretariat-docs', 'secretariat-docs', false)
on conflict (id) do nothing;

drop policy if exists "secretariat_docs_manage" on storage.objects;
create policy "secretariat_docs_manage"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'secretariat-docs' and public.is_secretary_manager());

drop policy if exists "secretariat_docs_read" on storage.objects;
create policy "secretariat_docs_read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'secretariat-docs'
    and (
      public.is_secretary_manager()
      or (public.is_approved_active() and public.has_role('core_board'))
      or exists (
        select 1 from public.documents d
        where d.file_path = name and d.visibility = 'public' and d.archived_at is null
      )
    )
  );
