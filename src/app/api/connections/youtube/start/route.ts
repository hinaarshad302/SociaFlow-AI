import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-access";
import { createOAuthState, createPkcePair, hashOAuthState } from "@/lib/security/oauth-pkce";
import { encryptSocialToken } from "@/lib/security/token-vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function callbackUri(): string {
  const appUrl = process.env.APP_URL;
  if (!appUrl) throw new Error("APP_URL is not configured.");
  const base = new URL(appUrl);
  if (base.protocol !== "https:" && base.hostname !== "localhost") {
    throw new Error("APP_URL must use HTTPS outside localhost.");
  }
  return new URL("/api/connections/youtube/callback", base).toString();
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId") || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workspaceId)) {
    return NextResponse.json({ error: "A valid workspace is required." }, { status: 400 });
  }

  const access = await requireWorkspaceAccess(workspaceId, ["owner", "admin"]);
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

  const clientId = process.env.YOUTUBE_CLIENT_ID;
  if (!clientId || !process.env.YOUTUBE_CLIENT_SECRET) {
    return NextResponse.json({ error: "YouTube OAuth credentials are not configured on the server." }, { status: 503 });
  }

  try {
    const redirectUri = callbackUri();
    const state = createOAuthState();
    const pkce = createPkcePair();
    const encryptedVerifier = encryptSocialToken(pkce.verifier);
    const admin = createAdminClient();
    const { error } = await admin.rpc("create_oauth_transaction", {
      p_user_id: access.user.id,
      p_workspace_id: workspaceId,
      p_provider: "youtube",
      p_state_hash: hashOAuthState(state),
      p_pkce_verifier_ciphertext: encryptedVerifier.ciphertext,
      p_pkce_verifier_iv: encryptedVerifier.iv,
      p_pkce_verifier_auth_tag: encryptedVerifier.authTag,
      p_redirect_uri: redirectUri,
      p_expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    if (error) throw new Error("Unable to create a secure OAuth transaction.");

    const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorize.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/youtube.readonly",
      access_type: "offline",
      include_granted_scopes: "true",
      prompt: "consent",
      state,
      code_challenge: pkce.challenge,
      code_challenge_method: "S256",
    }).toString();

    return NextResponse.redirect(authorize, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "YouTube connection could not be started. Check server OAuth and database configuration." }, { status: 503 });
  }
}
