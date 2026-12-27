-- ============================================================================
-- HIMAMIA PORTAL — TAHAP 8
-- Migrasi 0006: HIMAMIA Awards (Kategori, Nominasi, Voting 1 Suara,
--               Penilaian Pengurus Inti, Normalisasi 50:50, Publikasi Hasil,
--               dan Prestasi Organisasi Publik)
-- ============================================================================
-- Jalankan di Supabase Dashboard -> SQL Editor setelah 0005_documents_comms.sql

-- ----------------------------------------------------------------------------
-- 1. TABEL HIMAMIA AWARDS & PRESTASI ORGANISASI
-- ----------------------------------------------------------------------------

create table if not exists public.award_categories (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.periods (id) on delete restrict,
  name text not null,
  description text not null default '',
  eval_mode text not null default 'mixed'
    check (eval_mode in ('mixed', 'attendance_assisted')),
  vote_weight_pct numeric(5, 2) not null default 50 check (vote_weight_pct >= 0 and vote_weight_pct <= 100),
  board_weight_pct numeric(5, 2) not null default 50 check (board_weight_pct >= 0 and board_weight_pct <= 100),
  voting_open_at timestamptz,
  voting_close_at timestamptz,
  allow_all_voters boolean not null default true,
  is_published boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint award_weights_sum_100 check (vote_weight_pct + board_weight_pct = 100)
);

