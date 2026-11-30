"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, loadProjects, parseRepoInput, saveProjects, useMe, type Project } from "@/lib/client";
import { TopBar } from "./TopBar";
import { Login } from "./Login";

type RepoInfo = { fullName: string; defaultBranch: string; canPush: boolean; private: boolean };

export function Home({ error }: { error?: string }) {
  const me = useMe();
  const [projects, setProjects] = useState<Project[]>([]);
  const [input, setInput] = useState("");
  const [branch, setBranch] = useState("");
  const [busy, setBusy] = useState(false);
  const [addRules, setAddRules] = useState(true);
  const [note, setNote] = useState<string>();
  const [err, setErr] = useState<string>();

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setProjects(loadProjects()), []);

  if (!me) return <TopBar me={null} />;
  if (!me.user) return (<><TopBar me={me} /><Login me={me} error={error} /></>);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setErr(undefined);
    const r = parseRepoInput(input);
    if (!r) return setErr("Scrie repo-ul ca owner/repo sau ca link GitHub.");
    setBusy(true);
    setNote(undefined);
    try {
      const info = await api<RepoInfo>(`/api/repo?owner=${r.owner}&repo=${r.repo}`);
      const [owner, repo] = info.fullName.split("/");
      const next = [
        { owner, repo, branch: branch.trim() || info.defaultBranch, addedAt: new Date().toISOString(), private: info.private },
        ...projects.filter((p) => !(p.owner === owner && p.repo === repo)),
      ];
      saveProjects(next);
      setProjects(next);
      setInput("");
      if (addRules && info.canPush) {
        const b = branch.trim() || info.defaultBranch;
        try {
          const r = await api<{ changed: string[] }>("/api/rules", { method: "POST", body: JSON.stringify({ owner, repo, branch: b }) });
          setNote(r.changed.length
            ? `Am adăugat în ${owner}/${repo} regulile pentru agenți: ${r.changed.join(", ")}.`
            : `Regulile pentru agenți existau deja în ${owner}/${repo}.`);
        } catch (e) {
          setErr(`Proiectul e conectat, dar regulile pentru agenți nu au putut fi adăugate: ${(e as Error).message}`);
        }
      }
      setBranch("");
    } catch (e) {
      const msg = (e as Error).message;
      setErr(
        msg === "Not Found"
          ? "Repo-ul nu există sau token-ul tău nu are acces la el. Pentru repo-uri private, token-ul clasic trebuie să aibă scope „repo”, iar un token fine-grained trebuie să includă acest repo."
          : msg,
      );
    } finally {
      setBusy(false);
    }
  }

  function remove(p: Project) {
    const next = projects.filter((x) => x !== p);
    saveProjects(next);
    setProjects(next);
  }

  return (
    <>
      <TopBar me={me} />
      <div className="page">
        <div className="card">
          <h1 className="title">Proiecte</h1>
          {projects.length === 0 && <p className="muted">Niciun proiect conectat încă. Adaugă un repo GitHub mai jos.</p>}
          <ul className="list">
            {projects.map((p) => (
              <li key={`${p.owner}/${p.repo}`}>
                <span>📁</span>
                <div className="grow">
                  <Link href={`/p/${p.owner}/${p.repo}?branch=${encodeURIComponent(p.branch)}`}><b>{p.owner}/{p.repo}</b></Link>{" "}
                  <span className="tag">{p.branch}</span>{p.private && <span className="tag" title="Repo privat"> 🔒 privat</span>}
                </div>
                <button className="btn ghost small" onClick={() => remove(p)}>Deconectează</button>
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h2 style={{ margin: "0 0 12px", fontSize: 17 }}>Connect / Add Project</h2>
          {err && <div className="banner">{err}</div>}
          <form onSubmit={add} className="row">
            <input className="text" placeholder="owner/repo sau https://github.com/owner/repo" value={input} onChange={(e) => setInput(e.target.value)} />
            <input className="text" style={{ width: 140 }} placeholder="branch (implicit)" value={branch} onChange={(e) => setBranch(e.target.value)} />
            <button className="btn primary" disabled={busy || !input}>Conectează</button>
          </form>
          <label className="row muted" style={{ fontSize: 13, gap: 6, marginTop: 10 }}>
            <input type="checkbox" checked={addRules} onChange={(e) => setAddRules(e.target.checked)} />
            Adaugă în repo regulile pentru agenți AI (<code>MD_COMMENTS_RULES.md</code> + o referință în <code>AGENTS.md</code> și <code>CLAUDE.md</code>)
          </label>
          {note && <div className="banner info" style={{ marginTop: 10, marginBottom: 0 }}>{note}</div>}
        </div>
      </div>
    </>
  );
}
