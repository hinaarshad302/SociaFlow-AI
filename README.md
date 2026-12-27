# SociaFlow AI

**One Platform. Every Social. Powered by AI.**

SociaFlow AI is an AI-powered social media management workspace. Its AI Manager coordinates specialist agents for strategy, content production, preliminary compliance screening and source-grounded public-web research. Human approval remains required before any external action.

## Current implementation

### Platform foundation and agent orchestration
- Next.js 16, React 19 and TypeScript application.
- Gemini provider isolated behind a central model factory.
- Specialist registry with 20 role definitions.
- Gemini-assisted agent planning with a deterministic rule-based fallback.
- Dependency-aware workflow graph and parallel execution waves.
- Per-agent completed/failed outcomes and overall completed/partial/failed status.
- Validated server API route and responsive Command Center.

### Content Studio
- Brief form for brand, audience, tone, format, language, voiceover direction and destination platforms.
- Multi-agent content package generation with editable combined output and copy-to-clipboard.
- Production prompts for images, videos, SEO, hashtags, captions and voiceover scripts.
- A **Review in Compliance** action transfers the draft and selected platforms to the Compliance workspace using temporary browser session storage.
- Drafts are not persisted across reloads or devices. Media prompts are not actual generated media files.

### Stage 8 — Preliminary compliance screening
- Text-only screening API at `POST /api/compliance`.
- Compliance workspace at `/compliance`.
- Deterministic checks for possible personal contact details, absolute medical claims, guaranteed financial outcomes, artificial engagement, unverified scarcity claims, third-party media rights and sponsorship disclosure indicators.
- Findings include severity, explanation and suggested remediation.
- Curated official policy-reference links for Instagram, Facebook, Threads, YouTube, LinkedIn, TikTok, X, Pinterest and Snapchat.

Limitations:
- This is a preliminary keyword/pattern screen, not legal advice, a moderation decision or a guarantee of compliance.
- A flag is not proof of a violation; no flags is not approval.
- The scanner reviews text only, not media, landing pages or linked destinations.
- The official policy links are a starting-point catalog, not live policy retrieval or continuous monitoring.
- The region field is contextual; jurisdiction-specific legal rules are not yet applied.

### Stage 9 — Live research and trend intelligence
- Research workspace at `/research`.
- Validated research API at `POST /api/research`.
- Uses Google Search grounding through the existing `@ai-sdk/google` provider and configured Gemini API key; no separate search API key is required for this implementation.
- Research modes: trend intelligence, topic research, public competitor research and hashtag discovery.
- User controls for platforms, region/market and timeframe.
- Report generation instructs the model to separate source facts, interpretation and recommendations, and not invent metrics or imply private account access.
- The API returns URL sources exposed by the Google provider, deduplicated and capped at 12, plus the retrieval timestamp.
- Source publication dates are not guaranteed by the provider's URL-source list; the app shows retrieval time and tells users to verify publication dates at the source.
- Search coverage is not exhaustive. Important claims must be checked at the linked pages.


### Stage 10 — Gemini Image Studio
- Image creation workspace at `/image-studio`.
- Validated image-generation endpoint at `POST /api/images/generate`.
- Uses the direct Google provider's `google.image(...)` model factory with AI SDK `generateImage()`.
- Default image model: `gemini-3.1-flash-image-preview`, configurable with `GEMINI_IMAGE_MODEL`.
- User chooses a creative prompt and a supported aspect ratio (1:1, 4:5, 9:16 or 16:9), then explicitly starts generation.
- Returns the generated image as a browser preview with a download action.
- No image is generated automatically while opening the page. API usage may incur provider charges or consume quota; users should check their Google AI account pricing and limits.
- Generated images remain in browser memory for the current page session. They are not uploaded to persistent storage or included in the Content Studio draft automatically.
- Human review is required for accuracy, text rendering, trademark/likeness rights and brand suitability before external use.

