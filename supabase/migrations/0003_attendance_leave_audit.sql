-- ============================================================================
-- HIMAMIA PORTAL — TAHAP 5
-- Migrasi 0003: Absensi GPS Mandiri, Absensi Staf, Izin & Sakit Privat,
--               Koreksi Admin, Finalisasi, Storage leave-proofs & Audit Log
-- ============================================================================
-- Jalankan di Supabase Dashboard -> SQL Editor setelah 0002_periods_departments_events.sql

-- ----------------------------------------------------------------------------
-- 1. TABEL ABSENSI & PENGAJUAN IZIN/SAKIT
-- ----------------------------------------------------------------------------

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('hadir', 'izin', 'sakit', 'tidak_hadir')),
  is_late boolean not null default false,
  method text not null check (
    method in ('self_gps', 'staff_manual', 'leave_approved', 'system_close', 'admin_correction')
  ),
  server_recorded_at timestamptz not null default now(),
  user_latitude numeric(10, 7),
  user_longitude numeric(10, 7),
  distance_meters numeric(10, 2),
  accuracy_meters numeric(10, 2),
  recorded_by uuid references public.profiles (id) on delete set null,
  staff_latitude numeric(10, 7),
  staff_longitude numeric(10, 7),
  staff_distance_meters numeric(10, 2),
  staff_accuracy_meters numeric(10, 2),
  is_active_record boolean not null default true,
  correction_reason text,
  corrected_by uuid references public.profiles (id) on delete set null,
  corrected_at timestamptz,
  created_at timestamptz not null default now()
);

-- Mencegah 2 absensi aktif untuk pengguna & kegiatan yang sama
create unique index if not exists idx_attendance_unique_active
  on public.attendance (event_id, user_id)
  where is_active_record = true;

create index if not exists idx_attendance_event_user
  on public.attendance (event_id, user_id, is_active_record);

create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  request_type text not null check (request_type in ('izin', 'sakit')),
  reason text not null,
  evidence_path text,
  status text not null default 'menunggu'
    check (status in ('menunggu', 'disetujui', 'ditolak')),
  submitted_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  decision_note text
);

create index if not exists idx_leave_requests_lookup
  on public.leave_requests (event_id, user_id, status);

-- ----------------------------------------------------------------------------
-- 2. FUNGSI GEOGRAFIS (HAVERSINE) & HELPER STAF / KOORDINATOR
-- ----------------------------------------------------------------------------

create or replace function public.haversine_meters(
  p_lat1 numeric,
  p_lon1 numeric,
  p_lat2 numeric,
  p_lon2 numeric
)
returns numeric
language plpgsql
immutable
as $$
declare
  v_r constant double precision := 6371000.0;
  v_phi1 double precision := radians(p_lat1::double precision);
  v_phi2 double precision := radians(p_lat2::double precision);
  v_dphi double precision := radians((p_lat2 - p_lat1)::double precision);
  v_dlam double precision := radians((p_lon2 - p_lon1)::double precision);
  v_a double precision;
  v_c double precision;
begin
  v_a := sin(v_dphi / 2.0) * sin(v_dphi / 2.0)
       + cos(v_phi1) * cos(v_phi2) * sin(v_dlam / 2.0) * sin(v_dlam / 2.0);
  v_c := 2.0 * atan2(sqrt(v_a), sqrt(greatest(0.0, 1.0 - v_a)));
  return round((v_r * v_c)::numeric, 2);
end;
$$;

create or replace function public.is_event_staff(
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
      from public.event_staff es
      join public.profiles p on p.id = es.user_id
      where es.event_id = p_event_id
        and es.user_id = p_user_id
        and p.account_status = 'approved'
        and p.is_active = true
    );
$$;

