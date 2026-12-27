# Workspace access and isolation checks

## Implemented safeguards

- The active workspace ID is a browser-side selection only. It is not an authorization credential.
- The global selector loads only workspaces returned by the authenticated `GET /api/workspaces` endpoint.
- The server derives the user identity from the verified Supabase cookie session; request bodies never choose a user ID or role.
- `requireWorkspaceAccess()` is the reusable server-side guard for workspace-scoped API routes. It checks configuration, verified identity, membership and optional role allowlists.
- Workspace rename (`PATCH /api/workspaces`) permits only verified `owner` and `admin` members. The database RLS policy independently enforces the same role boundary.
- Supabase RLS policies restrict workspace reads and updates to members; the private credential schema remains unavailable to browser roles.

## Manual isolation test plan (requires a configured Supabase project and applied migrations)

1. Sign in as Account A and create Workspace A.
2. Sign in as Account B in a separate browser profile and create Workspace B.
3. Confirm Account A's `GET /api/workspaces` response does not include Workspace B, and vice versa.
4. As Account A, submit `PATCH /api/workspaces` with Workspace B's UUID. Expected: `404`, with no workspace data disclosed.
5. Add an editor membership to a test workspace through a trusted administrative process; confirm editor rename returns `403`.
6. As owner/admin, rename an owned workspace; expected: `200` and the new name.
7. Change the active workspace selector to an ID not returned by the server. On refresh, the selector must discard it and select a workspace the user actually belongs to.

## Not yet verified

No Supabase project could be provisioned under the current free-plan account limit, so these database-backed tests have not been run. The localStorage selection does not scope existing content, approvals, scheduler entries or analytics yet. Every future workspace-scoped API must call `requireWorkspaceAccess()` (or an equally strict guard) and query records by the authorized workspace ID. Do not expose team invitations or cross-workspace data APIs until server-side membership and invitation acceptance are implemented and tested.
