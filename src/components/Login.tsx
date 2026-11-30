"use client";
import { useState } from "react";
import { api, type Me } from "@/lib/client";

export function Login({ me, error }: { me: Me; error?: string }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [useToken, setUseToken] = useState(!me.oauthEnabled);
  const [err, setErr] = useState(error === "oauth_not_configured" ? "Login-ul GitHub (OAuth) nu e configurat pe server. Folosește un token." : error);

  async function withToken(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(undefined);
    try {
      await api("/api/auth/token", { method: "POST", body: JSON.stringify({ token }) });
      window.location.replace(new URL("/", window.location.href));
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="login">
      {err && <div className="banner">{err}</div>}
      {me.oauthEnabled && (
        <a className="btn primary" href="/api/auth/login" style={{ width: "100%", justifyContent: "center", height: 40 }}>
          Intră cu GitHub
        </a>
      )}
      {me.oauthEnabled && (
        <label className="muted login-toggle">
          <input type="checkbox" checked={useToken} onChange={(e) => setUseToken(e.target.checked)} />
          Folosesc un token personal GitHub
        </label>
      )}
      {useToken && (
        <form onSubmit={withToken}>
          <div className="row">
            <input className="text" type="password" placeholder="ghp_…" value={token} onChange={(e) => setToken(e.target.value)} autoFocus={me.oauthEnabled} />
            <button className="btn" disabled={busy || !token}>Intră</button>
          </div>
          <p className="muted login-hint">
            Creează un{" "}
            <a href="https://github.com/settings/tokens/new?scopes=repo,read:user&description=RemarkMD" target="_blank" rel="noreferrer">token clasic</a>{" "}
            cu scope <code>repo</code> (toate repo-urile) sau un{" "}
            <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">token fine-grained</a>{" "}
            cu <i>Contents: Read and write</i> (doar repo-urile alese).
          </p>
        </form>
      )}
    </div>
  );
}
