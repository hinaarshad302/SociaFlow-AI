-- SociaFlow AI: multi-tenant workspace and social credential foundation.
-- Apply with: supabase db push (after linking the intended Supabase project).
-- Provider credentials are stored only in the private schema as authenticated ciphertext.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'editor', 'analyst')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index if not exists workspace_members_user_id_idx on public.workspace_members(user_id);

create or replace function public.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_workspace_role(target_workspace_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role = any(allowed_roles)
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public;
revoke all on function public.has_workspace_role(uuid, text[]) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated, service_role;
grant execute on function public.has_workspace_role(uuid, text[]) to authenticated, service_role;

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;

drop policy if exists "Members can read their workspaces" on public.workspaces;
create policy "Members can read their workspaces"
  on public.workspaces for select to authenticated
  using (public.is_workspace_member(id));

drop policy if exists "Authenticated users can create owned workspaces" on public.workspaces;
create policy "Authenticated users can create owned workspaces"
  on public.workspaces for insert to authenticated
  with check (created_by = (select auth.uid()));

drop policy if exists "Workspace owners and admins can update workspace details" on public.workspaces;
create policy "Workspace owners and admins can update workspace details"
  on public.workspaces for update to authenticated
  using (public.has_workspace_role(id, array['owner', 'admin']))
  with check (public.has_workspace_role(id, array['owner', 'admin']));

drop policy if exists "Members can read workspace membership" on public.workspace_members;
create policy "Members can read workspace membership"
  on public.workspace_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_workspace_member(workspace_id));

grant select, insert on public.workspaces to authenticated;
grant update (name) on public.workspaces to authenticated;
grant select on public.workspace_members to authenticated;
grant all on public.workspaces, public.workspace_members to service_role;

-- Safe metadata is separated from provider credentials. Authenticated users can
-- read connection status but cannot read or write any access/refresh token.
create table if not exists public.social_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null check (provider in ('instagram','facebook','youtube','linkedin','tiktok','x','pinterest','threads','snapchat')),
  provider_account_id text not null,
  account_name text,
  account_username text,
  scopes text[] not null default '{}',
  status text not null default 'connected' check (status in ('pending','connected','expired','revoked','error')),
  expires_at timestamptz,
  last_synced_at timestamptz,
  connected_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, provider, provider_account_id)
);

create index if not exists social_connections_workspace_idx on public.social_connections(workspace_id);
alter table public.social_connections enable row level security;

drop policy if exists "Workspace members can view social connection metadata" on public.social_connections;
create policy "Workspace members can view social connection metadata"
  on public.social_connections for select to authenticated
  using (public.is_workspace_member(workspace_id));

grant select on public.social_connections to authenticated;
grant all on public.social_connections to service_role;

-- Private credential vault. These tables are not exposed to anon/authenticated
-- API roles. Application code must encrypt tokens before inserting them.
create table if not exists private.social_connection_secrets (
  connection_id uuid primary key references public.social_connections(id) on delete cascade,
  access_token_ciphertext text not null,
  access_token_iv text not null,
  access_token_auth_tag text not null,
  refresh_token_ciphertext text,
  refresh_token_iv text,
  refresh_token_auth_tag text,
  encryption_key_version integer not null default 1 check (encryption_key_version > 0),
  token_type text,
  updated_at timestamptz not null default now()
);

create table if not exists private.oauth_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null check (provider in ('instagram','facebook','youtube','linkedin','tiktok','x','pinterest','threads','snapchat')),
  state_hash text not null unique,
  pkce_verifier_ciphertext text,
  pkce_verifier_iv text,
  pkce_verifier_auth_tag text,
  redirect_uri text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);

create index if not exists oauth_transactions_expiry_idx on private.oauth_transactions(expires_at);
alter table private.social_connection_secrets enable row level security;
alter table private.oauth_transactions enable row level security;
revoke all on all tables in schema private from public, anon, authenticated;
grant all on all tables in schema private to service_role;

