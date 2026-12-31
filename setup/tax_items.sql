-- 영수증 한 장(cash/): 회원별 사업장, 손님, 현금영수증 기록. 로그인한 본인 것만 읽고 쓸 수 있어요.
create table if not exists public.tax_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('suppliers','clients','receipts')),
  id text not null check (length(id) between 1 and 60),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 30000),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);
alter table public.tax_items enable row level security;
revoke all on public.tax_items from anon, authenticated;
grant select, insert, update, delete on public.tax_items to authenticated;
create policy "tax_items own" on public.tax_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
