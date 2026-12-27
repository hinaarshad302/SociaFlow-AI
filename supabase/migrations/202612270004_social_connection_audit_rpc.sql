-- Expose a narrow service-role-only RPC for audit events in the private schema.
create or replace function public.log_social_connection_event(
  p_workspace_id uuid,
  p_connection_id uuid,
  p_actor_user_id uuid,
  p_event_type text,
  p_details jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.social_connection_events (
    workspace_id, connection_id, actor_user_id, event_type, details
  ) values (
    p_workspace_id, p_connection_id, p_actor_user_id, p_event_type, coalesce(p_details, '{}'::jsonb)
  );
$$;

revoke all on function public.log_social_connection_event(uuid,uuid,uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.log_social_connection_event(uuid,uuid,uuid,text,jsonb) to service_role;