-- Cek apakah caller adalah Koordinator Bidang bagi pemohon izin pada periode kegiatan tsb
create or replace function public.can_decide_leave(
  p_requester_id uuid,
  p_event_id uuid,
  p_decider_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin(p_decider_id)
    or exists (
      select 1
      from public.events ev
      join public.memberships m
        on m.user_id = p_requester_id
       and m.period_id = ev.period_id
       and m.is_active = true
      where ev.id = p_event_id
        and m.department_id is not null
        and public.is_dept_coordinator(m.department_id, p_decider_id)
    );
$$;

-- ----------------------------------------------------------------------------
-- 3. TRIGGER AUDIT LOG UNTUK ATTENDANCE & LEAVE_REQUESTS
-- ----------------------------------------------------------------------------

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
  v_reason text;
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
  elsif tg_table_name in ('attendance', 'leave_requests') then
    v_event_id := nullif(coalesce(v_after ->> 'event_id', v_before ->> 'event_id'), '')::uuid;
    select period_id into v_period_id from public.events where id = v_event_id;
    v_reason := coalesce(
      v_after ->> 'correction_reason',
      v_after ->> 'decision_note',
      v_after ->> 'reason'
    );
  end if;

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
    tg_op,
    tg_table_name,
    v_record_id,
    v_before,
    v_after,
    v_reason,
    v_period_id,
    v_event_id
  );

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_audit_attendance on public.attendance;
create trigger trg_audit_attendance
  after insert or update or delete on public.attendance
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_leave_requests on public.leave_requests;
create trigger trg_audit_leave_requests
  after insert or update or delete on public.leave_requests
  for each row execute function public.generic_audit_trigger();

-- ----------------------------------------------------------------------------
-- 4. RPC ABSENSI GPS, STAF, IZIN/SAKIT, KOREKSI & FINALISASI
-- ----------------------------------------------------------------------------

