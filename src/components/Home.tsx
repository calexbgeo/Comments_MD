"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, loadProjects, parseRepoInput, saveProjects, useMe, type Project } from "@/lib/client";
import { TopBar } from "./TopBar";
import { Landing } from "./Landing";
import { RepoPicker, type AccessibleRepo } from "./RepoPicker";
import { Icon } from "./Icon";

type RepoInfo = { fullName: string; defaultBranch: string; canPush: boolean; private: boolean };

export function Home({ error }: { error?: string }) {
  const me = useMe();
  const [projects, setProjects] = useState<Project[]>([]);
  const [input, setInput] = useState("");
  const [branch, setBranch] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyRepo, setBusyRepo] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const [addRules, setAddRules] = useState(true);
  const [note, setNote] = useState<string>();
  const [err, setErr] = useState<string>();

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setProjects(loadProjects()), []);

  if (!me) return <TopBar me={null} />;
  if (!me.user) return (<><TopBar me={me} /><Landing me={me} error={error} /></>);

  /** Save the project locally and (optionally) install the agent rules in the repo. */
  async function connect(info: RepoInfo, branchName: string) {
    const [owner, repo] = info.fullName.split("/");
    const next = [
      { owner, repo, branch: branchName, addedAt: new Date().toISOString(), private: info.private },
      ...projects.filter((p) => !(p.owner.toLowerCase() === owner.toLowerCase() && p.repo.toLowerCase() === repo.toLowerCase())),
    ];
    saveProjects(next);
    setProjects(next);
    if (addRules && info.canPush) {
      try {
        const r = await api<{ changed: string[] }>("/api/rules", { method: "POST", body: JSON.stringify({ owner, repo, branch: branchName }) });
        setNote(r.changed.length
          ? `${owner}/${repo} e conectat. Am adăugat regulile pentru agenți: ${r.changed.join(", ")}.`
          : `${owner}/${repo} e conectat. Regulile pentru agenți existau deja.`);
      } catch (e) {
        setErr(`${owner}/${repo} e conectat, dar regulile pentru agenți nu au putut fi adăugate: ${(e as Error).message}`);
      }
    } else {
      setNote(`${owner}/${repo} e conectat.`);
    }
  }

  async function pick(r: AccessibleRepo) {
    setErr(undefined);
    setNote(undefined);
    setBusyRepo(r.fullName);
    try {
      await connect(r, r.defaultBranch);
    } finally {
      setBusyRepo(null);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setErr(undefined);
    setNote(undefined);
    const r = parseRepoInput(input);
    if (!r) return setErr("Scrie repo-ul ca owner/repo sau ca link GitHub.");
    setBusy(true);
    try {
      const info = await api<RepoInfo>(`/api/repo?owner=${r.owner}&repo=${r.repo}`);
      await connect(info, branch.trim() || info.defaultBranch);
      setInput("");
      setBranch("");
    } catch (e) {
      const msg = (e as Error).message;
      setErr(
        msg === "Not Found"
          ? "Repo-ul nu există sau contul tău nu are acces la el."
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
                <Icon name="repo" className="lead-icon" />
                <div className="grow">
                  <Link href={`/p/${p.owner}/${p.repo}?branch=${encodeURIComponent(p.branch)}`}><b>{p.owner}/{p.repo}</b></Link>{" "}
                  <span className="tag">{p.branch}</span>{p.private && <span className="tag" title="Repo privat"><Icon name="lock" size={11} /> privat</span>}
                </div>
                <button className="btn ghost small" onClick={() => remove(p)}>Deconectează</button>
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>Connect / Add Project</h2>
          <p className="muted" style={{ margin: "0 0 12px", fontSize: 13 }}>Repo-urile la care are acces contul tău GitHub: ale tale, ale colegilor unde ești colaborator și ale organizațiilor.</p>
          {err && <div className="banner">{err}</div>}
          {note && <div className="banner info">{note}</div>}
          <RepoPicker
            connected={new Set(projects.map((p) => `${p.owner}/${p.repo}`.toLowerCase()))}
            busyRepo={busyRepo}
            onConnect={pick}
          />
          <div style={{ marginTop: 12 }}>
            <button className="btn ghost small" onClick={() => setManual(!manual)}>
              <Icon name={manual ? "chevronDown" : "chevronRight"} size={14} /> Alt repo (după link) sau alt branch
            </button>
          </div>
          {manual && (
            <form onSubmit={add} className="row" style={{ marginTop: 8 }}>
              <input className="text" placeholder="owner/repo sau https://github.com/owner/repo" value={input} onChange={(e) => setInput(e.target.value)} />
              <input className="text" style={{ width: 140 }} placeholder="branch (implicit)" value={branch} onChange={(e) => setBranch(e.target.value)} />
              <button className="btn primary" disabled={busy || !input}>Conectează</button>
            </form>
          )}
          <label className="row muted" style={{ fontSize: 13, gap: 6, marginTop: 10 }}>
            <input type="checkbox" checked={addRules} onChange={(e) => setAddRules(e.target.checked)} />
            Adaugă în repo regulile pentru agenți AI (<code>REMARKMD_RULES.md</code> + o referință în <code>AGENTS.md</code> și <code>CLAUDE.md</code>)
          </label>
        </div>
      </div>
    </>
  );
}
