# SociaFlow AI — Official Social Platform Integrations

## Stage 15 scope
This document tracks official provider requirements for Instagram, Facebook, YouTube, LinkedIn, TikTok, X, Pinterest, Threads and Snapchat. OAuth must use provider authorization screens; SociaFlow AI must never collect social account passwords.

## Verified provider notes
| Platform | Authorization model | Access / review considerations | Official documentation |
|---|---|---|---|
| Instagram | Meta OAuth | API product and permissions depend on Instagram API path; use least-privilege permissions. | https://developers.facebook.com/docs/instagram-platform/ |
| Facebook | Meta OAuth / Graph API | Page actions require appropriate Page token and permissions; some permissions require App Review. | https://developers.facebook.com/docs/graph-api/ |
| YouTube | Google OAuth 2.0 | Private channel data and uploads require user OAuth; server apps should securely store refresh tokens. | https://developers.google.com/youtube/data/guides/authentication |
| LinkedIn | OAuth 2.0 authorization code | Scopes depend on products/partner access enabled for the developer app. | https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow |
| TikTok | Login Kit OAuth 2.0 | Content Posting requires separate scopes; direct posts from unaudited apps are restricted to private viewing. | https://developers.tiktok.com/doc/content-posting-api-get-started |
| X | OAuth 2.0 authorization code with PKCE | User scopes and endpoint availability depend on app access and product tier. | https://docs.x.com/fundamentals/authentication/oauth-2-0/user-access-token |
| Pinterest | OAuth 2.0 authorization code | App approval and Trial/Standard access tiers affect available capabilities. | https://developers.pinterest.com/docs/getting-started/set-up-authentication-and-authorization/ |
| Threads | Threads OAuth | Publishing, replies and insights need corresponding permissions and Meta app access. | https://developers.facebook.com/docs/threads/ |
| Snapchat | Snap OAuth 2.0 | Marketing/Public Profile API access may require allowlisting and business app setup. | https://developers.snap.com/api/marketing-api/Ads-API/Introduction |

## Security requirements before enabling OAuth
1. Use a persistent database and dedicated server-side token vault. The repository currently has no database or token persistence layer.
2. Encrypt access and refresh tokens at rest using a managed key or strong application encryption key stored only in deployment secrets. Never commit secrets.
3. Bind each connection to an authenticated SociaFlow user/workspace. Never trust arbitrary user/workspace IDs supplied by an untrusted callback.
4. Generate cryptographically random, one-time OAuth state; bind it to the initiating user/session/provider, enforce short expiry and consume it once.
5. Use PKCE for providers/clients that require or support it; use S256 and keep the verifier server-side.
6. Validate exact registered redirect URIs, provider identity, callback errors and state before exchanging authorization codes.
7. Exchange codes and refresh tokens only on the server. Never return provider tokens to browser JavaScript or store them in localStorage/sessionStorage.
8. Request least-privilege scopes and show users the permissions requested before redirecting to the provider.
9. Handle token expiry/refresh with locking to avoid concurrent refresh races. Store rotated refresh tokens and expiry metadata.
10. Support disconnect and provider revocation; delete encrypted credentials and mark the connection revoked.
11. Redact tokens, authorization codes, client secrets and PKCE verifiers from logs, errors and analytics.
12. Add audit events for connect, scope changes, refresh failures, disconnect and revocation. Never log token values.
13. Do not enable publishing until provider-specific content validation, account capability checks and separate human approval are in place.

## Current implementation status
- Provider requirements registry and read-only Connections workspace are implemented.
- No provider OAuth flow is active yet.
- No social account is connected and no social token is stored.
- Connect buttons remain disabled intentionally until persistent storage, app credentials and secure callback handling exist.
- CI typecheck/build is required after this change; no live provider OAuth test has been performed.

## Next steps
1. Select and provision a persistent database for user/workspace records and encrypted provider credentials.
2. Add authenticated workspace ownership and token encryption/key management.
3. Implement OAuth infrastructure and one provider at a time, beginning with YouTube/Google OAuth or another provider for which app approval and credentials are available.
4. Add provider-specific account discovery, scope display, refresh, disconnect and revocation.
5. Add publishing only after each provider's official API and review requirements are satisfied.


## Stage 28 — YouTube OAuth first-provider implementation
- Implemented `GET /api/connections/youtube/start?workspaceId=...` for workspace owners/admins only.
- Uses Google Authorization Code OAuth with a random, one-time state value, a 10-minute transaction expiry, PKCE S256 and a server-side encrypted verifier.
- Requests only `youtube.readonly` to identify the authorized channel. This does not grant video upload/publishing permission.
- Callback consumes the state transaction once, verifies the signed-in SociaFlow user matches the initiating user, exchanges the code server-side, and fetches the user's channel through YouTube Data API v3.
- Access and refresh tokens are encrypted with AES-256-GCM before being stored via service-role-only vault RPCs. Safe account metadata is stored separately in `public.social_connections`.
- Existing encrypted refresh token is preserved if Google omits a refresh token on a subsequent authorization.
- Added workspace-scoped `GET /api/connections` for safe metadata only; no token or secret fields are returned.
- Connections UI now enables YouTube only. Other providers remain disabled.
- The current scope is read-only channel access. Do not claim YouTube publishing is enabled; a separate upload scope and Google verification/review may be required.
- Requires Supabase migrations `202612270001_initial_workspace_and_social_connections.sql` and `202612270004_social_connection_audit_rpc.sql`, server environment variables `APP_URL`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `SOCIAL_TOKEN_ENCRYPTION_KEY`, and Supabase settings/secrets.
- No live OAuth test is possible until a Supabase project is configured and a Google OAuth Web client is registered with the exact callback URI.
