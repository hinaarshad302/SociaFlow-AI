# Workspace data isolation
Migration `202612270003_workspace_records.sql` adds a durable workspace record table. Each row has a mandatory workspace_id, category, title, status, JSON payload (maximum 1 MB), creator and timestamps. Indexes support workspace/type and workspace/status retrieval.

RLS is enabled: members can read their workspace rows; owner/admin/editor can create and update; only owner/admin can delete. Insert creator must equal auth.uid(). The API also verifies the current cookie session and workspace membership/role before every operation. It uses the cookie-authenticated Supabase client, not the service-role client.

API:
- GET /api/workspace-records?workspaceId=<uuid>&type=draft&limit=100
- POST JSON {workspaceId,recordType,title,status?,payload?}
- PATCH JSON {workspaceId,recordId,title?,status?,payload?}
- DELETE JSON {workspaceId,recordId} (owner/admin only)

Categories: draft, approval, scheduled_post, analytics_import, campaign.
The active workspace in localStorage is a UI preference only. Server membership checks and database RLS are the authorization boundary.

Migration and API are implemented but not live until applied to a configured Supabase project. Existing Approval Center and Scheduler data remains browser-local; Analytics CSV remains browser-parsed. This release does not silently upload or migrate local browser data.

Isolation test plan (requires two Supabase test accounts):
1. Account A creates Workspace A and a record; Account B creates Workspace B and a record.
2. A requests B's workspace ID: no B data may be returned.
3. A attempts PATCH/DELETE on B's record using A's workspace ID: expected not found.
4. Analyst cannot POST/PATCH/DELETE; editor cannot DELETE.
5. Owner/admin can manage records in their own workspace only.
6. Payload over 1 MB is rejected.