### Stage 11 — Gemini Omni Video Studio
- Video creation workspace at `/video-studio`.
- Start endpoint at `POST /api/videos/generate`; job status endpoint at `GET /api/videos/status?interactionId=...`.
- Uses the Gemini Interactions API with `gemini-omni-1.2-flash` by default, configurable through `GEMINI_VIDEO_MODEL`.
- Supports text-to-video prompts, 6/8/10/12/15-second clips, vertical 9:16 or landscape 16:9, and 360p/720p/1080p/4K output settings.
- Uses background interactions and polling so the browser can track a long-running generation job.
- Requests inline MP4 delivery and returns the generated clip for browser playback and download when the provider returns inline video bytes.
- User must explicitly tick the paid-usage consent control before the app will submit a generation request.
- Gemini Omni video generation requires an eligible paid Gemini API project/model access; actual quota, billing, supported resolution and availability are controlled by Google. Check current account pricing and limits before generating.
- A generation job is retained by Google according to its Interactions API retention rules; SociaFlow does not yet keep a permanent video library. The MP4 is held in the browser session after retrieval.
- If Google returns only a protected file URI rather than inline video bytes, this version reports that limitation instead of pretending a playable asset was delivered.
- Video generation is experimental and provider behavior may change. Human review is required before publishing.

### Stage 12 — Gemini Voiceover & Subtitle Studio
- Voice workspace at `/voice-studio`.
- Validated audio generation endpoint at `POST /api/audio/generate`.
- Uses the Gemini Interactions API on `v1beta` with `gemini-3.8-flash-lite-tts` by default; configurable through `GEMINI_TTS_MODEL`.
- Supports a curated selection of prebuilt voices, editable delivery style, and multilingual text input including Urdu and English (the model detects language from the script).
- Requires explicit user confirmation before a generation request that may consume paid quota or incur charges.
- Returns WAV audio for in-browser playback and download when the provider returns audio data.
- Includes editable script-based SRT export with estimated sentence timings. These are not speech-aligned captions; review and synchronize them in a video editor.
- Uses `store: false` for the TTS interaction. SociaFlow does not persist generated audio or scripts; audio is held in browser memory for the current page session.
- Model availability, account verification, quota, billing and language quality depend on Google. Check the current Google AI Studio model access and pricing before generating.
- Voice names are prebuilt voice IDs with documented vocal characteristics, not guaranteed gender identities. Only use voices and scripts you have rights to use.

### Stage 13 — SEO & Platform Optimization
- Optimization workspace at `/seo-optimizer`.
- Validated endpoint at `POST /api/seo/optimize`.
- Adapts supplied source content into distinct versions for Instagram, Facebook, YouTube, TikTok, LinkedIn, X, Pinterest, Threads and Snapchat.
- Inputs include brand, target audience, primary keyword, campaign objective, output language and brand voice.
- Output instructions cover platform-native hooks, captions, titles/descriptions, search-intent phrases, relevant hashtags, CTAs, YouTube tags, Pinterest copy, optional image alt text and a factual QA checklist.
- Content Studio includes an **Optimize for platforms** handoff using temporary browser session storage.
- The optimizer is content-focused: it does not query live keyword-volume databases, social search rankings, private account analytics or audience insights. It does not promise reach, ranking or virality.
- No volatile platform character caps are hard-coded as guaranteed rules. The AI is instructed to treat length suggestions as editorial guidance and users must verify final limits in each platform's current composer or API documentation.
- The optimizer creates drafts only; it does not publish or schedule posts. Human review remains required.

### Stage 14 — QA & Human Approval Center
- Approval workspace at `/approval-center`.
- Validated editorial review endpoint at `POST /api/quality/review`, using the registered Quality Assurance specialist.
- Content Studio and SEO Optimizer can hand drafts into the approval queue with selected platform destinations.
- Includes draft queue, selected-draft inspection, deterministic checks for common unresolved placeholders and draft length, AI-assisted editorial assessment, reviewer notes, internal approve/request-changes decisions and a local decision history.
- Draft decisions are internal workflow records only. An approved item is not published, scheduled, sent or distributed.
- The current approval ledger is stored in the user's browser `localStorage` on that device/browser. It is not a shared team ledger, server database, secure compliance archive or cross-device sync. Clearing browser data can remove it.
- AI QA is an editorial aid only. It cannot establish factual truth, legal compliance or current platform-policy compliance. Human verification remains required.

