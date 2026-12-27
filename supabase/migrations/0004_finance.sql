-- ============================================================================
-- HIMAMIA PORTAL — TAHAP 6
-- Migrasi 0004: Keuangan (Kas Utama, Kas Kegiatan, Transfer Antarkas,
--               Tagihan, Pembayaran Sebagian/Lunas, Transparansi Internal,
--               Storage Bukti Privat, Audit Log & RLS)
-- ============================================================================
-- Jalankan di Supabase Dashboard -> SQL Editor setelah 0003_attendance_leave_audit.sql

-- ----------------------------------------------------------------------------
-- 1. TABEL KEUANGAN
-- ----------------------------------------------------------------------------

create table if not exists public.cash_funds (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.periods (id) on delete restrict,
  event_id uuid references public.events (id) on delete restrict,
  fund_type text not null check (fund_type in ('main', 'event')),
  name text not null,
  is_archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint cash_funds_event_check check (
    (fund_type = 'main' and event_id is null) or
    (fund_type = 'event' and event_id is not null)
  )
);

-- Satu Kas Utama per periode, satu Kas Kegiatan per kegiatan
create unique index if not exists idx_cash_funds_main_period
  on public.cash_funds (period_id)
  where fund_type = 'main';

create unique index if not exists idx_cash_funds_event
  on public.cash_funds (event_id)
  where fund_type = 'event';

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  cash_fund_id uuid not null references public.cash_funds (id) on delete restrict,
  period_id uuid not null references public.periods (id) on delete restrict,
  event_id uuid references public.events (id) on delete set null,
  transaction_type text not null check (
    transaction_type in ('income', 'expense', 'transfer_in', 'transfer_out')
  ),
  category text not null,
  amount numeric(14, 2) not null check (amount > 0),
  transaction_date date not null default current_date,
  description text not null default '',
  receipt_path text,
  transfer_group_id uuid,
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  archive_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_transactions_lookup
  on public.transactions (period_id, cash_fund_id, transaction_date desc);

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  cash_fund_id uuid not null references public.cash_funds (id) on delete restrict,
  period_id uuid not null references public.periods (id) on delete restrict,
  event_id uuid references public.events (id) on delete set null,
  title text not null,
  description text not null default '',
  due_date date,
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.bill_items (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount_due numeric(14, 2) not null check (amount_due > 0),
  amount_paid numeric(14, 2) not null default 0 check (amount_paid >= 0 and amount_paid <= amount_due),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'partial', 'paid')),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bill_items_unique_user unique (bill_id, user_id)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  bill_item_id uuid not null references public.bill_items (id) on delete cascade,
  transaction_id uuid not null unique references public.transactions (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  payment_date date not null default current_date,
  method text not null default 'Tunai / Transfer',
  proof_path text,
  note text,
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Seed Kas Utama untuk periode aktif yang sudah ada
insert into public.cash_funds (period_id, fund_type, name)
select id, 'main', 'Kas Utama HIMAMIA (' || name || ')'
from public.periods
where is_archived = false
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- 2. HELPER HAK AKSES BENDAHARA & AUDIT LOG
-- ----------------------------------------------------------------------------

create or replace function public.is_finance_manager(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin(p_user_id)
    or public.has_role('treasurer', p_user_id);
$$;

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

  if tg_table_name in (
    'department_posts', 'internal_notes', 'work_programs', 'events',
    'cash_funds', 'transactions', 'bills'
  ) then
    v_period_id := nullif(coalesce(v_after ->> 'period_id', v_before ->> 'period_id'), '')::uuid;
  end if;

  if tg_table_name = 'events' then
    v_event_id := v_record_id::uuid;
  elsif tg_table_name in ('attendance', 'leave_requests', 'cash_funds', 'transactions', 'bills') then
    v_event_id := nullif(coalesce(v_after ->> 'event_id', v_before ->> 'event_id'), '')::uuid;
    if v_period_id is null and v_event_id is not null then
      select period_id into v_period_id from public.events where id = v_event_id;
    end if;
    v_reason := coalesce(
      v_after ->> 'archive_reason',
      v_after ->> 'correction_reason',
      v_after ->> 'decision_note',
      v_after ->> 'reason'
    );
  elsif tg_table_name = 'payments' then
    v_reason := coalesce(v_after ->> 'note', v_before ->> 'note');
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

drop trigger if exists trg_audit_cash_funds on public.cash_funds;
create trigger trg_audit_cash_funds
  after insert or update or delete on public.cash_funds
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_transactions on public.transactions;
create trigger trg_audit_transactions
  after insert or update or delete on public.transactions
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_bills on public.bills;
create trigger trg_audit_bills
  after insert or update or delete on public.bills
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_bill_items on public.bill_items;
create trigger trg_audit_bill_items
  after insert or update or delete on public.bill_items
  for each row execute function public.generic_audit_trigger();

drop trigger if exists trg_audit_payments on public.payments;
create trigger trg_audit_payments
  after insert or update or delete on public.payments
  for each row execute function public.generic_audit_trigger();

-- ----------------------------------------------------------------------------
-- 3. RPC KEUANGAN (KAS, TRANSAKSI, TRANSFER ANTARKAS, TAGIHAN & PEMBAYARAN)
-- ----------------------------------------------------------------------------

create or replace function public.ensure_main_cash_fund(p_period_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_period_name text;
begin
  if not public.is_finance_manager() then
    raise exception 'Hanya Bendahara atau Admin yang dapat mengelola kas.';
  end if;

  select id into v_id
  from public.cash_funds
  where period_id = p_period_id and fund_type = 'main';

  if v_id is not null then
    return v_id;
  end if;

  select name into v_period_name from public.periods where id = p_period_id;
  if v_period_name is null then
    raise exception 'Periode tidak ditemukan.';
  end if;

  insert into public.cash_funds (period_id, fund_type, name, created_by)
  values (p_period_id, 'main', 'Kas Utama HIMAMIA (' || v_period_name || ')', auth.uid())
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.create_event_cash_fund(
  p_event_id uuid,
  p_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ev public.events%rowtype;
  v_id uuid;
begin
  if not public.is_finance_manager() then
    raise exception 'Hanya Bendahara atau Admin yang dapat membuat kas kegiatan.';
  end if;

  select * into v_ev from public.events where id = p_event_id;
  if v_ev.id is null then
    raise exception 'Kegiatan tidak ditemukan.';
  end if;

  select id into v_id from public.cash_funds where event_id = p_event_id and fund_type = 'event';
  if v_id is not null then
    return v_id;
  end if;

  insert into public.cash_funds (period_id, event_id, fund_type, name, created_by)
  values (
    v_ev.period_id,
    p_event_id,
    'event',
    coalesce(nullif(btrim(coalesce(p_name, '')), ''), 'Kas ' || v_ev.name),
    auth.uid()
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.record_transaction(
  p_cash_fund_id uuid,
  p_transaction_type text,
  p_category text,
  p_amount numeric,
  p_transaction_date date,
  p_description text,
  p_receipt_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fund public.cash_funds%rowtype;
  v_tx_id uuid;
begin
  if not public.is_finance_manager() then
    raise exception 'Hanya Bendahara atau Admin yang dapat mencatat transaksi.';
  end if;
  if p_transaction_type not in ('income', 'expense') then
    raise exception 'Jenis transaksi harus income atau expense.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal transaksi harus lebih dari 0.';
  end if;

  select * into v_fund from public.cash_funds where id = p_cash_fund_id;
  if v_fund.id is null then
    raise exception 'Kas tujuan tidak ditemukan.';
  end if;

  insert into public.transactions (
    cash_fund_id,
    period_id,
    event_id,
    transaction_type,
    category,
    amount,
    transaction_date,
    description,
    receipt_path,
    created_by
  ) values (
    p_cash_fund_id,
    v_fund.period_id,
    v_fund.event_id,
    p_transaction_type,
    btrim(p_category),
    p_amount,
    coalesce(p_transaction_date, current_date),
    btrim(coalesce(p_description, '')),
    p_receipt_path,
    auth.uid()
  )
  returning id into v_tx_id;

  return v_tx_id;
end;
$$;

create or replace function public.transfer_between_funds(
  p_source_fund_id uuid,
  p_target_fund_id uuid,
  p_amount numeric,
  p_transaction_date date,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_src public.cash_funds%rowtype;
  v_dst public.cash_funds%rowtype;
  v_group_id uuid := gen_random_uuid();
begin
  if not public.is_finance_manager() then
    raise exception 'Hanya Bendahara atau Admin yang dapat melakukan transfer antarkas.';
  end if;
  if p_source_fund_id = p_target_fund_id then
    raise exception 'Kas asal dan kas tujuan tidak boleh sama.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal transfer harus lebih dari 0.';
  end if;

  select * into v_src from public.cash_funds where id = p_source_fund_id;
  select * into v_dst from public.cash_funds where id = p_target_fund_id;
  if v_src.id is null or v_dst.id is null then
    raise exception 'Kas asal atau kas tujuan tidak ditemukan.';
  end if;

  insert into public.transactions (
    cash_fund_id, period_id, event_id, transaction_type, category, amount,
    transaction_date, description, transfer_group_id, created_by
  ) values (
    v_src.id, v_src.period_id, v_src.event_id, 'transfer_out', 'Transfer Antarkas',
    p_amount, coalesce(p_transaction_date, current_date),
    'Transfer ke ' || v_dst.name || ': ' || btrim(coalesce(p_description, '')),
    v_group_id, auth.uid()
  );

  insert into public.transactions (
    cash_fund_id, period_id, event_id, transaction_type, category, amount,
    transaction_date, description, transfer_group_id, created_by
  ) values (
    v_dst.id, v_dst.period_id, v_dst.event_id, 'transfer_in', 'Transfer Antarkas',
    p_amount, coalesce(p_transaction_date, current_date),
    'Transfer dari ' || v_src.name || ': ' || btrim(coalesce(p_description, '')),
    v_group_id, auth.uid()
  );

  return v_group_id;
end;
$$;

create or replace function public.archive_transaction(
  p_transaction_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_finance_manager() then
    raise exception 'Hanya Bendahara atau Admin yang dapat mengarsipkan transaksi.';
  end if;
  if btrim(coalesce(p_reason, '')) = '' then
    raise exception 'Alasan pengarsipan transaksi wajib diisi.';
  end if;

  update public.transactions
  set archived_at = now(),
      archive_reason = btrim(p_reason),
      updated_at = now()
  where id = p_transaction_id;
end;
$$;

create or replace function public.create_bill_with_items(
  p_cash_fund_id uuid,
  p_title text,
  p_description text,
  p_due_date date,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fund public.cash_funds%rowtype;
  v_bill_id uuid;
  v_item jsonb;
begin
  if not public.is_finance_manager() then
    raise exception 'Hanya Bendahara atau Admin yang dapat membuat tagihan.';
  end if;

  select * into v_fund from public.cash_funds where id = p_cash_fund_id;
  if v_fund.id is null then
    raise exception 'Kas tagihan tidak ditemukan.';
  end if;

  insert into public.bills (
    cash_fund_id, period_id, event_id, title, description, due_date, created_by
  ) values (
    p_cash_fund_id, v_fund.period_id, v_fund.event_id,
    btrim(p_title), btrim(coalesce(p_description, '')), p_due_date, auth.uid()
  )
  returning id into v_bill_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.bill_items (bill_id, user_id, amount_due, due_date)
    values (
      v_bill_id,
      (v_item ->> 'user_id')::uuid,
      (v_item ->> 'amount_due')::numeric,
      coalesce((v_item ->> 'due_date')::date, p_due_date)
    )
    on conflict (bill_id, user_id) do update
      set amount_due = excluded.amount_due,
          due_date = excluded.due_date,
          updated_at = now();
  end loop;

  return v_bill_id;
end;
$$;

create or replace function public.record_bill_payment(
  p_bill_item_id uuid,
  p_amount numeric,
  p_payment_date date,
  p_method text,
  p_proof_path text default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.bill_items%rowtype;
  v_bill public.bills%rowtype;
  v_payer_name text;
  v_tx_id uuid;
  v_pay_id uuid;
  v_new_paid numeric;
  v_new_status text;
begin
  if not public.is_finance_manager() then
    raise exception 'Hanya Bendahara atau Admin yang dapat mencatat pembayaran tagihan.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal pembayaran harus lebih dari 0.';
  end if;

  select * into v_item from public.bill_items where id = p_bill_item_id;
  if v_item.id is null then
    raise exception 'Item tagihan tidak ditemukan.';
  end if;

  v_new_paid := v_item.amount_paid + p_amount;
  if v_new_paid > v_item.amount_due then
    raise exception 'Total pembayaran melebihi sisa tagihan.';
  end if;

  select * into v_bill from public.bills where id = v_item.bill_id;
  select full_name into v_payer_name from public.profiles where id = v_item.user_id;

  -- Otomatis buat 1 transaksi pemasukan terkait pembayaran agar tidak terhitung dua kali
  insert into public.transactions (
    cash_fund_id, period_id, event_id, transaction_type, category, amount,
    transaction_date, description, created_by
  ) values (
    v_bill.cash_fund_id,
    v_bill.period_id,
    v_bill.event_id,
    'income',
    'Pembayaran Tagihan',
    p_amount,
    coalesce(p_payment_date, current_date),
    'Pembayaran ' || v_bill.title || ' — ' || coalesce(v_payer_name, 'Pengurus'),
    auth.uid()
  )
  returning id into v_tx_id;

  insert into public.payments (
    bill_item_id, transaction_id, amount, payment_date, method, proof_path, note, recorded_by
  ) values (
    p_bill_item_id, v_tx_id, p_amount, coalesce(p_payment_date, current_date),
    coalesce(nullif(btrim(coalesce(p_method, '')), ''), 'Tunai / Transfer'),
    p_proof_path, nullif(btrim(coalesce(p_note, '')), ''), auth.uid()
  )
  returning id into v_pay_id;

  v_new_status := case
    when v_new_paid >= v_item.amount_due then 'paid'
    when v_new_paid > 0 then 'partial'
    else 'unpaid'
  end;

  update public.bill_items
  set amount_paid = v_new_paid,
      payment_status = v_new_status,
      updated_at = now()
  where id = p_bill_item_id;

  return v_pay_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) — TRANSPARANSI INTERNAL & PRIVASI TAGIHAN
-- ----------------------------------------------------------------------------

alter table public.cash_funds enable row level security;
alter table public.transactions enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;
alter table public.payments enable row level security;

-- cash_funds & transactions: semua pengurus aktif terverifikasi dapat MEMBACA
drop policy if exists "cash_funds_approved_read" on public.cash_funds;
create policy "cash_funds_approved_read"
  on public.cash_funds for select
  using (public.is_approved_active());

drop policy if exists "transactions_approved_read" on public.transactions;
create policy "transactions_approved_read"
  on public.transactions for select
  using (public.is_approved_active());

-- bills: pengurus aktif baca header tagihan; bill_items & payments PRIVAT per pemilik / Bendahara / Admin
drop policy if exists "bills_approved_read" on public.bills;
create policy "bills_approved_read"
  on public.bills for select
  using (public.is_approved_active());

drop policy if exists "bill_items_private_read" on public.bill_items;
create policy "bill_items_private_read"
  on public.bill_items for select
  using (
    user_id = auth.uid()
    or public.is_finance_manager()
  );

drop policy if exists "payments_private_read" on public.payments;
create policy "payments_private_read"
  on public.payments for select
  using (
    public.is_finance_manager()
    or exists (
      select 1 from public.bill_items bi
      where bi.id = bill_item_id and bi.user_id = auth.uid()
    )
  );

grant select on public.cash_funds, public.transactions, public.bills, public.bill_items, public.payments to authenticated;

grant execute on function public.is_finance_manager(uuid) to authenticated;
grant execute on function public.ensure_main_cash_fund(uuid) to authenticated;
grant execute on function public.create_event_cash_fund(uuid, text) to authenticated;
grant execute on function public.record_transaction(uuid, text, text, numeric, date, text, text) to authenticated;
grant execute on function public.transfer_between_funds(uuid, uuid, numeric, date, text) to authenticated;
grant execute on function public.archive_transaction(uuid, text) to authenticated;
grant execute on function public.create_bill_with_items(uuid, text, text, date, jsonb) to authenticated;
grant execute on function public.record_bill_payment(uuid, numeric, date, text, text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. SUPABASE STORAGE BUCKET PRIVAT: payment-proofs & transaction-receipts
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values
  ('payment-proofs', 'payment-proofs', false),
  ('transaction-receipts', 'transaction-receipts', false)
on conflict (id) do nothing;

drop policy if exists "payment_proofs_manage" on storage.objects;
create policy "payment_proofs_manage"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and public.is_finance_manager());

drop policy if exists "payment_proofs_read" on storage.objects;
create policy "payment_proofs_read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (
      public.is_finance_manager()
      or exists (
        select 1
        from public.payments pay
        join public.bill_items bi on bi.id = pay.bill_item_id
        where pay.proof_path = name and bi.user_id = auth.uid()
      )
    )
  );

drop policy if exists "tx_receipts_insert" on storage.objects;
create policy "tx_receipts_insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'transaction-receipts' and public.is_finance_manager());

drop policy if exists "tx_receipts_read" on storage.objects;
create policy "tx_receipts_read"
  on storage.objects for select to authenticated
  using (bucket_id = 'transaction-receipts' and public.is_approved_active());
