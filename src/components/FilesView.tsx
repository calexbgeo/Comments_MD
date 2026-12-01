"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, qs, useMe } from "@/lib/client";
import { TopBar } from "./TopBar";
import { useRepo } from "./useRepo";

import { FileTree, type FileItem } from "./FileTree";
import { Icon } from "./Icon";

export function FilesView({ owner, repo, branch: branchParam }: { owner: string; repo: string; branch?: string }) {
  const me = useMe();
  const { info, error: repoErr, branch } = useRepo(owner, repo, branchParam);
  const [files, setFiles] = useState<FileItem[] | null>(null);
  const [empty, setEmpty] = useState(false);
  const [err, setErr] = useState<string>();
  const [newPath, setNewPath] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!branch) return;
    try {
      const r = await api<{ files: FileItem[]; empty: boolean }>(`/api/files?${qs({ owner, repo, ref: branch })}`);
      setFiles(r.files);
      setEmpty(r.empty);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [owner, repo, branch]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  // Rules for AI agents in the repo (REMARKMD_RULES.md + pointers)
  const [rules, setRules] = useState<{ installed: boolean; outdated?: boolean } | null>(null);
  useEffect(() => {
    if (!branch || !info?.canPush) return;
    api<{ installed: boolean; outdated?: boolean }>(`/api/rules?${qs({ owner, repo, branch })}`).then(setRules, () => setRules(null));
  }, [owner, repo, branch, info?.canPush]);

  async function installRules() {
    setBusy(true);
    setErr(undefined);
    try {
      await api("/api/rules", { method: "POST", body: JSON.stringify({ owner, repo, branch }) });
      setRules({ installed: true });
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const newRef = useRef<HTMLInputElement>(null);
  function newIn(folder: string) {
    setNewPath(`${folder}/`);
    newRef.current?.focus();
    newRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const docHref = (path: string) => `/p/${owner}/${repo}/doc?${qs({ path, branch: branch! })}`;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    let path = newPath.trim().replace(/^\/+/, "");
    if (!path) return;
    if (!/\.(md|markdown)$/i.test(path)) path += ".md";
    setBusy(true);
    setErr(undefined);
    try {
      const title = path.split("/").pop()!.replace(/\.(md|markdown)$/i, "").replace(/[-_]/g, " ");
      await api("/api/file", {
        method: "PUT",
        body: JSON.stringify({ owner, repo, branch, path, sha: null, content: `# ${title}\n\n`, message: `docs: create ${path}` }),
      });
      location.href = docHref(path);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  const crumbs = (<><span>/</span><span className="cur">{owner}/{repo}</span>{branch && <span className="tag">{branch}</span>}</>);

  return (
    <>
      <TopBar me={me} crumbs={crumbs} />
      <div className="page">
        {(repoErr || err) && <div className="banner">{repoErr || err}</div>}
        {info && !info.canPush && (
          <div className="banner info">Poți citi documentele, dar nu ai drept de scriere în acest repo, deci nu poți salva comentarii.</div>
        )}
        {rules && !rules.installed && (
          <div className="banner info row" style={{ justifyContent: "space-between" }}>
            <span>{rules.outdated
              ? "Regulile pentru agenți AI din repo sunt dintr-o versiune mai veche. Versiunea nouă îi învață să adauge, să răspundă la și să rezolve comentarii."
              : "Repo-ul nu are încă regulile pentru agenți AI despre cum lucrează cu comentariile."}</span>
            <button className="btn small" onClick={installRules} disabled={busy}>{rules.outdated ? "Actualizează regulile" : "Adaugă regulile"}</button>
          </div>
        )}
        <div className="card">
          <div className="row" style={{ marginBottom: 8 }}>
            <h1 className="title" style={{ margin: 0, flex: 1 }}>Documente Markdown</h1>
            <button className="btn small" onClick={load}><Icon name="refresh" /> Refresh</button>
          </div>
          {files === null && !err && <p className="muted">Se încarcă…</p>}
          {empty && <p className="muted">Repo-ul e gol (sau branch-ul nu există încă). Creează primul document mai jos.</p>}
          {files && files.length === 0 && !empty && <p className="muted">Nu există fișiere .md în acest branch.</p>}
          {files && files.length > 0 && (
            <FileTree
              files={files}
              storageKey={`mdc.tree.${owner}/${repo}`}
              docHref={docHref}
              onNewIn={info?.canPush ? newIn : undefined}
            />
          )}
        </div>
        {info?.canPush && (
          <div className="card">
            <h2 style={{ margin: "0 0 12px", fontSize: 17 }}>Document nou</h2>
            <form onSubmit={create} className="row">
              <input ref={newRef} className="text" placeholder="ex: docs/plan-q1.md" value={newPath} onChange={(e) => setNewPath(e.target.value)} />
              <button className="btn primary" disabled={busy || !newPath.trim()}>Creează</button>
            </form>
          </div>
        )}
      </div>
    </>
  );
}