## Important product limitations

Not yet implemented or verified:
- No OAuth connection to social accounts, private analytics, inbox actions, scheduling or publishing.
- Voiceover generation is implemented in Voice Studio. Speech-aligned subtitle timing, persistent asset storage and automatic handoff between media studios and Content Studio are not yet implemented.
- No server-side persistent workflow history, draft storage or shared team approval ledger; Stage 14's current approval history is browser-local only. Team workspaces, subscriptions and billing are not implemented.
- Research results are generated from public web search grounding; they are not a complete market database and do not expose private competitor or account data.
- The application has not yet completed full local browser QA. GitHub Actions provides automated type checking and production-build validation.

## Tech stack

- Next.js 16
- React 19
- TypeScript
- Vercel AI SDK
- Google Gemini via `@ai-sdk/google`
- Google Search grounding via the Google provider tool
- Zod request validation

The primary model is configured through `GEMINI_MODEL`; the default is `gemini-3.8-flash`. Google Search grounding availability depends on the configured Gemini model and Google API support.

## Local setup

Requirements: Node.js 22 or later, npm, and a Google Gemini API key from Google AI Studio.

1. Clone:
```bash
git clone https://github.com/hinaarshad302/SociaFlow-AI.git
cd SociaFlow-AI
```

2. Install:
```bash
npm install
```

3. Create `.env.local` from `.env.example`, then add your own key:
```env
GEMINI_API_KEY=your_actual_key_here
GEMINI_MODEL=gemini-3.8-flash
```

4. Start:
```bash
npm run dev
```

5. Open `http://localhost:3000`.

Run checks:
```bash
npm run typecheck
npm run build
```

Never commit `.env.local`, API keys, OAuth tokens or private credentials.

## Human approval and data integrity

- Draft creation and research do not publish or send content.
- Human approval is required before publishing, messaging, spending money, changing account settings or taking irreversible external actions.
- Analytics and trend metrics must not be fabricated.
- Research reports must distinguish verified source information, interpretation, and unknowns.
- Never claim account access unless an official integration has been connected and tested.

## Planned next stages

1. Add secure social OAuth integrations through official platform APIs and permission scopes.
2. Add server-side persistent drafts, media assets, review history and team workspaces.
3. Add approval-controlled scheduling and publishing after each platform integration is verified.
4. Add analytics from real connected account data, reporting and campaign optimization.
5. Add billing, subscription controls, audit logs and enterprise administration.

## License

No license has been added yet. All rights and reuse permissions remain reserved by the repository owner until a license is selected.

### Stage 15 — Official social account integration foundation
- Added a read-only Connections workspace at `/connections` covering Instagram, Facebook, YouTube, LinkedIn, TikTok, X, Pinterest, Threads and Snapchat.
- Added a typed provider registry and a provider requirements/security plan in `docs/PLATFORM_INTEGRATIONS.md`.
- Provider notes are based on official developer documentation and highlight product access, scopes, app review and audit requirements.
- OAuth connect actions are intentionally disabled. The repository has no database, authenticated workspace ownership or encrypted token vault yet; enabling callbacks before those controls exist would put user credentials at risk.
- No social account is connected and no provider token is stored. This stage is an integration foundation, not a completed OAuth integration.
- Next: choose and provision persistent storage, add authenticated workspace ownership and token encryption, then implement one provider OAuth flow at a time.

### Stage 15 — Supabase workspace and credential-vault foundation
- Added Supabase SSR/browser/server clients using the official `@supabase/ssr` cookie-based Next.js pattern.
- Added passwordless email magic-link sign-in at `/login`, a PKCE auth callback and verified server-side user/workspace role helpers.
- Added the Next.js 16 `src/proxy.ts` session-refresh layer; it safely leaves the public app available when Supabase environment variables are not configured.
- Added a server-only admin client using `SUPABASE_SECRET_KEY`; it is never exposed to browser code.
- Added AES-256-GCM token encryption and cryptographically secure OAuth state/PKCE S256 helpers.
- Added a Supabase SQL migration for workspaces, workspace membership, RLS policies, safe social-account metadata, private encrypted-token storage, OAuth transactions and audit events. Service-role-only RPC functions access the private vault without exposing its schema through the Data API.
- Added setup instructions in `docs/SUPABASE_SETUP.md` and documented the required environment variables in `.env.example`.
- No Supabase project has been connected and no migration has been executed against a live database. The next step is owner-side Supabase project setup, then authentication UI and provider-specific OAuth routes.


