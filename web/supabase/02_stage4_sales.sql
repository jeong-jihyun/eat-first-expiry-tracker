-- 첫줄키트 상점 4~7단계: 버전, 판매 파일, 주문, 저장소 초대, 문의, 소식, 외부 판매, 기록
alter table public.flk_users add column sponsor boolean not null default false;

create table public.flk_tiers (
  id text primary key check (id in ('solo', 'team')),
  price integer not null check (price between 0 and 100000000)
);
insert into public.flk_tiers (id, price) values ('solo', 39000), ('team', 99000);

create table public.flk_versions (
  version text primary key check (version ~ '^\d{1,4}\.\d{1,4}\.\d{1,4}$'),
  status text not null check (status in ('blocked', 'ready', 'selling', 'old')),
  commit_sha text not null check (commit_sha ~ '^[0-9a-f]{40}$'),
  changes text not null default '' check (char_length(changes) <= 20000),
  breaking text not null default '' check (char_length(breaking) <= 20000),
  upgrade text not null default '' check (char_length(upgrade) <= 20000),
  result jsonb not null,
  checked_at timestamptz not null,
  created_at timestamptz not null default now(),
  released_at timestamptz,
  public_at timestamptz
);
create unique index flk_versions_one_selling on public.flk_versions ((true)) where status = 'selling';
create table public.flk_files (
  version text primary key references public.flk_versions (version) on delete cascade,
  name text not null,
  size integer not null check (size between 1 and 3000000),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  data text not null
);

-- 탈퇴해도 거래 기록은 남긴다. 회원 연결만 끊는다.
create table public.flk_orders (
  id text primary key check (id ~ '^flk_[0-9a-f]{32}$'),
  user_id uuid references public.flk_users (id) on delete set null,
  tier text not null references public.flk_tiers (id),
  amount integer not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunding', 'refunded')),
  mode text not null check (mode in ('practice', 'test', 'live')),
  payment_key text unique check (char_length(payment_key) <= 200),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  downloaded_at timestamptz,
  refunded_at timestamptz,
  refund_reason text check (char_length(refund_reason) <= 200),
  check (status in ('pending', 'failed') or (payment_key is not null and paid_at is not null)),
  check (status <> 'refunded' or refunded_at is not null)
);
create index flk_orders_user_idx on public.flk_orders (user_id, created_at desc);
create index flk_orders_paid_idx on public.flk_orders (paid_at desc);

create table public.flk_access (
  order_id text primary key references public.flk_orders (id) on delete cascade,
  github text not null check (github ~ '^[A-Za-z0-9](-?[A-Za-z0-9]){0,38}$'),
  invited_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table public.flk_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.flk_users (id) on delete cascade,
  kind text not null check (kind in ('question', 'bug')),
  version text not null default '' check (char_length(version) <= 20),
  title text not null check (char_length(title) between 1 and 100),
  body text not null check (char_length(body) between 1 and 4000),
  reproduced text not null default 'unknown' check (reproduced in ('unknown', 'yes', 'no')),
  answer text check (char_length(answer) between 1 and 4000),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check ((answer is null) = (answered_at is null))
);
create index flk_questions_user_idx on public.flk_questions (user_id, created_at desc);

create table public.flk_notices (
  id uuid primary key default gen_random_uuid(),
  security boolean not null default false,
  audience text not null check (audience in ('buyers', 'sponsors', 'waiting')),
  version text not null default '' check (char_length(version) <= 20),
  title text not null check (char_length(title) between 1 and 100),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  check (not security or audience = 'buyers')
);
create table public.flk_notice_mails (
  notice_id uuid not null references public.flk_notices (id) on delete cascade,
  user_id uuid not null references public.flk_users (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (notice_id, user_id)
);
create index flk_notice_mails_user_idx on public.flk_notice_mails (user_id);

create table public.flk_outside_sales (
  id text primary key check (char_length(id) between 1 and 200),
  item text not null default '' check (char_length(item) <= 300),
  tier text check (tier in ('solo', 'team')),
  email text not null check (char_length(email) <= 254),
  price text not null default '' check (char_length(price) <= 40),
  refunded boolean not null default false,
  sold_at text not null default '' check (char_length(sold_at) <= 60),
  imported_at timestamptz not null default now()
);

create table public.flk_log (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  target text not null default '',
  detail text not null default '',
  at timestamptz not null default now()
);
create index flk_log_at_idx on public.flk_log (at desc);

do $$ declare t text; begin
  foreach t in array array['tiers','versions','files','orders','access','questions','notices','notice_mails','outside_sales','log'] loop
    execute format('alter table public.flk_%s enable row level security', t);
    execute format('revoke all on public.flk_%s from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.flk_%s to service_role', t);
  end loop;
end $$;

-- 세션 주인 찾기 (왕복 한 번)
create function public.flk_member(p_token_hash text) returns jsonb language sql stable security invoker set search_path = '' as $$
  select to_jsonb(u) from public.flk_sessions s join public.flk_users u on u.id = s.user_id where s.token_hash = p_token_hash and s.expires_at > now()
$$;
-- 검사 결과 받기: 버전과 판매 파일을 함께 저장한다. 이미 판매한 버전은 바꿀 수 없다.
create function public.flk_receive(p_version jsonb, p_file jsonb) returns text language plpgsql security invoker set search_path = '' as $$
declare v_old text;
begin
  perform pg_advisory_xact_lock(hashtextextended('flk_release', 0));
  select status into v_old from public.flk_versions where version = p_version->>'version';
  if v_old in ('selling', 'old') then return 'released'; end if;
  delete from public.flk_versions where version = p_version->>'version';
  insert into public.flk_versions (version, status, commit_sha, changes, breaking, upgrade, result, checked_at)
  values (p_version->>'version', p_version->>'status', p_version->>'commit_sha', p_version->>'changes', p_version->>'breaking', p_version->>'upgrade', p_version->'result', (p_version->>'checked_at')::timestamptz);
  if p_file is not null and jsonb_typeof(p_file) = 'object' then
    insert into public.flk_files (version, name, size, sha256, data) values (p_version->>'version', p_file->>'name', (p_file->>'size')::integer, p_file->>'sha256', p_file->>'data');
  end if;
  return p_version->>'status';
end $$;
-- 판매 시작: 배포 가능이고 파일이 있을 때만. 팔던 버전은 지난 버전으로 바꾼다.
create function public.flk_release(p_version text, p_changes text, p_sponsor_days integer) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('flk_release', 0));
  if p_sponsor_days not between 0 and 30 or btrim(p_changes) = '' then return false; end if;
  perform 1 from public.flk_versions v join public.flk_files f using (version) where v.version = p_version and v.status = 'ready';
  if not found then return false; end if;
  update public.flk_versions set status = 'old' where status = 'selling';
  update public.flk_versions set status = 'selling', changes = p_changes, released_at = now(), public_at = now() + make_interval(days => p_sponsor_days) where version = p_version;
  return true;
end $$;
revoke execute on function public.flk_member(text), public.flk_receive(jsonb, jsonb), public.flk_release(text, text, integer) from public, anon, authenticated;
grant execute on function public.flk_member(text), public.flk_receive(jsonb, jsonb), public.flk_release(text, text, integer) to service_role;
