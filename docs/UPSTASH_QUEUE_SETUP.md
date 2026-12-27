# Upstash durable queue setup

SociaFlow includes an optional server-only Redis persistence adapter for publishing jobs. The Scheduler can use it through authenticated API routes when Supabase and Upstash are configured. The API requires verified workspace membership and a persisted approved record whose draft and platforms exactly match the scheduled request.

## Free-tier option

Upstash currently lists a Redis Free plan at $0/month with one database, 250 MB data, 500K commands/month and 10 GB monthly bandwidth. Limits can change; check the official [Upstash Redis pricing page](https://upstash.com/pricing/redis) before creating a database. Adding a payment method changes the account's free resources to paid plans, so do not add a card just to test this project.

## Create the database

1. Open [Upstash Console](https://console.upstash.com/) and sign in.
2. Create a Redis database on the Free plan. Choose a region reasonably close to your Vercel deployment.
3. Open the database's **REST API** connection details.
4. Copy the HTTPS REST URL and the standard REST token.
5. Add these as server-side environment variables in your local `.env.local` and your hosting provider:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

Never use a `NEXT_PUBLIC_` prefix for the token. Never commit real credentials or paste them into chat, issues or source code.

## What the adapter provides

File: `src/lib/persistence/upstash-queue.ts`

- Server-only Redis client; browser bundles cannot import it.
- Durable job records stored as JSON.
- A sorted-set index ordered by scheduled timestamp.
- Idempotency reservation per workspace and job ID.
- Atomic record/index writes using Redis transactions.
- Workspace-scoped reads and cancellation checks.
- Bounded list reads (maximum 500 jobs per request).

## Implemented API boundary and remaining production work

The API boundary now implements verified session/membership, a server-side approved workspace record with exact draft/platform matching, and workspace-scoped job listing/cancellation. Remaining before production publishing:

1. A signed, authenticated worker/cron endpoint with atomic job claiming, retries, dead-letter handling and duplicate-publish protection.
2. Official platform OAuth tokens stored encrypted and platform-specific publishing permissions verified.
3. Runtime tests with a configured Supabase project and Upstash credentials, including cross-workspace isolation and duplicate scheduling.
4. Operational monitoring, rate limits and recovery procedures.

No post is published by this adapter. A queue record is not proof that a platform API will accept the post.