create table if not exists private.social_connection_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  connection_id uuid references public.social_connections(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('oauth_started','connected','refreshed','refresh_failed','scope_changed','disconnected','revoked')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table private.social_connection_events enable row level security;
grant all on private.social_connection_events to service_role;

create or replace function public.handle_new_user_workspace()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_workspace_id uuid;
begin
  insert into public.workspaces (name, created_by)
  values ('My Workspace', new.id)
  returning id into new_workspace_id;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_create_workspace on auth.users;
create trigger on_auth_user_created_create_workspace
  after insert on auth.users
  for each row execute procedure public.handle_new_user_workspace();

comment on table private.social_connection_secrets is 'Encrypted third-party OAuth tokens. Never expose through the Supabase Data API.';
comment on table private.oauth_transactions is 'Short-lived, one-time OAuth state and encrypted PKCE verifier records.';
comment on table public.social_connections is 'Safe social account metadata only; provider credentials are stored in private.social_connection_secrets.';


-- Every workspace creator becomes its initial owner. This also supports
-- workspaces created after signup without allowing clients to add arbitrary
-- membership rows directly.
create or replace function public.handle_new_workspace_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new.id, new.created_by, 'owner')
  on conflict (workspace_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_workspace_created_add_owner on public.workspaces;
create trigger on_workspace_created_add_owner
  after insert on public.workspaces
  for each row execute procedure public.handle_new_workspace_owner();


-- Service-role-only RPCs let trusted Next.js server code operate on private
-- vault tables without exposing the private schema through the Supabase Data API.
create or replace function public.store_social_connection_secret(
  p_connection_id uuid,
  p_access_token_ciphertext text,
  p_access_token_iv text,
  p_access_token_auth_tag text,
  p_refresh_token_ciphertext text default null,
  p_refresh_token_iv text default null,
  p_refresh_token_auth_tag text default null,
  p_encryption_key_version integer default 1,
  p_token_type text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.social_connection_secrets (
    connection_id, access_token_ciphertext, access_token_iv, access_token_auth_tag,
    refresh_token_ciphertext, refresh_token_iv, refresh_token_auth_tag,
    encryption_key_version, token_type, updated_at
  ) values (
    p_connection_id, p_access_token_ciphertext, p_access_token_iv, p_access_token_auth_tag,
    p_refresh_token_ciphertext, p_refresh_token_iv, p_refresh_token_auth_tag,
    p_encryption_key_version, p_token_type, now()
  )
  on conflict (connection_id) do update set
    access_token_ciphertext = excluded.access_token_ciphertext,
    access_token_iv = excluded.access_token_iv,
    access_token_auth_tag = excluded.access_token_auth_tag,
    refresh_token_ciphertext = excluded.refresh_token_ciphertext,
    refresh_token_iv = excluded.refresh_token_iv,
    refresh_token_auth_tag = excluded.refresh_token_auth_tag,
    encryption_key_version = excluded.encryption_key_version,
    token_type = excluded.token_type,
    updated_at = now();
end;
$$;

create or replace function public.read_social_connection_secret(p_connection_id uuid)
returns table (
  access_token_ciphertext text,
  access_token_iv text,
  access_token_auth_tag text,
  refresh_token_ciphertext text,
  refresh_token_iv text,
  refresh_token_auth_tag text,
  encryption_key_version integer,
  token_type text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.access_token_ciphertext, s.access_token_iv, s.access_token_auth_tag,
         s.refresh_token_ciphertext, s.refresh_token_iv, s.refresh_token_auth_tag,
         s.encryption_key_version, s.token_type
  from private.social_connection_secrets s
  where s.connection_id = p_connection_id;
$$;

create or replace function public.delete_social_connection_secret(p_connection_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.social_connection_secrets where connection_id = p_connection_id;
$$;

create or replace function public.create_oauth_transaction(
  p_user_id uuid,
  p_workspace_id uuid,
  p_provider text,
  p_state_hash text,
  p_pkce_verifier_ciphertext text,
  p_pkce_verifier_iv text,
  p_pkce_verifier_auth_tag text,
  p_redirect_uri text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  transaction_id uuid;
begin
  if not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = p_workspace_id and wm.user_id = p_user_id
  ) then
    raise exception 'User is not a member of the requested workspace';
  end if;

  if p_expires_at <= now() or p_expires_at > now() + interval '15 minutes' then
    raise exception 'OAuth transaction expiry must be within 15 minutes';
  end if;

  insert into private.oauth_transactions (
    user_id, workspace_id, provider, state_hash,
    pkce_verifier_ciphertext, pkce_verifier_iv, pkce_verifier_auth_tag,
    redirect_uri, expires_at
  ) values (
    p_user_id, p_workspace_id, p_provider, p_state_hash,
    p_pkce_verifier_ciphertext, p_pkce_verifier_iv, p_pkce_verifier_auth_tag,
    p_redirect_uri, p_expires_at
  )
  returning id into transaction_id;

  return transaction_id;
end;
$$;

create or replace function public.consume_oauth_transaction(p_provider text, p_state_hash text)
returns table (
  transaction_id uuid,
  user_id uuid,
  workspace_id uuid,
  pkce_verifier_ciphertext text,
  pkce_verifier_iv text,
  pkce_verifier_auth_tag text,
  redirect_uri text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  update private.oauth_transactions ot
  set consumed_at = now()
  where ot.id = (
    select candidate.id
    from private.oauth_transactions candidate
    where candidate.provider = p_provider
      and candidate.state_hash = p_state_hash
      and candidate.consumed_at is null
      and candidate.expires_at > now()
    for update
  )
  returning ot.id, ot.user_id, ot.workspace_id,
            ot.pkce_verifier_ciphertext, ot.pkce_verifier_iv,
            ot.pkce_verifier_auth_tag, ot.redirect_uri;
end;
$$;

revoke all on function public.store_social_connection_secret(uuid,text,text,text,text,text,text,integer,text) from public, anon, authenticated;
revoke all on function public.read_social_connection_secret(uuid) from public, anon, authenticated;
revoke all on function public.delete_social_connection_secret(uuid) from public, anon, authenticated;
revoke all on function public.create_oauth_transaction(uuid,uuid,text,text,text,text,text,text,timestamptz) from public, anon, authenticated;
revoke all on function public.consume_oauth_transaction(text,text) from public, anon, authenticated;
grant execute on function public.store_social_connection_secret(uuid,text,text,text,text,text,text,integer,text) to service_role;
grant execute on function public.read_social_connection_secret(uuid) to service_role;
grant execute on function public.delete_social_connection_secret(uuid) to service_role;
grant execute on function public.create_oauth_transaction(uuid,uuid,text,text,text,text,text,text,timestamptz) to service_role;
grant execute on function public.consume_oauth_transaction(text,text) to service_role;