## Stage 16 — Publishing scheduler foundation
- Publishing workspace at `/scheduler` with destination selection, future date/time validation, local queue listing and local cancellation.
- Validated request endpoint at `POST /api/publishing/schedule`; validates content length, supported destinations, future ISO timestamp, timezone, internal approval marker and idempotency UUID.
- Approval Center exposes **Send to Scheduler** only after an internal approval decision; the draft is handed off through temporary browser session storage.
- Queue records are stored in browser `localStorage` on the current device only. This is a prototype queue, not a durable server-side scheduler, background worker or cross-device calendar.
- The API endpoint validates a schedule request but does not persist a server job, call a social API or publish content. Client-provided approval status is not a secure authorization boundary; production must verify approval server-side.
- No social platform OAuth credentials or publishing integrations are active. External publishing remains disabled pending durable storage, authenticated users, official platform permissions and worker infrastructure.
- Scheduler queue backup can be exported as versioned JSON and imported only when the product marker and format version are supported. Import includes structural validation, invalid-entry skipping, duplicate-ID protection, a 2 MB file cap and a 1,000-entry queue cap. Backups remain user-managed files; localStorage is still device/browser-specific.


### Stage 17 — CSV analytics workspace
- Added an Analytics workspace at `/analytics` and linked it from the Command Center.
- Imports user-supplied CSV files in the browser; required columns are platform, date, post, impressions, reach, likes, comments, shares and clicks.
- Calculates totals, engagement rate and per-platform breakdown from imported rows only.
- Validates required headers, dates and file size; no fabricated demo metrics are presented as real account data.
- CSV parsing stays in the browser and is not uploaded to the application server.
- This is an import/reporting foundation, not a live social account analytics integration. Platform exports may use different column names and need to be mapped to the required template.


### Stage 18 — Durable queue storage adapter (infrastructure foundation)
- Added a server-only Upstash Redis adapter at `src/lib/persistence/upstash-queue.ts`.
- Supports durable job records, scheduled-time sorted-set indexing, per-workspace idempotency reservations, transactional record/index writes, workspace-filtered reads and cancellation.
- Added `@upstash/redis` and optional server-only `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` environment variables.
- Added `docs/UPSTASH_QUEUE_SETUP.md` with free-tier setup guidance and security requirements.
- The adapter is not yet connected to public Scheduler endpoints. Authentication, server-verified approvals, workspace ownership, atomic worker claiming/retries and official platform OAuth must be completed before enabling it.
- The browser Scheduler remains localStorage-based until those protections are in place. No social post is published by this stage.


### Stage 19 — Authentication security foundation
- Added a no-store session status endpoint at `GET /api/auth/session`; it exposes only whether Supabase auth is configured, whether the current session is authenticated, and minimal user id/email metadata.
- Verified server-side identity resolution fails closed when Supabase is unavailable, cookies are invalid or the auth provider errors.
- No session tokens or raw claims are returned to the browser.

### Stage 20 — Workspace management API foundation
- Added `GET /api/workspaces` to list only the authenticated user's workspace memberships and safe workspace metadata through Supabase Row Level Security.
- Added `POST /api/workspaces` to create a workspace for the verified session user; the request accepts only a workspace name (1–100 characters), never a client-supplied owner/user ID.
- The database trigger assigns the creator the owner role. Membership invitations and role changes are intentionally not exposed yet.
- Both endpoints fail closed when Supabase is not configured or the user is not authenticated, and responses are marked no-store.
- Requires the existing Supabase migration to be applied to a live project. No live database integration test has been run because no Supabase project is connected.


