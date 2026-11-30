"use client";
import { useState } from "react";
import { api, type Me } from "@/lib/client";

export function Login({ me, error }: { me: Me; error?: string }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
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
    <div className="page" style={{ maxWidth: 480 }}>
      <div className="card">
        <h1 className="title">Comments MD</h1>
        <p className="muted">Comentarii ca în Google Docs pe fișiere Markdown. Tot ce scrii ajunge ca commit în GitHub.</p>
        {err && <div className="banner">{err}</div>}
        {me.oauthEnabled && (
          <a className="btn primary" href="/api/auth/login" style={{ width: "100%", justifyContent: "center", height: 40 }}>
            Intră cu GitHub
          </a>
        )}
        <form onSubmit={withToken} style={{ marginTop: me.oauthEnabled ? 24 : 8 }}>
          <label className="muted" style={{ fontSize: 13 }}>
            {me.oauthEnabled ? "sau cu un " : "Intră cu un "}
            token personal GitHub (PAT)
          </label>
          <ul className="muted" style={{ fontSize: 13, margin: "6px 0 0", paddingLeft: 18 }}>
            <li>
              <a href="https://github.com/settings/tokens/new?scopes=repo,read:user&description=Comments%20MD" target="_blank" rel="noreferrer">Token clasic</a>{" "}
              cu scope <code>repo</code>: toate repo-urile tale, publice și private. Doar publice: <code>public_repo</code>.
            </li>
            <li>
              <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Token fine-grained</a>:
              doar repo-urile pe care le alegi, cu permisiunea <i>Contents: Read and write</i>.
            </li>
          </ul>
          <p className="muted" style={{ fontSize: 13, margin: "6px 0 0" }}>Vezi exact repo-urile la care are acces token-ul.</p>
          <div className="row" style={{ marginTop: 6 }}>
            <input className="text" type="password" placeholder="ghp_…" value={token} onChange={(e) => setToken(e.target.value)} />
            <button className="btn" disabled={busy || !token}>Intră</button>
          </div>
        </form>
      </div>
    </div>
  );
}
