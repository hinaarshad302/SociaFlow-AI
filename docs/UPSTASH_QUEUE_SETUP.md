# Upstash durable queue setup

SociaFlow includes an optional server-only Redis persistence adapter for publishing jobs. It is intentionally not connected to the public Scheduler UI yet: a durable queue must not accept jobs until authenticated workspace ownership and a server-verified approval record are enforced by the API route.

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

## Not enabled yet — required security work

The adapter is infrastructure only. The current browser Scheduler still uses localStorage. Do not expose these functions through an API until all of the following exist:

1. Verified server-side user identity and workspace membership for every request.
2. Server-side approval records; never trust a client-supplied `approvalStatus` boolean.
3. Ownership checks for job reads, edits and cancellations.
4. A signed, authenticated worker/cron endpoint with atomic job claiming, retries, dead-letter handling and duplicate-publish protection.
5. Official platform OAuth tokens stored encrypted and platform-specific publishing permissions verified.

No post is published by this adapter. A queue record is not proof that a platform API will accept the post.