create or replace function public.update_event_attendance_settings(
  p_event_id uuid,
  p_latitude numeric,
  p_longitude numeric,
  p_radius_meters integer,
  p_max_accuracy_meters integer,
  p_open_at timestamptz,
  p_late_after_at timestamptz,
  p_close_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_event_manager(p_event_id) then
    raise exception 'Anda tidak memiliki izin mengatur absensi kegiatan ini.';
  end if;
  if p_radius_meters <= 0 or p_max_accuracy_meters <= 0 then
    raise exception 'Radius dan batas akurasi harus lebih dari 0 meter.';
  end if;
  if p_open_at is not null and p_close_at is not null and p_close_at <= p_open_at then
    raise exception 'Jam tutup absensi harus setelah jam buka.';
  end if;

  update public.events
  set latitude = p_latitude,
      longitude = p_longitude,
      radius_meters = p_radius_meters,
      max_accuracy_meters = p_max_accuracy_meters,
      attendance_open_at = p_open_at,
      late_after_at = p_late_after_at,
      attendance_close_at = p_close_at,
      updated_by = auth.uid(),
      updated_at = now()
  where id = p_event_id;
end;
$$;

create or replace function public.submit_self_attendance(
  p_event_id uuid,
  p_latitude numeric,
  p_longitude numeric,
  p_accuracy_meters numeric
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_ev public.events%rowtype;
  v_now timestamptz := now();
  v_dist numeric;
  v_is_late boolean := false;
  v_att_id uuid;
begin
  if v_uid is null or not public.is_approved_active(v_uid) then
    raise exception 'Akun Anda belum aktif atau belum disetujui admin.';
  end if;

  select * into v_ev from public.events where id = p_event_id and archived_at is null;
  if v_ev.id is null then
    raise exception 'Kegiatan tidak ditemukan atau sudah diarsipkan.';
  end if;

  if not exists (
    select 1 from public.event_participants ep
    where ep.event_id = p_event_id and ep.user_id = v_uid
  ) then
    raise exception 'Anda tidak terdaftar sebagai peserta wajib pada kegiatan ini.';
  end if;

  if exists (
    select 1 from public.attendance a
    where a.event_id = p_event_id and a.user_id = v_uid and a.is_active_record = true
  ) then
    raise exception 'Anda sudah memiliki catatan absensi aktif untuk kegiatan ini.';
  end if;

  if v_ev.latitude is null or v_ev.longitude is null then
    raise exception 'Titik koordinat lokasi kegiatan belum diatur oleh admin.';
  end if;

  if v_ev.attendance_open_at is null or v_ev.attendance_close_at is null then
    raise exception 'Jadwal buka/tutup absensi belum diatur oleh admin.';
  end if;

  if v_now < v_ev.attendance_open_at then
    raise exception 'Absensi untuk kegiatan ini belum dibuka.';
  end if;

  if v_now > v_ev.attendance_close_at then
    raise exception 'Waktu absensi telah ditutup. Hubungi admin jika memerlukan koreksi.';
  end if;

  if p_accuracy_meters is null or p_accuracy_meters > v_ev.max_accuracy_meters then
    raise exception 'Akurasi GPS (% m) melebihi batas maksimal (% m). Silakan pindah ke area terbuka lalu periksa ulang lokasi.',
      round(coalesce(p_accuracy_meters, 9999), 0), v_ev.max_accuracy_meters;
  end if;

  v_dist := public.haversine_meters(p_latitude, p_longitude, v_ev.latitude, v_ev.longitude);
  if v_dist > v_ev.radius_meters then
    raise exception 'Lokasi Anda berjarak % meter dari titik kegiatan (batas radius % meter).',
      round(v_dist, 1), v_ev.radius_meters;
  end if;

  if v_ev.late_after_at is not null and v_now > v_ev.late_after_at then
    v_is_late := true;
  end if;

  insert into public.attendance (
    event_id,
    user_id,
    status,
    is_late,
    method,
    server_recorded_at,
    user_latitude,
    user_longitude,
    distance_meters,
    accuracy_meters,
    recorded_by,
    is_active_record
  ) values (
    p_event_id,
    v_uid,
    'hadir',
    v_is_late,
    'self_gps',
    v_now,
    p_latitude,
    p_longitude,
    v_dist,
    round(p_accuracy_meters, 2),
    v_uid,
    true
  )
  returning id into v_att_id;

  return jsonb_build_object(
    'id', v_att_id,
    'status', 'hadir',
    'is_late', v_is_late,
    'distance_meters', v_dist,
    'server_recorded_at', v_now
  );
end;
$$;

create or replace function public.submit_staff_attendance(
  p_event_id uuid,
  p_target_user_id uuid,
  p_staff_latitude numeric,
  p_staff_longitude numeric,
  p_staff_accuracy numeric,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_staff_id uuid := auth.uid();
  v_ev public.events%rowtype;
  v_now timestamptz := now();
  v_staff_dist numeric;
  v_is_late boolean := false;
  v_att_id uuid;
begin
  if v_staff_id is null or not public.is_event_staff(p_event_id, v_staff_id) then
    raise exception 'Anda tidak ditugaskan sebagai staf absensi pada kegiatan ini.';
  end if;

  select * into v_ev from public.events where id = p_event_id and archived_at is null;
  if v_ev.id is null then
    raise exception 'Kegiatan tidak ditemukan.';
  end if;

  if not exists (
    select 1 from public.event_participants ep
    where ep.event_id = p_event_id and ep.user_id = p_target_user_id
  ) then
    raise exception 'Pengurus yang dipilih tidak terdaftar sebagai peserta wajib kegiatan ini.';
  end if;

  if exists (
    select 1 from public.attendance a
    where a.event_id = p_event_id and a.user_id = p_target_user_id and a.is_active_record = true
  ) then
    raise exception 'Peserta ini sudah memiliki catatan absensi aktif.';
  end if;

  if v_ev.latitude is null or v_ev.longitude is null
     or v_ev.attendance_open_at is null or v_ev.attendance_close_at is null then
    raise exception 'Pengaturan lokasi dan jam absensi kegiatan belum lengkap.';
  end if;

  if v_now < v_ev.attendance_open_at or v_now > v_ev.attendance_close_at then
    raise exception 'Pencatatan staf hanya dapat dilakukan saat jam absensi dibuka.';
  end if;

  if p_staff_accuracy is null or p_staff_accuracy > v_ev.max_accuracy_meters then
    raise exception 'Akurasi GPS staf (% m) melebihi batas maksimal (% m).',
      round(coalesce(p_staff_accuracy, 9999), 0), v_ev.max_accuracy_meters;
  end if;

  v_staff_dist := public.haversine_meters(p_staff_latitude, p_staff_longitude, v_ev.latitude, v_ev.longitude);
  if v_staff_dist > v_ev.radius_meters then
    raise exception 'Lokasi staf berada % meter di luar radius kegiatan (% m).',
      round(v_staff_dist, 1), v_ev.radius_meters;
  end if;

  if v_ev.late_after_at is not null and v_now > v_ev.late_after_at then
    v_is_late := true;
  end if;

  insert into public.attendance (
    event_id,
    user_id,
    status,
    is_late,
    method,
    server_recorded_at,
    recorded_by,
    staff_latitude,
    staff_longitude,
    staff_distance_meters,
    staff_accuracy_meters,
    correction_reason,
    is_active_record
  ) values (
    p_event_id,
    p_target_user_id,
    'hadir',
    v_is_late,
    'staff_manual',
    v_now,
    v_staff_id,
    p_staff_latitude,
    p_staff_longitude,
    v_staff_dist,
    round(p_staff_accuracy, 2),
    nullif(btrim(coalesce(p_note, '')), ''),
    true
  )
  returning id into v_att_id;

  return jsonb_build_object(
    'id', v_att_id,
    'status', 'hadir',
    'is_late', v_is_late,
    'staff_distance_meters', v_staff_dist,
    'server_recorded_at', v_now
  );
end;
$$;

create or replace function public.decide_leave_request(
  p_request_id uuid,
  p_decision text,
  p_decision_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.leave_requests%rowtype;
  v_now timestamptz := now();
begin
  if p_decision not in ('disetujui', 'ditolak') then
    raise exception 'Keputusan tidak valid.';
  end if;

  select * into v_req from public.leave_requests where id = p_request_id;
  if v_req.id is null then
    raise exception 'Pengajuan izin/sakit tidak ditemukan.';
  end if;

  if not public.can_decide_leave(v_req.user_id, v_req.event_id, auth.uid()) then
    raise exception 'Hanya Koordinator Bidang pemohon atau Admin yang dapat memproses pengajuan ini.';
  end if;

  update public.leave_requests
  set status = p_decision,
      decided_by = auth.uid(),
      decided_at = v_now,
      decision_note = nullif(btrim(coalesce(p_decision_note, '')), '')
  where id = p_request_id;

  if p_decision = 'disetujui' then
    update public.attendance
    set is_active_record = false
    where event_id = v_req.event_id
      and user_id = v_req.user_id
      and is_active_record = true;

    insert into public.attendance (
      event_id,
      user_id,
      status,
      is_late,
      method,
      server_recorded_at,
      recorded_by,
      correction_reason,
      is_active_record
    ) values (
      v_req.event_id,
      v_req.user_id,
      v_req.request_type,
      false,
      'leave_approved',
      v_now,
      auth.uid(),
      coalesce(nullif(btrim(coalesce(p_decision_note, '')), ''), 'Pengajuan ' || v_req.request_type || ' disetujui'),
      true
    );
  end if;
end;
$$;

create or replace function public.admin_correct_attendance(
  p_event_id uuid,
  p_target_user_id uuid,
  p_new_status text,
  p_is_late boolean,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat melakukan koreksi absensi.';
  end if;
  if p_new_status not in ('hadir', 'izin', 'sakit', 'tidak_hadir') then
    raise exception 'Status absensi tidak valid.';
  end if;
  if btrim(coalesce(p_reason, '')) = '' then
    raise exception 'Alasan koreksi wajib diisi demi jejak audit.';
  end if;

  update public.attendance
  set is_active_record = false
  where event_id = p_event_id
    and user_id = p_target_user_id
    and is_active_record = true;

  insert into public.attendance (
    event_id,
    user_id,
    status,
    is_late,
    method,
    server_recorded_at,
    recorded_by,
    correction_reason,
    corrected_by,
    corrected_at,
    is_active_record
  ) values (
    p_event_id,
    p_target_user_id,
    p_new_status,
    case when p_new_status = 'hadir' then coalesce(p_is_late, false) else false end,
    'admin_correction',
    v_now,
    auth.uid(),
    btrim(p_reason),
    auth.uid(),
    v_now,
    true
  );
end;
$$;

create or replace function public.finalize_event_attendance(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ev public.events%rowtype;
  v_absent_count integer := 0;
  v_pending_leaves integer := 0;
begin
  if not public.is_event_manager(p_event_id) then
    raise exception 'Anda tidak memiliki izin memfinalisasi absensi kegiatan ini.';
  end if;

  select * into v_ev from public.events where id = p_event_id;
  if v_ev.id is null then
    raise exception 'Kegiatan tidak ditemukan.';
  end if;
  if v_ev.attendance_close_at is null or now() <= v_ev.attendance_close_at then
    raise exception 'Finalisasi hanya dapat dijalankan setelah jam tutup absensi berakhir.';
  end if;

  insert into public.attendance (
    event_id,
    user_id,
    status,
    is_late,
    method,
    server_recorded_at,
    recorded_by,
    is_active_record
  )
  select
    p_event_id,
    ep.user_id,
    'tidak_hadir',
    false,
    'system_close',
    now(),
    auth.uid(),
    true
  from public.event_participants ep
  where ep.event_id = p_event_id
    and not exists (
      select 1 from public.attendance a
      where a.event_id = p_event_id and a.user_id = ep.user_id and a.is_active_record = true
    )
    and not exists (
      select 1 from public.leave_requests lr
      where lr.event_id = p_event_id and lr.user_id = ep.user_id and lr.status = 'menunggu'
    );

  get diagnostics v_absent_count = row_count;

  select count(*) into v_pending_leaves
  from public.leave_requests lr
  where lr.event_id = p_event_id and lr.status = 'menunggu';

  return jsonb_build_object(
    'finalized_absent', v_absent_count,
    'pending_leaves', v_pending_leaves
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) & GRANT
-- ----------------------------------------------------------------------------

alter table public.attendance enable row level security;
alter table public.leave_requests enable row level security;

drop policy if exists "attendance_select" on public.attendance;
create policy "attendance_select"
  on public.attendance for select
  using (
    user_id = auth.uid()
    or public.is_admin()
    or public.is_event_staff(event_id)
    or public.can_decide_leave(user_id, event_id)
  );

drop policy if exists "leave_requests_select" on public.leave_requests;
create policy "leave_requests_select"
  on public.leave_requests for select
  using (
    user_id = auth.uid()
    or public.can_decide_leave(user_id, event_id)
  );

drop policy if exists "leave_requests_insert_own" on public.leave_requests;
create policy "leave_requests_insert_own"
  on public.leave_requests for insert
  with check (
    user_id = auth.uid()
    and public.is_approved_active(auth.uid())
    and status = 'menunggu'
    and decided_by is null
  );

grant select on public.attendance to authenticated;
grant select, insert on public.leave_requests to authenticated;

grant execute on function public.haversine_meters(numeric, numeric, numeric, numeric) to authenticated;
grant execute on function public.is_event_staff(uuid, uuid) to authenticated;
grant execute on function public.can_decide_leave(uuid, uuid, uuid) to authenticated;
grant execute on function public.update_event_attendance_settings(uuid, numeric, numeric, integer, integer, timestamptz, timestamptz, timestamptz) to authenticated;
grant execute on function public.submit_self_attendance(uuid, numeric, numeric, numeric) to authenticated;
grant execute on function public.submit_staff_attendance(uuid, uuid, numeric, numeric, numeric, text) to authenticated;
grant execute on function public.decide_leave_request(uuid, text, text) to authenticated;
grant execute on function public.admin_correct_attendance(uuid, uuid, text, boolean, text) to authenticated;
grant execute on function public.finalize_event_attendance(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. SUPABASE STORAGE BUCKET PRIVAT: leave-proofs
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('leave-proofs', 'leave-proofs', false)
on conflict (id) do nothing;

drop policy if exists "leave_proofs_upload_own" on storage.objects;
create policy "leave_proofs_upload_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'leave-proofs'
    and public.is_approved_active(auth.uid())
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "leave_proofs_read_authorized" on storage.objects;
create policy "leave_proofs_read_authorized"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'leave-proofs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
      or exists (
        select 1
        from public.leave_requests lr
        where lr.evidence_path = name
          and public.can_decide_leave(lr.user_id, lr.event_id)
      )
    )
  );
