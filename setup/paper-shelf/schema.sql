-- 나눔용 논문책장: 초대 코드와 AI 사용 한도. 논문·표시·대화 내용은 저장하지 않아요. 모두 서버 함수만 읽고 써요.
create table public.ps_config (id int primary key default 1 check (id = 1), model text not null default 'claude-sonnet-5-6', day_usd numeric not null default 0.5, month_usd numeric not null default 8, devices int not null default 3);
insert into public.ps_config default values;
create table public.ps_invites (code text primary key, on_ boolean not null default true, created_at timestamptz not null default now());
create table public.ps_devices (code text not null references public.ps_invites on delete cascade, device text not null, seen_at timestamptz not null default now(), primary key (code, device));
create table public.ps_usage (code text not null references public.ps_invites on delete cascade, day date not null, calls int not null default 0, usd numeric not null default 0, primary key (code, day));
create table public.ps_tries (who text not null, at timestamptz not null default now());
create index on public.ps_tries (who, at);
alter table public.ps_config enable row level security; alter table public.ps_invites enable row level security; alter table public.ps_devices enable row level security; alter table public.ps_usage enable row level security; alter table public.ps_tries enable row level security;
revoke all on public.ps_config, public.ps_invites, public.ps_devices, public.ps_usage, public.ps_tries from anon, authenticated;

create function public.ps_gate(p_code text, p_device text, p_who text, p_call boolean) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.ps_config; d date := (now() at time zone 'Asia/Seoul')::date; n int; u public.ps_usage;
begin
  select * into c from public.ps_config where id = 1;
  delete from public.ps_tries where at < now() - interval '1 day';
  if (select count(*) from public.ps_tries where who = p_who and at > now() - interval '10 minutes') >= 10 then return jsonb_build_object('error', 'too_fast'); end if;
  perform 1 from public.ps_invites where code = p_code and on_ for update;
  if not found then insert into public.ps_tries (who) values (p_who); return jsonb_build_object('error', 'bad_code'); end if;
  update public.ps_devices set seen_at = now() where code = p_code and device = p_device;
  if not found then
    select count(*) into n from public.ps_devices where code = p_code;
    if n >= c.devices then return jsonb_build_object('error', 'devices'); end if;
    insert into public.ps_devices (code, device) values (p_code, p_device);
  end if;
  if p_call then
    if (select coalesce(sum(usd), 0) from public.ps_usage where day >= date_trunc('month', d)::date) >= c.month_usd then return jsonb_build_object('error', 'month_limit'); end if;
    insert into public.ps_usage (code, day) values (p_code, d) on conflict do nothing;
    select * into u from public.ps_usage where code = p_code and day = d;
    if u.usd >= c.day_usd or u.calls >= 300 then return jsonb_build_object('error', 'day_limit'); end if;
    update public.ps_usage set calls = calls + 1 where code = p_code and day = d;
  end if;
  return jsonb_build_object('ok', true, 'model', c.model);
end $$;
create function public.ps_spend(p_code text, p_usd numeric) returns void language sql security definer set search_path to '' as $$
  insert into public.ps_usage (code, day, usd) values (p_code, (now() at time zone 'Asia/Seoul')::date, greatest(p_usd, 0))
  on conflict (code, day) do update set usd = public.ps_usage.usd + excluded.usd;
$$;
revoke all on function public.ps_gate(text, text, text, boolean), public.ps_spend(text, numeric) from public, anon, authenticated;
grant execute on function public.ps_gate(text, text, text, boolean), public.ps_spend(text, numeric) to service_role;
insert into public.ps_invites (code) select 'BOOK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)) from generate_series(1, 5);
