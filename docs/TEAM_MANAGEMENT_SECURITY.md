# Team management and invitation security

## Member management API

`GET /api/workspace-members?workspaceId=<uuid>`
- Requires a verified Supabase session and owner/admin membership.
- Returns member IDs, roles, join timestamps and account email addresses.
- Requires server-only `SUPABASE_SECRET_KEY` to resolve member emails.

`PATCH /api/workspace-members`
- Body: `{ "workspaceId": "...", "memberUserId": "...", "role": "admin|editor|analyst" }`.
- Owners can change non-owner member roles.
- Admins can change editor/analyst roles only.
- Users cannot change their own role; owner role cannot be assigned through this endpoint.

`DELETE /api/workspace-members`
- Body: `{ "workspaceId": "...", "memberUserId": "..." }`.
- Owners can remove non-owner members.
- Admins can remove editor/analyst members only.
- Self-removal and owner removal are rejected.

All endpoints derive the caller from the verified cookie session and re-check membership server-side. The service-role client is used only after those checks and never in browser code.

## Invitation database foundation

Migration `202612270002_workspace_team_management.sql` creates a private invitation table with role constraints, expiry, accepted/revoked timestamps and a unique token hash. Raw invitation tokens must never be stored.

## Intentionally not enabled yet

There is no invitation creation, email delivery, or token-acceptance endpoint yet. Those pieces must be released together with:
- A verified email provider and sender domain.
- Cryptographically random single-use tokens; only SHA-256 hashes stored.
- Atomic consume/expiry checks and email identity match.
- Rate limits, audit events, revocation and replay protection.
- A membership insert that cannot create or replace an owner.

## Configuration

Set `SUPABASE_SECRET_KEY` only as a server-side environment variable. Never use a `NEXT_PUBLIC_` prefix and never expose it in browser code or logs.