### Stage 20 — Workspace management and dashboard
- Added authenticated workspace endpoints: `GET /api/workspaces` lists the signed-in user's memberships; `POST /api/workspaces` creates a workspace for the verified session user.
- Added the `/workspaces` dashboard with session-aware states, workspace listing, workspace creation, owner/member role display, and sign-out.
- Dashboard calls the server session-status endpoint and does not expose Supabase access tokens or claims.
- Workspace creation accepts only a name; owner identity is derived server-side and the database trigger assigns the owner membership.
- The dashboard is responsive and includes clear setup guidance when Supabase is not configured.
- Live listing/creation still requires a configured Supabase project and the SQL migration. No live database test has been performed.


### Stage 21 — Workspace context and settings foundation
- Added a global active-workspace selector. Its selected workspace ID is stored in browser local storage for convenience only; it is not an authorization token.
- The selector is populated from the authenticated server-side workspace list and rejects stale or non-member selections on refresh.
- Added workspace rename through `PATCH /api/workspaces`, restricted to verified owner/admin members. Supabase row-level security independently enforces the same role boundary.
- Added reusable `requireWorkspaceAccess()` server guard for future workspace-scoped routes. It verifies the cookie session and membership and can enforce role allowlists.
- Added a workspace isolation test plan in `docs/WORKSPACE_SECURITY_CHECKLIST.md`.
- No invitation email/acceptance flow is claimed as implemented. Existing draft, approval, scheduler and analytics data are not yet partitioned by workspace.
- Database-backed isolation tests remain pending because no Supabase project is currently configured and the migration has not been applied.


### Stage 22 — Team member management and invitation security foundation
- Added owner/admin-only `GET /api/workspace-members` to list existing members and resolve account emails using the server-only Supabase admin client.
- Added role updates and member removal with server-verified caller identity, workspace membership, and role hierarchy. Owners cannot be changed or removed through these endpoints; users cannot change or remove themselves. Admins can manage editors/analysts only.
- Added team management controls to the Workspaces dashboard.
- Added private invitation storage migration `202612270002_workspace_team_management.sql`, storing only unique token hashes with expiry/accept/revoke fields.
- Invitation sending and acceptance are intentionally not enabled until a verified email provider, atomic one-time token consumption, rate limits and audit logging are implemented.
- Member management requires server-only `SUPABASE_SECRET_KEY`. Never expose this secret to the browser.
- Supabase database migration and live account/role tests remain pending because no project is currently configured. Existing content, approvals, scheduler and analytics are not yet workspace-partitioned.


### Stage 23 — Workspace data isolation foundation
- Added `public.workspace_records` with mandatory workspace ownership, typed record categories (draft, approval, scheduled_post, analytics_import, campaign), status, JSON payload limit, indexes and timestamps.
- Enabled RLS: members can read only their workspace records; owner/admin/editor can create and update; owner/admin can delete.
- Restricted authenticated column grants so workspace_id, record_type and created_by cannot be modified after insert; a database trigger maintains updated_at.
- Added `/api/workspace-records` GET/POST/PATCH/DELETE. Every operation verifies the signed-in session and membership/role, and filters writes by both record and workspace IDs.
- Added typed browser helper `src/lib/workspaces/records-client.ts`.
- Existing approval and scheduler queues remain browser-local and analytics CSV remains browser-parsed. No automatic upload or migration is performed.
- Migration must be applied to a configured Supabase project before the record API can operate. Cross-account isolation tests remain pending.


### Stage 24 — Workspace-backed Approval Center
- Approval Center now reads approval records from the selected workspace through the authenticated workspace records API.
- New drafts can be saved to the workspace; owners/admins can record approval decisions and delete persisted approval records, while editors can prepare and save drafts and analysts remain read-only.
- Existing browser-local approvals are preserved as a separate local queue. An explicit import action migrates those drafts into the active workspace; no silent upload occurs.
- If workspace storage is not configured or the migration is not applied, the page falls back to browser-local mode and displays the storage limitation.
- A local draft received while database mode is active must be saved to the workspace before it becomes durable.
- Live Supabase and two-account tenant-isolation tests remain pending because no Supabase project is configured.