create table if not exists public.award_eligible_voters (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.award_categories (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  constraint award_eligible_voters_unique unique (category_id, user_id)
);

create table if not exists public.award_candidates (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.award_categories (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  nomination_note text not null default '',
  status text not null default 'approved'
    check (status in ('nominated', 'approved', 'rejected')),
  nominated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint award_candidates_unique unique (category_id, user_id)
);

create table if not exists public.award_votes (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.award_categories (id) on delete cascade,
  candidate_id uuid not null references public.award_candidates (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  voted_at timestamptz not null default now(),
  -- Maksimal 1 suara per pengguna per kategori
  constraint award_votes_one_per_user unique (category_id, voter_id)
);

create table if not exists public.award_scores (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.award_categories (id) on delete cascade,
  candidate_id uuid not null references public.award_candidates (id) on delete cascade,
  judge_id uuid not null references public.profiles (id) on delete cascade,
  raw_score numeric(5, 2) not null check (raw_score >= 0 and raw_score <= 100),
  note text not null default '',
  scored_at timestamptz not null default now(),
  constraint award_scores_unique_judge unique (category_id, candidate_id, judge_id)
);

create table if not exists public.award_results (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.award_categories (id) on delete cascade,
  candidate_id uuid not null references public.award_candidates (id) on delete cascade,
  rank_position integer not null check (rank_position in (1, 2, 3)),
  normalized_vote_score numeric(6, 2) not null default 0,
  normalized_board_score numeric(6, 2) not null default 0,
  final_score numeric(6, 2) not null default 0,
  is_approved boolean not null default false,
  is_published boolean not null default false,
  photo_url text,
  photo_consented boolean not null default false,
  description text not null default '',
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint award_results_unique_rank unique (category_id, rank_position)
);

create table if not exists public.organization_achievements (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.periods (id) on delete restrict,
  department_id uuid references public.departments (id) on delete set null,
  title text not null,
  recipient_name text not null,
  rank_label text not null default '',
  description text not null default '',
  achieved_date date,
  is_published boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- View publik aman untuk pemenang HIMAMIA Awards (TANPA suara individu atau nilai mentah)
create or replace view public.public_award_winners as
select
  ar.id,
  ac.period_id,
  per.name as period_name,
  ac.name as category_name,
  p.full_name as recipient_name,
  d.name as department_name,
  ar.rank_position,
  ar.description,
  case when ar.photo_consented then ar.photo_url else null end as photo_url
from public.award_results ar
join public.award_categories ac on ac.id = ar.category_id
join public.periods per on per.id = ac.period_id
join public.award_candidates cand on cand.id = ar.candidate_id
join public.profiles p on p.id = cand.user_id
left join public.memberships m on m.user_id = p.id and m.period_id = ac.period_id and m.is_active = true
left join public.departments d on d.id = m.department_id
where ar.is_published = true
  and ar.is_approved = true
  and ac.is_published = true;

-- ----------------------------------------------------------------------------
-- 2. HELPER & TRIGGER AUDIT / NOTIFIKASI VOTING
-- ----------------------------------------------------------------------------

create or replace function public.is_core_board(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin(p_user_id) or public.has_role('core_board', p_user_id);
$$;

drop trigger if exists trg_audit_award_categories on public.award_categories;
create trigger trg_audit_award_categories
  after insert or update or delete on public.award_categories
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_award_results on public.award_results;
create trigger trg_audit_award_results
  after insert or update or delete on public.award_results
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_org_achievements on public.organization_achievements;
create trigger trg_audit_org_achievements
  after insert or update or delete on public.organization_achievements
  for each row execute function public.generic_audit_trigger();

-- ----------------------------------------------------------------------------
-- 3. RPC VOTING, PENILAIAN INTI, PERHITUNGAN SKOR 50:50 & PUBLIKASI
-- ----------------------------------------------------------------------------

create or replace function public.cast_award_vote(
  p_category_id uuid,
  p_candidate_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cat public.award_categories%rowtype;
  v_now timestamptz := now();
begin
  if v_uid is null or not public.is_approved_active(v_uid) then
    raise exception 'Akun Anda belum aktif atau belum disetujui admin.';
  end if;

  select * into v_cat from public.award_categories where id = p_category_id;
  if v_cat.id is null then
    raise exception 'Kategori penghargaan tidak ditemukan.';
  end if;

  if v_cat.voting_open_at is null or v_cat.voting_close_at is null
     or v_now < v_cat.voting_open_at or v_now > v_cat.voting_close_at then
    raise exception 'Voting untuk kategori ini belum dibuka atau sudah ditutup.';
  end if;

  if not v_cat.allow_all_voters and not exists (
    select 1 from public.award_eligible_voters aev
    where aev.category_id = p_category_id and aev.user_id = v_uid
  ) then
    raise exception 'Anda tidak terdaftar sebagai pemilih untuk kategori ini.';
  end if;

  if not exists (
    select 1 from public.award_candidates cand
    where cand.id = p_candidate_id and cand.category_id = p_category_id and cand.status = 'approved'
  ) then
    raise exception 'Kandidat tidak valid atau belum ditetapkan.';
  end if;

  insert into public.award_votes (category_id, candidate_id, voter_id, voted_at)
  values (p_category_id, p_candidate_id, v_uid, v_now);
end;
$$;

create or replace function public.submit_board_score(
  p_category_id uuid,
  p_candidate_id uuid,
  p_raw_score numeric,
  p_note text default ''
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_core_board() then
    raise exception 'Hanya Pengurus Inti atau Admin yang dapat memberi nilai.';
  end if;
  if p_raw_score is null or p_raw_score < 0 or p_raw_score > 100 then
    raise exception 'Nilai harus berada pada rentang 0 sampai 100.';
  end if;

  insert into public.award_scores (category_id, candidate_id, judge_id, raw_score, note, scored_at)
  values (p_category_id, p_candidate_id, auth.uid(), p_raw_score, btrim(coalesce(p_note, '')), now())
  on conflict (category_id, candidate_id, judge_id) do update
    set raw_score = excluded.raw_score,
        note = excluded.note,
        scored_at = now();
end;
$$;

create or replace function public.calculate_award_results(p_category_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cat public.award_categories%rowtype;
  v_max_votes numeric := 0;
  v_rank integer := 0;
  v_row record;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat menghitung skor akhir.';
  end if;

  select * into v_cat from public.award_categories where id = p_category_id;
  if v_cat.id is null then
    raise exception 'Kategori tidak ditemukan.';
  end if;

  select coalesce(max(cnt), 0) into v_max_votes
  from (
    select count(*)::numeric as cnt
    from public.award_votes av
    where av.category_id = p_category_id
    group by av.candidate_id
  ) sub;

  delete from public.award_results where category_id = p_category_id;

  for v_row in
    with cand_stats as (
      select
        c.id as candidate_id,
        coalesce((select count(*)::numeric from public.award_votes av where av.candidate_id = c.id), 0) as vote_count,
        coalesce((select avg(sc.raw_score)::numeric from public.award_scores sc where sc.candidate_id = c.id), 0) as avg_board
      from public.award_candidates c
      where c.category_id = p_category_id and c.status = 'approved'
    ),
    scored as (
      select
        candidate_id,
        case when v_max_votes > 0 then round((vote_count / v_max_votes) * 100.0, 2) else 0 end as norm_vote,
        round(avg_board, 2) as norm_board
      from cand_stats
    )
    select
      candidate_id,
      norm_vote,
      norm_board,
      round(
        (v_cat.vote_weight_pct / 100.0) * norm_vote +
        (v_cat.board_weight_pct / 100.0) * norm_board,
        2
      ) as final_score
    from scored
    order by final_score desc, norm_board desc, norm_vote desc
    limit 3
  loop
    v_rank := v_rank + 1;
    insert into public.award_results (
      category_id, candidate_id, rank_position,
      normalized_vote_score, normalized_board_score, final_score,
      is_approved, is_published
    ) values (
      p_category_id, v_row.candidate_id, v_rank,
      v_row.norm_vote, v_row.norm_board, v_row.final_score,
      false, false
    );
  end loop;

  perform public.write_audit_log(
    'CALCULATE_AWARD_RESULTS',
    'award_results',
    p_category_id::text,
    null,
    jsonb_build_object('top_count', v_rank, 'vote_weight_pct', v_cat.vote_weight_pct, 'board_weight_pct', v_cat.board_weight_pct),
    'Perhitungan skor akhir HIMAMIA Awards',
    v_cat.period_id
  );

  return v_rank;
end;
$$;

create or replace function public.publish_award_results(
  p_category_id uuid,
  p_publish boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin atau Super Admin yang dapat menyetujui dan mempublikasikan pemenang.';
  end if;

  select period_id into v_period_id from public.award_categories where id = p_category_id;

  update public.award_categories
  set is_published = p_publish
  where id = p_category_id;

  update public.award_results
  set is_approved = true,
      is_published = p_publish,
      approved_by = auth.uid(),
      approved_at = now()
  where category_id = p_category_id;

  perform public.write_audit_log(
    case when p_publish then 'PUBLISH_AWARD_RESULTS' else 'UNPUBLISH_AWARD_RESULTS' end,
    'award_results',
    p_category_id::text,
    null,
    jsonb_build_object('is_published', p_publish),
    'Persetujuan dan publikasi pemenang HIMAMIA Awards',
    v_period_id
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) & GRANT
-- ----------------------------------------------------------------------------

alter table public.award_categories enable row level security;
alter table public.award_eligible_voters enable row level security;
alter table public.award_candidates enable row level security;
alter table public.award_votes enable row level security;
alter table public.award_scores enable row level security;
alter table public.award_results enable row level security;
alter table public.organization_achievements enable row level security;

drop policy if exists "award_categories_select" on public.award_categories;
create policy "award_categories_select"
  on public.award_categories for select
  using (is_published = true or public.is_approved_active());

drop policy if exists "award_categories_admin_manage" on public.award_categories;
create policy "award_categories_admin_manage"
  on public.award_categories for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "award_eligible_voters_select" on public.award_eligible_voters;
create policy "award_eligible_voters_select"
  on public.award_eligible_voters for select
  using (public.is_approved_active());

drop policy if exists "award_eligible_voters_admin" on public.award_eligible_voters;
create policy "award_eligible_voters_admin"
  on public.award_eligible_voters for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "award_candidates_select" on public.award_candidates;
create policy "award_candidates_select"
  on public.award_candidates for select
  using (public.is_approved_active());

drop policy if exists "award_candidates_insert" on public.award_candidates;
create policy "award_candidates_insert"
  on public.award_candidates for insert
  with check (public.is_approved_active());

drop policy if exists "award_candidates_admin_update" on public.award_candidates;
create policy "award_candidates_admin_update"
  on public.award_candidates for update
  using (public.is_admin())
  with check (public.is_admin());

-- Suara individu SANGAT PRIVAT: hanya pemilih melihat suaranya sendiri!
drop policy if exists "award_votes_own_read" on public.award_votes;
create policy "award_votes_own_read"
  on public.award_votes for select
  using (voter_id = auth.uid());

-- Nilai mentah hanya dibaca penilai sendiri atau Admin
drop policy if exists "award_scores_private_read" on public.award_scores;
create policy "award_scores_private_read"
  on public.award_scores for select
  using (judge_id = auth.uid() or public.is_admin());

-- Hasil akhir dibaca publik jika sudah dipublikasikan, atau pengurus aktif
drop policy if exists "award_results_select" on public.award_results;
create policy "award_results_select"
  on public.award_results for select
  using (is_published = true or public.is_approved_active());

drop policy if exists "org_achievements_select" on public.organization_achievements;
create policy "org_achievements_select"
  on public.organization_achievements for select
  using (is_published = true or public.is_approved_active());

drop policy if exists "org_achievements_admin_manage" on public.organization_achievements;
create policy "org_achievements_admin_manage"
  on public.organization_achievements for all
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.public_award_winners, public.award_categories, public.award_results, public.organization_achievements to anon, authenticated;
grant insert, update, delete on public.award_categories, public.award_eligible_voters, public.organization_achievements to authenticated;
grant select, insert, update on public.award_candidates to authenticated;
grant select on public.award_eligible_voters, public.award_votes, public.award_scores to authenticated;

grant execute on function public.is_core_board(uuid) to authenticated;
grant execute on function public.cast_award_vote(uuid, uuid) to authenticated;
grant execute on function public.submit_board_score(uuid, uuid, numeric, text) to authenticated;
grant execute on function public.calculate_award_results(uuid) to authenticated;
grant execute on function public.publish_award_results(uuid, boolean) to authenticated;
