-- 먼저 먹자: 바코드 제품 자료
-- eat_goods: 식품안전나라 공공자료(C005, 원재료는 C002). eat_goods_said: 앱을 쓰는 사람이 등록한 이름. 누가 넣었는지는 두지 않는다
create table public.eat_goods (
  code text primary key check (code ~ '^\d{13}$'),
  name text not null check (length(name) between 1 and 80),
  maker text not null default '' check (length(maker) <= 80),
  kind text not null default '' check (length(kind) <= 80),
  keep text not null default '' check (length(keep) <= 200),
  report_no text, ended boolean not null default false,
  parts text[] -- null: 아직 원재료를 찾지 않음
);
create table public.eat_goods_said (
  code text not null check (code ~ '^\d{13}$'),
  name text not null check (length(name) between 1 and 40),
  info jsonb not null default '{}' check (pg_column_size(info) < 8000),
  n int not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (code, name)
);
create index eat_goods_said_made on public.eat_goods_said (created_at);
-- 공공자료를 어디까지 받았는지. 한 번에 하나만 받게 busy_until 로 잠근다
create table public.eat_goods_load (id int primary key check (id = 1), next int not null default 1, total int, busy_until timestamptz not null default now(), hour_at timestamptz not null default now(), used int not null default 0, done_at timestamptz);
insert into public.eat_goods_load (id) values (1);
comment on table public.eat_goods is '먼저 먹자(PRJ-0232) 바코드 제품 자료 (식품안전나라)';
comment on table public.eat_goods_said is '먼저 먹자(PRJ-0232) 사용자가 등록한 제품 이름';
comment on table public.eat_goods_load is '먼저 먹자(PRJ-0232) 공공자료를 받은 자리';
alter table public.eat_goods enable row level security;
alter table public.eat_goods_said enable row level security;
alter table public.eat_goods_load enable row level security;
revoke all on public.eat_goods, public.eat_goods_said, public.eat_goods_load from anon, authenticated;
grant select, insert, update, delete on public.eat_goods, public.eat_goods_said, public.eat_goods_load to service_role;

-- 같은 바코드가 여러 줄이면 아직 만드는 것, 그다음 짧은 이름을 남긴다
create function public.eat_goods_put(rows jsonb) returns int language sql set search_path = '' as $$
  with x as (
    select distinct on (r->>'code') r->>'code' code, r->>'name' name, r->>'maker' maker, r->>'kind' kind, r->>'keep' keep, r->>'report_no' report_no, (r->>'ended')::boolean ended
    from jsonb_array_elements(rows) r order by r->>'code', (r->>'ended')::boolean, length(r->>'name'), r->>'report_no'
  ), done as (
    insert into public.eat_goods as g (code, name, maker, kind, keep, report_no, ended) select code, name, maker, kind, keep, report_no, ended from x
    on conflict (code) do update set name = excluded.name, maker = excluded.maker, kind = excluded.kind, keep = excluded.keep, report_no = excluded.report_no, ended = excluded.ended, parts = null
    where (excluded.ended, length(excluded.name)) < (g.ended, length(g.name)) returning 1
  ) select count(*)::int from done
$$;
-- 사용자가 등록한 이름. 같은 이름이 많을수록, 같으면 나중 것이 먼저 나온다
create function public.eat_goods_say(p_code text, p_name text, p_info jsonb) returns boolean language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.eat_goods where code = p_code) then return false; end if;
  if not exists (select 1 from public.eat_goods_said where code = p_code and name = p_name) and (
    (select count(*) from public.eat_goods_said where code = p_code) >= 20
    or (select count(*) from public.eat_goods_said where created_at > now() - interval '1 hour') >= 300
    or (select count(*) from public.eat_goods_said) >= 100000) then raise exception 'eat_goods_said full'; end if;
  insert into public.eat_goods_said as s (code, name, info) values (p_code, p_name, p_info)
  on conflict (code, name) do update set n = s.n + 1, updated_at = now(), info = case when excluded.info = '{}' then s.info else excluded.info end;
  return true;
end $$;
-- 받을 차례를 잡는다. 한 시간에 80번까지만 써서 앱이 직접 찾을 몫을 남긴다
create function public.eat_goods_claim() returns table (page_start int, left_calls int) language sql set search_path = '' as $$
  update public.eat_goods_load set busy_until = now() + interval '70 seconds',
    used = case when hour_at < now() - interval '61 minutes' then 0 else used end, hour_at = case when hour_at < now() - interval '61 minutes' then now() else hour_at end
  where id = 1 and done_at is null and busy_until <= now() and (used < 80 or hour_at < now() - interval '61 minutes') returning next, 80 - used
$$;
revoke execute on function public.eat_goods_put(jsonb), public.eat_goods_say(text, text, jsonb), public.eat_goods_claim() from public, anon, authenticated;
grant execute on function public.eat_goods_put(jsonb), public.eat_goods_say(text, text, jsonb), public.eat_goods_claim() to service_role;
