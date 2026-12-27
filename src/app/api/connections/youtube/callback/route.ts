import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSocialToken, encryptSocialToken } from "@/lib/security/token-vault";
import { hashOAuthState } from "@/lib/security/oauth-pkce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type GoogleTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
  error?: string;
};

function connectionsRedirect(result: "connected" | "error") {
  const appUrl = process.env.APP_URL;
  if (!appUrl) return NextResponse.json({ error: "Application URL is not configured." }, { status: 503 });
  const target = new URL("/connections", appUrl);
  target.searchParams.set("provider", "youtube");
  target.searchParams.set("result", result);
  return NextResponse.redirect(target, { headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (url.searchParams.has("error")) return connectionsRedirect("error");
  if (!code || !state || state.length > 256) return connectionsRedirect("error");

  const user = await getAuthenticatedUser();
  if (!user) return connectionsRedirect("error");

  try {
    const admin = createAdminClient();
    const { data: transactions, error: consumeError } = await admin.rpc("consume_oauth_transaction", {
      p_provider: "youtube",
      p_state_hash: hashOAuthState(state),
    });
    if (consumeError || !Array.isArray(transactions) || transactions.length !== 1) return connectionsRedirect("error");

    const transaction = transactions[0] as {
      user_id: string; workspace_id: string; pkce_verifier_ciphertext: string | null;
      pkce_verifier_iv: string | null; pkce_verifier_auth_tag: string | null; redirect_uri: string;
    };
    if (transaction.user_id !== user.id || !transaction.pkce_verifier_ciphertext ||
        !transaction.pkce_verifier_iv || !transaction.pkce_verifier_auth_tag) {
      return connectionsRedirect("error");
    }

    const verifier = decryptSocialToken({
      ciphertext: transaction.pkce_verifier_ciphertext,
      iv: transaction.pkce_verifier_iv,
      authTag: transaction.pkce_verifier_auth_tag,
      keyVersion: 1,
    });

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.YOUTUBE_CLIENT_ID || "",
        client_secret: process.env.YOUTUBE_CLIENT_SECRET || "",
        redirect_uri: transaction.redirect_uri,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
      cache: "no-store",
    });
    const tokens = await tokenResponse.json() as GoogleTokenResponse;
    if (!tokenResponse.ok || !tokens.access_token) return connectionsRedirect("error");

    const channelResponse = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      cache: "no-store",
    });
    if (!channelResponse.ok) return connectionsRedirect("error");
    const channelData = await channelResponse.json() as {
      items?: Array<{ id?: string; snippet?: { title?: string; customUrl?: string } }>;
    };
    const channel = channelData.items?.[0];
    if (!channel?.id) return connectionsRedirect("error");

    const expiresAt = typeof tokens.expires_in === "number"
      ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
      : null;
    const { data: connection, error: connectionError } = await admin
      .from("social_connections")
      .upsert({
        workspace_id: transaction.workspace_id,
        provider: "youtube",
        provider_account_id: channel.id,
        account_name: channel.snippet?.title || "YouTube channel",
        account_username: channel.snippet?.customUrl || null,
        scopes: (tokens.scope || "https://www.googleapis.com/auth/youtube.readonly").split(" "),
        status: "pending",
        expires_at: expiresAt,
        connected_by: user.id,
        updated_at: new Date().toISOString(),
      }, { onConflict: "workspace_id,provider,provider_account_id" })
      .select("id")
      .single();
    if (connectionError || !connection) return connectionsRedirect("error");

    const previous = await admin.rpc("read_social_connection_secret", { p_connection_id: connection.id });
    const previousSecret = Array.isArray(previous.data) ? previous.data[0] : null;
    const refresh = tokens.refresh_token
      ? encryptSocialToken(tokens.refresh_token)
      : previousSecret?.refresh_token_ciphertext
        ? {
            ciphertext: previousSecret.refresh_token_ciphertext as string,
            iv: previousSecret.refresh_token_iv as string,
            authTag: previousSecret.refresh_token_auth_tag as string,
          }
        : null;
    const accessToken = encryptSocialToken(tokens.access_token);
    const { error: secretError } = await admin.rpc("store_social_connection_secret", {
      p_connection_id: connection.id,
      p_access_token_ciphertext: accessToken.ciphertext,
      p_access_token_iv: accessToken.iv,
      p_access_token_auth_tag: accessToken.authTag,
      p_refresh_token_ciphertext: refresh?.ciphertext ?? null,
      p_refresh_token_iv: refresh?.iv ?? null,
      p_refresh_token_auth_tag: refresh?.authTag ?? null,
      p_encryption_key_version: 1,
      p_token_type: tokens.token_type || "Bearer",
    });
    if (secretError) {
      await admin.from("social_connections").update({ status: "error" }).eq("id", connection.id);
      return connectionsRedirect("error");
    }

    await admin.from("social_connections").update({ status: "connected" }).eq("id", connection.id);
    await admin.rpc("log_social_connection_event", {
      p_workspace_id: transaction.workspace_id,
      p_connection_id: connection.id,
      p_actor_user_id: user.id,
      p_event_type: "connected",
      p_details: { provider: "youtube", scopes: (tokens.scope || "").split(" ").filter(Boolean) },
    });

    return connectionsRedirect("connected");
  } catch {
    return connectionsRedirect("error");
  }
}
