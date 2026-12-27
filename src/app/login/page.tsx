"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import "./login.css";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function sendMagicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSent(false);

    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/connections`,
        },
      });
      if (authError) throw authError;
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to send sign-in link.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
        <Link className="login-back" href="/">Back to Command Center</Link>
      </header>
      <section className="login-card">
        <span className="eyebrow">SECURE WORKSPACE ACCESS</span>
        <h1>Sign in to <span>SociaFlow AI.</span></h1>
        <p>Enter your email and we will send you a one-time sign-in link. No password is required.</p>
        <form onSubmit={sendMagicLink}>
          <label htmlFor="login-email">Email address</label>
          <input id="login-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          <button type="submit" disabled={loading || !email.trim()}>{loading ? "Sending secure link..." : "Email me a sign-in link"}</button>
        </form>
        {sent && <div className="login-success" role="status">Check your inbox. Your one-time sign-in link has been sent if the email is eligible.</div>}
        {error && <div className="login-error" role="alert">{error}</div>}
        <small>Authentication is handled by Supabase. SociaFlow AI never asks for your email password.</small>
      </section>
    </main>
  );
}
