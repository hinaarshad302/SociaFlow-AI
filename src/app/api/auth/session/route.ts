import { getAuthenticatedUser, isSupabaseAuthConfigured } from "@/lib/supabase/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Safe session status endpoint for the client UI.
 * It never accepts a user ID from the request and never exposes tokens/claims.
 */
export async function GET() {
  if (!isSupabaseAuthConfigured()) {
    return Response.json(
      { configured: false, authenticated: false, user: null, notice: "Sign-in is unavailable until Supabase URL and publishable key are configured." },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const user = await getAuthenticatedUser();
  return Response.json(
    { configured: true, authenticated: Boolean(user), user: user ? { id: user.id, email: user.email } : null },
    { status: 200, headers: { "Cache-Control": "no-store", Vary: "Cookie" } },
  );
}