### Stage 25 — Workspace-secured durable Scheduler foundation
- Added `POST /api/publishing/jobs` to require a verified Supabase session, workspace membership, a persisted approval record with status `approved`, and an exact match between approved draft/platforms and the requested schedule before writing to Upstash.
- Added workspace-scoped `GET /api/publishing/jobs` and `DELETE /api/publishing/jobs` routes. Job cancellation verifies workspace ownership and only cancels active scheduled jobs.
- Connected Approval Center handoff to pass the persisted approval record ID; the Scheduler now loads and cancels durable jobs when Supabase and Upstash are configured.
- Drafts without a persisted workspace approval remain in the explicitly labelled browser-local planning queue. Existing local queue backups remain available.
- Important: durable queue storage is implemented, but no background worker/cron, atomic claim/retry/dead-letter flow, platform OAuth, or social publishing is active. A queued job will not publish automatically.
- Runtime verification is pending because this environment has not connected a Supabase project or configured the Upstash credentials.


### Stage 26 — Authenticated background queue worker foundation
- Added `GET/POST /api/publishing/worker`, protected by a constant-time comparison of the Bearer token against server-only `CRON_SECRET`. Vercel Cron invokes the GET route; manual POST invocation uses the same authentication.
- Added `vercel.json` to invoke the worker once per minute and documented the required `CRON_SECRET` environment variable in `.env.example`.
- Added an atomic Redis Lua claim operation: due jobs move from the scheduled sorted set to a processing lease set and are marked processing in one Redis operation, preventing two workers from claiming the same queued job simultaneously.
- Added a five-minute processing lease. If a worker crashes, the next claim pass returns expired processing jobs to the due queue for another verification attempt.
- Worker re-checks the workspace approval record and exact approved draft/platform list before progressing a job.
- Because no official social publishing provider is connected, verified jobs stop in `awaiting_publisher`; jobs with revoked/missing/mismatched approval become `failed`. The worker explicitly reports `published: 0` and never pretends a post was sent.
- Production publishing, provider-specific retries, dead-letter operations, OAuth token retrieval, platform rate-limit handling and live runtime tests remain pending. Configure `CRON_SECRET`, Supabase and Upstash in the deployment environment before enabling the cron.


### Stage 27 — Workspace Publishing Monitor
- Added `/publishing-monitor` with workspace-scoped job history, status filters, summary counts, timestamps, target platforms and failure details.
- Extended the Redis queue with a history sorted set so completed, cancelled, failed and awaiting-publisher jobs remain visible after leaving the active scheduled queue.
- Added a Redis Lua retry operation that atomically changes only a failed job back to scheduled state.
- Added authenticated `PATCH /api/publishing/jobs` retry handling. It checks workspace membership and re-verifies the persisted approval record and exact draft/platform match before retrying.
- Retry is intentionally limited to failed jobs. Jobs in `awaiting_publisher` cannot be retried until official platform publishing integration is available.
- Scheduler now filters the durable list to active scheduled jobs; the Monitor displays full history.
- Live tests still require Supabase and Upstash configuration. No publishing is performed by the monitor or retry action.


### Stage 28 — YouTube OAuth first-provider foundation
- Added workspace owner/admin-only Google OAuth authorization start and callback routes for YouTube.
- Uses one-time hashed state, a 10-minute expiry, PKCE S256 and server-side encrypted PKCE verifier storage.
- Requests the least-privilege `youtube.readonly` scope and fetches the authorized channel metadata through YouTube Data API v3.
- Encrypts access/refresh tokens using AES-256-GCM and stores them through service-role-only vault RPCs; browser APIs expose only safe connection metadata.
- Added workspace-scoped `GET /api/connections` and updated Connections UI to show connected YouTube channels. Other platform connect actions remain disabled.
- Added a narrow service-role-only audit RPC migration for private connection events.
- YouTube publishing is NOT enabled by this read-only scope. Upload permission, Google OAuth app verification where required, provider-specific publishing logic and human approval remain separate work.
- Requires Supabase migrations, `APP_URL`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `SOCIAL_TOKEN_ENCRYPTION_KEY`, and a Google OAuth Web client with the exact redirect URI `/api/connections/youtube/callback`.
- No live OAuth flow has been tested; Supabase and Google OAuth credentials have not yet been configured in this environment.
