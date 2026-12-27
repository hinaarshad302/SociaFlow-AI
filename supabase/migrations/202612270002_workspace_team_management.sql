-- SociaFlow AI: secure team invitations foundation.
-- Invitation delivery/acceptance endpoints are intentionally not enabled until
-- a verified email provider and one-time token exchange are configured.

create table if not exists private.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  invited_email text not null,
  invited_role text not null check (invited_role in ('admin', 'editor', 'analyst')),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at),
  check (accepted_at is null or revoked_at is null)
);

create index if not exists workspace_invitations_workspace_idx
  on private.workspace_invitations(workspace_id, created_at desc);
create index if not exists workspace_invitations_expiry_idx
  on private.workspace_invitations(expires_at)
  where accepted_at is null and revoked_at is null;

alter table private.workspace_invitations enable row level security;
revoke all on table private.workspace_invitations from public, anon, authenticated;
grant all on table private.workspace_invitations to service_role;

comment on table private.workspace_invitations is
  'One-time workspace invitations. Store only a cryptographic token hash; send raw token only through a configured verified email provider.';

-- No client-accessible policies or RPCs are created for this table.
-- Invitation creation, email delivery, acceptance, expiry and revocation
-- must be implemented together with server-side rate limits and atomic token consumption.
