-- 먼저 먹자 3단계: 가족 냉장고. 서버는 내용을 읽을 수 없다(열쇠는 링크에만 있다).
create table public.eat_share (
  room text primary key check (room ~ '^[0-9a-f]{64}$'), -- 링크 속 번호의 SHA-256
  rev integer not null default 1,                        -- 고칠 때마다 1씩 커진다. 두 폰이 동시에 고쳐도 덮어쓰지 않게 한다
  data text not null check (length(data) between 20 and 160000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.eat_share is '먼저 먹자(PRJ-0232) 가족 냉장고. room 은 링크 속 번호의 해시, data 는 링크를 가진 사람만 풀 수 있는 암호문';
alter table public.eat_share enable row level security;
revoke all on public.eat_share from anon, authenticated;
grant select, insert, update, delete on public.eat_share to service_role;
create function public.eat_share_limit() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.eat_share) >= 1500 then raise exception 'eat_share full'; end if;
  return new;
end $$;
revoke execute on function public.eat_share_limit() from public, anon, authenticated;
create trigger eat_share_limit before insert on public.eat_share for each row execute function public.eat_share_limit();
