-- Real-write heartbeat table + RPC so Supabase Free Plan inactivity detection sees genuine WAL/tuple writes.
create table if not exists public.keepalive_heartbeat (
  id integer primary key default 1 check (id = 1),
  hits bigint not null default 0,
  last_source text not null default 'init',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.keepalive_heartbeat enable row level security;

create or replace function public.keepalive_ping(source text default 'github')
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  new_hits bigint;
  ts timestamptz;
  clean_src text := coalesce(pg_catalog.left(source, 40), 'github');
begin
  insert into public.keepalive_heartbeat (id, hits, last_source, created_at, updated_at)
  values (1, 1, clean_src, pg_catalog.now(), pg_catalog.now())
  on conflict (id) do update
    set hits = public.keepalive_heartbeat.hits + 1,
        last_source = clean_src,
        updated_at = pg_catalog.now()
  returning hits, updated_at into new_hits, ts;

  return pg_catalog.jsonb_build_object(
    'ok', true,
    'hits', new_hits,
    'source', clean_src,
    'updated_at', ts
  );
end;
$$;

revoke all on function public.keepalive_ping(text) from public;
grant execute on function public.keepalive_ping(text) to anon, authenticated;
