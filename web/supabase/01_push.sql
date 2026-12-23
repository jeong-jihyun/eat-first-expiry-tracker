-- 먼저 먹자 2단계: 알림 받을 기기. 음식 이름은 저장하지 않고 알림 보낼 날짜만 둔다.
create table public.eat_push (
  endpoint text primary key check (length(endpoint) between 20 and 1000),
  p256dh text not null check (length(p256dh) between 20 and 200),
  auth text not null check (length(auth) between 10 and 100),
  days date[] not null default '{}' check (cardinality(days) <= 400),
  last_sent date,
  last_test timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index eat_push_days on public.eat_push using gin (days);
-- 알림 서버의 열쇠 한 벌. 서버가 처음 켜질 때 스스로 만들어 넣는다.
create table public.eat_server (id int primary key check (id = 1), public_key text not null, private_key text not null);
comment on table public.eat_push is '먼저 먹자(PRJ-0232) 알림 받을 기기와 날짜';
comment on table public.eat_server is '먼저 먹자(PRJ-0232) 알림 서버 열쇠. 서버만 읽는다';
alter table public.eat_push enable row level security;
alter table public.eat_server enable row level security;
revoke all on public.eat_push, public.eat_server from anon, authenticated;
grant select, insert, update, delete on public.eat_push, public.eat_server to service_role;
-- 누가 장난으로 계속 등록해도 무료 용량을 넘기지 않게 한다
create function public.eat_push_limit() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.eat_push) >= 5000 then raise exception 'eat_push full'; end if;
  return new;
end $$;
revoke execute on function public.eat_push_limit() from public, anon, authenticated;
create trigger eat_push_limit before insert on public.eat_push for each row execute function public.eat_push_limit();
