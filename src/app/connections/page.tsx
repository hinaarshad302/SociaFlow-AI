import Link from "next/link";
import { SOCIAL_PLATFORMS } from "@/lib/integrations/platforms";
import "./connections.css";

export default function ConnectionsPage() {
 return <main className="connections-shell">
  <header className="topbar">
   <Link className="brand" href="/"><span className="brand-mark">S</span><span>SociaFlow <b>AI</b></span></Link>
   <nav className="studio-nav"><Link href="/">Command Center</Link><Link href="/content">Content Studio</Link><Link href="/approval-center">Approval Center</Link><Link href="/login">Sign in</Link><Link href="/workspaces">Workspaces</Link><span className="studio-nav-active">Connections</span></nav>
  </header>
  <section className="connections-hero"><span className="eyebrow">STAGE 15 / OFFICIAL PLATFORM INTEGRATIONS</span><h1>Connect your <span>social accounts.</span></h1><p>Manage official platform integrations from one secure workspace. Each connection will use the platform's own authorization screen and the permissions you approve.</p></section>
  <div className="connections-security"><strong>Security first — OAuth is not active yet.</strong><p>This workspace currently documents provider requirements only. No social account is connected, no token is stored, and no publishing action is available. Secure server-side token storage must be configured before OAuth callbacks can safely save credentials.</p></div>
  <section className="connections-grid" aria-label="Social platform integrations">
   {SOCIAL_PLATFORMS.map((platform) => <article className="connection-card" key={platform.id}>
    <div className="connection-card-top"><div className="connection-avatar">{platform.name.slice(0,1)}</div><span className="connection-state">Not connected</span></div>
    <h2>{platform.name}</h2><p className="connection-auth">{platform.auth}</p><p>{platform.access}</p>
    <div className="connection-setup"><strong>Setup required</strong><span>{platform.setup}</span></div>
    <a className="connection-doc-link" href={platform.docs} target="_blank" rel="noreferrer">Official developer documentation ↗</a>
    <button className="connection-disabled" type="button" disabled aria-disabled="true">Connect coming after secure storage setup</button>
   </article>)}
  </section>
  <section className="connections-next"><span className="step-label">NEXT ENGINEERING REQUIREMENT</span><h2>Secure storage before OAuth callbacks</h2><p>The repository currently has no database dependency or persistent token vault. The next implementation step is to choose a production database, add encrypted token storage, and then implement provider-specific OAuth routes with state validation, PKCE where required, callback allowlists, token refresh and disconnect/revocation handling.</p></section>
 </main>;
}
