-- 사용 기록과 의견. 기록은 동의한 사람의 동작 이름·횟수·시간만 담고 90일 뒤 지워요. 논문·표시·대화 글은 들어오지 않아요.
create table public.ps_events (id bigint generated always as identity primary key, code text not null references public.ps_invites on delete cascade, device text not null, at timestamptz not null default now(), name text not null check (name ~ '^[a-z_]{1,16}$'), val text not null default '' check (val ~ '^[a-z0-9_-]{0,24}$'), n numeric);
create index on public.ps_events (code, at);
create table public.ps_feedback (id bigint generated always as identity primary key, code text not null references public.ps_invites on delete cascade, device text not null, at timestamptz not null default now(), mood text not null default '' check (mood in ('', 'good', 'soso', 'hard')), place text not null default '' check (place ~ '^[a-z]{0,12}$'), body text not null check (char_length(body) <= 1000));
alter table public.ps_events enable row level security; alter table public.ps_feedback enable row level security;
revoke all on public.ps_events, public.ps_feedback from anon, authenticated;
alter table public.ps_config add column owner text;

create function public.ps_log(p_code text, p_device text, p_events jsonb) returns void language plpgsql security definer set search_path to '' as $$
begin
  delete from public.ps_events where at < now() - interval '90 days';
  if (select count(*) from public.ps_events where code = p_code and at > now() - interval '1 day') > 3000 then return; end if;
  insert into public.ps_events (code, device, at, name, val, n)
  select p_code, p_device, now() - make_interval(secs => least(greatest(coalesce((e->>'ago')::numeric, 0), 0), 2592000)::float8), e->>'name', coalesce(e->>'val', ''), case when e ? 'n' then least(greatest((e->>'n')::numeric, 0), 86400) end
  from jsonb_array_elements(p_events) e limit 200;
end $$;
create function public.ps_unlog(p_code text, p_device text) returns void language sql security definer set search_path to '' as $$
  delete from public.ps_events where code = p_code and device = p_device;
$$;
create function public.ps_say(p_code text, p_device text, p_mood text, p_place text, p_body text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if (select count(*) from public.ps_feedback where code = p_code and at > now() - interval '1 day') >= 20 then return jsonb_build_object('error', 'too_fast'); end if;
  insert into public.ps_feedback (code, device, mood, place, body) values (p_code, p_device, p_mood, p_place, p_body);
  return jsonb_build_object('ok', true);
end $$;
create function public.ps_report(p_code text, p_days int) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.ps_config where id = 1 and owner = p_code) then return jsonb_build_object('error', 'owner'); end if;
  return jsonb_build_object(
    'people', (select coalesce(jsonb_agg(x order by x.code), '[]') from (select i.code, i.code = p_code as me, (select count(*) from public.ps_devices d where d.code = i.code) as devices, (select count(*) from public.ps_events e where e.code = i.code) as logs, (select coalesce(sum(u.calls), 0) from public.ps_usage u where u.code = i.code) as calls from public.ps_invites i where i.on_) x),
    'rows', (select coalesce(jsonb_agg(x), '[]') from (select e.code, e.name, e.val, count(*) as times, round(sum(e.n)) as total, round(percentile_cont(0.5) within group (order by e.n)::numeric, 1) as mid, count(distinct (e.at at time zone 'Asia/Seoul')::date) as days, max(e.at) as last from public.ps_events e where e.at > now() - make_interval(days => p_days) group by 1, 2, 3) x),
    'says', (select coalesce(jsonb_agg(x order by x.at desc), '[]') from (select f.code, f.at, f.mood, f.place, f.body from public.ps_feedback f where f.at > now() - make_interval(days => p_days) order by f.at desc limit 200) x));
end $$;
revoke all on function public.ps_log(text, text, jsonb), public.ps_unlog(text, text), public.ps_say(text, text, text, text, text), public.ps_report(text, int) from public, anon, authenticated;
grant execute on function public.ps_log(text, text, jsonb), public.ps_unlog(text, text), public.ps_say(text, text, text, text, text), public.ps_report(text, int) to service_role;
