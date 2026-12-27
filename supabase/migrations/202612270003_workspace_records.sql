-- Workspace-scoped application records. RLS is the final tenant boundary.
create table if not exists public.workspace_records (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 record_type text not null check (record_type in ('draft','approval','scheduled_post','analytics_import','campaign')),
 title text not null check (char_length(title) between 1 and 180),
 status text not null default 'draft' check (status in ('draft','pending','approved','changes_requested','scheduled','cancelled','completed')),
 payload jsonb not null default '{}'::jsonb check (pg_column_size(payload) <= 1048576),
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists workspace_records_workspace_type_created_idx on public.workspace_records(workspace_id,record_type,created_at desc);
create index if not exists workspace_records_workspace_status_idx on public.workspace_records(workspace_id,status,created_at desc);
alter table public.workspace_records enable row level security;
drop policy if exists "Workspace members can read records" on public.workspace_records;
create policy "Workspace members can read records" on public.workspace_records for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists "Workspace contributors can create records" on public.workspace_records;
create policy "Workspace contributors can create records" on public.workspace_records for insert to authenticated with check (created_by=(select auth.uid()) and public.has_workspace_role(workspace_id,array['owner','admin','editor']));
drop policy if exists "Workspace contributors can update records" on public.workspace_records;
create policy "Workspace contributors can update records" on public.workspace_records for update to authenticated using (public.has_workspace_role(workspace_id,array['owner','admin','editor'])) with check (created_by=(select auth.uid()) or public.has_workspace_role(workspace_id,array['owner','admin']));
drop policy if exists "Workspace admins can delete records" on public.workspace_records;
create policy "Workspace admins can delete records" on public.workspace_records for delete to authenticated using (public.has_workspace_role(workspace_id,array['owner','admin']));
-- Keep tenant identity, record type and creator immutable after insertion.
revoke all on public.workspace_records from authenticated;
grant select, insert, delete on public.workspace_records to authenticated;
grant update (title, status, payload) on public.workspace_records to authenticated;
grant all on public.workspace_records to service_role;

create or replace function public.touch_workspace_record_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $
begin
  new.updated_at = now();
  return new;
end;
$;

drop trigger if exists workspace_records_touch_updated_at on public.workspace_records;
create trigger workspace_records_touch_updated_at
before update on public.workspace_records
for each row execute procedure public.touch_workspace_record_updated_at();
comment on table public.workspace_records is 'Workspace-scoped drafts, approvals, scheduled-post metadata, analytics imports and campaigns. Payloads are capped at 1 MiB and isolated by RLS.';


-- Approval and execution-sensitive states require an owner/admin action.
create or replace function public.guard_workspace_record_status()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Any material content edit invalidates a prior approval automatically.
  if tg_op = 'UPDATE'
     and old.status = 'approved'
     and (new.title is distinct from old.title or new.payload is distinct from old.payload) then
    new.status = 'pending';
  end if;

  if new.status in ('approved', 'scheduled', 'completed')
     and not public.has_workspace_role(new.workspace_id, array['owner', 'admin']) then
    raise exception 'Only workspace owners or admins may set this record status';
  end if;
  return new;
end;
$$;

drop trigger if exists workspace_records_guard_status on public.workspace_records;
create trigger workspace_records_guard_status
before insert or update of status on public.workspace_records
for each row execute procedure public.guard_workspace_record_status();
