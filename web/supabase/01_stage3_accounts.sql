-- 첫줄키트 상점 3단계: 회원, 로그인 연결, 세션, 출시 알림
-- 함께 쓰는 Supabase 프로젝트라 표 이름은 모두 flk_ 로 시작한다.
-- 브라우저(anon, authenticated)는 아무것도 못 읽고, 상점 서버(service_role)만 쓴다.
create table public.flk_users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 30),
  email text check (char_length(email) <= 254),
  github text check (github ~ '^[A-Za-z0-9](-?[A-Za-z0-9]){0,38}$'),
  role text not null default 'buyer' check (role in ('buyer', 'maker')),
  created_at timestamptz not null default now()
);
create table public.flk_identities (
  provider text not null check (provider in ('google', 'kakao', 'naver')),
  provider_id text not null check (char_length(provider_id) between 1 and 255),
  user_id uuid not null references public.flk_users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (provider, provider_id)
);
create index flk_identities_user_idx on public.flk_identities (user_id);
create table public.flk_sessions (
  token_hash text primary key check (char_length(token_hash) = 64),
  user_id uuid not null references public.flk_users (id) on delete cascade,
  expires_at timestamptz not null
);
create index flk_sessions_user_idx on public.flk_sessions (user_id);
create index flk_sessions_expires_idx on public.flk_sessions (expires_at);
create table public.flk_alerts (
  user_id uuid not null references public.flk_users (id) on delete cascade,
  kit_id text not null check (char_length(kit_id) <= 40),
  created_at timestamptz not null default now(),
  primary key (user_id, kit_id)
);

alter table public.flk_users enable row level security;
alter table public.flk_identities enable row level security;
alter table public.flk_sessions enable row level security;
alter table public.flk_alerts enable row level security;
revoke all on public.flk_users, public.flk_identities, public.flk_sessions, public.flk_alerts from anon, authenticated;
grant select, insert, update, delete on public.flk_users, public.flk_identities, public.flk_sessions, public.flk_alerts to service_role;

-- 로그인: 처음이면 회원을 만들고, 아니면 기존 회원을 찾는다. 세션도 함께 만든다.
-- 이메일이 같다고 다른 로그인과 합치지 않는다(남의 계정에 들어가는 일을 막기 위해).
create function public.flk_login(p_provider text, p_provider_id text, p_name text, p_email text, p_token_hash text, p_days integer)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_user uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_provider || ':' || p_provider_id, 0));
  select user_id into v_user from public.flk_identities where provider = p_provider and provider_id = p_provider_id;
  if v_user is null then
    insert into public.flk_users (name, email) values (coalesce(nullif(left(btrim(p_name), 30), ''), '회원'), nullif(p_email, '')) returning id into v_user;
    insert into public.flk_identities (provider, provider_id, user_id) values (p_provider, p_provider_id, v_user);
  end if;
  delete from public.flk_sessions where expires_at < now();
  insert into public.flk_sessions (token_hash, user_id, expires_at) values (p_token_hash, v_user, now() + make_interval(days => p_days));
  return v_user;
end $$;
revoke execute on function public.flk_login(text, text, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.flk_login(text, text, text, text, text, integer) to service_role;
