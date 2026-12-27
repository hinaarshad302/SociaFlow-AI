# Supabase setup for SociaFlow AI

This setup provides the persistent user/workspace foundation and a private encrypted-token storage schema. It does not connect any social provider by itself.

## 1. Create a Supabase project

1. Open https://supabase.com/dashboard and create a new project.
2. Save the database password in your own password manager.
3. In Project Settings / API, copy the Project URL and the publishable key.
4. Keep the secret key private. It is server-only and must never use a `NEXT_PUBLIC_` prefix.
5. In Authentication / URL Configuration, add your local callback (for example `http://localhost:3000/auth/callback`) and your production HTTPS callback URL to the allowed redirect URLs.

## 2. Configure local environment

Copy `.env.example` to `.env.local` and fill in:

- `NEXT_PUBLIC_SUPABASE_URL`: your project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: your publishable key.
- `SUPABASE_SECRET_KEY`: your server-only secret key.
- `SOCIAL_TOKEN_ENCRYPTION_KEY`: generate a dedicated 32-byte key with `openssl rand -base64 32`.

Do not send these values in chat, commit them to GitHub, or put the secret/encryption keys in client-side code. Use your hosting provider's encrypted environment-variable settings for production.

## 3. Sign-in flow

The app includes a passwordless email magic-link page at `/login` and a PKCE callback at `/auth/callback`. Configure Supabase Auth email delivery and allowlist the callback URLs above. After a new user confirms the link, the database trigger creates their default workspace and owner membership. The auth callback is for SociaFlow workspace sign-in; it is separate from each social platform's OAuth connection.

## 4. Apply the database migration

Install the Supabase CLI using the official instructions: https://supabase.com/docs/guides/cli

Then, from the repository root:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

Review the migration before applying it to any production database. The migration creates:
- `workspaces` and `workspace_members`, with Row Level Security.
- A trigger that creates a default workspace and assigns its creator as owner.
- `social_connections`, which exposes safe account metadata to workspace members only.
- A non-API-exposed `private` schema for encrypted OAuth tokens, short-lived OAuth transactions and audit events.

## 5. Security model

- Supabase Auth sessions use secure, HTTP-only-compatible cookie handling through `@supabase/ssr`.
- The Next.js 16 `src/proxy.ts` refreshes and verifies session claims.
- The browser uses only the publishable key.
- The server-only admin client uses `SUPABASE_SECRET_KEY`; this key bypasses RLS and must never reach the browser.
- Social access/refresh tokens are encrypted with AES-256-GCM before storage. The encryption key is separate from the Supabase keys.
- Raw provider tokens and OAuth transaction verifiers live in the private schema and are not granted to `anon` or `authenticated`. Service-role-only public RPC functions provide controlled server access without exposing the private schema through the Data API.
- OAuth state is generated from cryptographically secure random bytes and hashed before persistence. PKCE uses S256.

## 6. Workspace API

After applying the migration and configuring Supabase:

- `GET /api/workspaces` returns the current verified user's workspace memberships and safe workspace metadata.
- `POST /api/workspaces` accepts JSON such as `{"name":"Marketing Team"}`; the server derives the owner from the verified session and the database trigger creates the owner membership.
- The API does not accept user IDs, roles, or membership changes from the client. Invitations and role administration need a separate, audited workflow.
- `GET /api/auth/session` returns minimal session status and never returns access tokens or raw claims.

## 7. Current limitations

- No live Supabase project has been linked or migrated by the development agent.
- The login UI, session status endpoint and workspace API are implemented, but cannot be used until Supabase is configured and the migration is applied.
- The migration has not been executed against a real database; review and apply it to your own project.
- Social connection records can be written only by trusted server-side code using the secret key. Add authenticated workspace checks to every such route before use.
- Do not enable provider connection or publishing endpoints until callback allowlists, state consumption, PKCE verification, token refresh/rotation, revocation and audit logging are implemented and tested.
