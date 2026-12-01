"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, askNewDocPath, qs, useMe } from "@/lib/client";
import { serializeMdc } from "@/lib/mdc";
import { docxToMdc, type DocxImport } from "@/lib/docx";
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

  async function deleteFile(path: string) {
    if (!confirm(`Ștergi documentul ${path}, cu toate comentariile lui? Se face un commit; fișierul rămâne în istoricul Git.`)) return;
    setBusy(true);
    setErr(undefined);
    try {
      await api("/api/file", {
        method: "DELETE",
        body: JSON.stringify({ owner, repo, branch, path, sha: null, message: `docs: delete ${path}` }),
      });
      setFiles((fs) => fs?.filter((f) => f.path !== path) ?? null);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function renameFile(path: string) {
    const to = askNewDocPath(path);
    if (!to) return;
    setBusy(true);
    setErr(undefined);
    try {
      await api("/api/file", {
        method: "PATCH",
        body: JSON.stringify({ owner, repo, branch, from: path, to, sha: null, message: `docs: rename ${path} to ${to}` }),
      });
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Import a .docx (Google Docs / Word) with its comments into a chosen folder.
  const folders = useMemo(
    () => [...new Set((files ?? []).flatMap((f) => f.path.split("/").slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join("/"))))].sort(),
    [files],
  );
  const [imp, setImp] = useState<{ source: string; result: DocxImport } | null>(null);
  const [impFolder, setImpFolder] = useState("");
  const [impName, setImpName] = useState("");
  const impRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function importIn(folder: string) {
    setImpFolder(folder);
    impRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    fileRef.current?.click();
  }

  async function pickDocx(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setErr(undefined);
    setImp(null);
    try {
      const result = await docxToMdc(await f.arrayBuffer());
      setImp({ source: f.name, result });
      const base = f.name.replace(/\.docx$/i, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "");
      setImpName(`${base || "document"}.md`);
    } catch (x) {
      setErr(`Nu am putut citi ${f.name}: ${(x as Error).message}`);
    }
  }

  const impPath = (() => {
    const folder = impFolder.trim().replace(/^\/+|\/+$/g, "");
    let name = impName.trim().replace(/^\/+/, "");
    if (name && !/\.(md|markdown)$/i.test(name)) name += ".md";
    return name ? (folder ? `${folder}/${name}` : name) : "";
  })();
  const impExists = Boolean(files?.some((f) => f.path === impPath));

  async function doImport(e: React.FormEvent) {
    e.preventDefault();
    if (!imp || !impPath || impExists) return;
    setBusy(true);
    setErr(undefined);
    try {
      await api("/api/file", {
        method: "PUT",
        body: JSON.stringify({
          owner, repo, branch, path: impPath, sha: null,
          content: serializeMdc(imp.result.doc),
          message: `docs: import ${impPath} from ${imp.source}`,
        }),
      });
      location.href = docHref(impPath);
    } catch (x) {
      setErr((x as Error).message);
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
              onImportIn={info?.canPush ? importIn : undefined}
              onDelete={info?.canPush && !busy ? deleteFile : undefined}
              onRename={info?.canPush && !busy ? renameFile : undefined}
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
        {info?.canPush && (
          <div className="card" ref={impRef}>
            <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>Importă din Google Docs sau Word</h2>
            <p className="muted" style={{ margin: "0 0 12px" }}>
              În Google Docs: <b>File → Download → Microsoft Word (.docx)</b>. Comentariile și răspunsurile se păstrează, pe textul la care se referă.
            </p>
            <input ref={fileRef} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={pickDocx} />
            <form onSubmit={doImport} className="import-form">
              <div className="row">
                <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
                  <Icon name="upload" /> {imp ? "Alt fișier…" : "Alege fișierul .docx…"}
                </button>
                {imp && (
                  <span className="muted">
                    <b>{imp.source}</b>: {imp.result.stats.threads} comentarii, {imp.result.stats.comments} mesaje
                    {imp.result.stats.unanchored > 0 && `, ${imp.result.stats.unanchored} fără text marcat`}
                    {imp.result.stats.images > 0 && `, ${imp.result.stats.images} imagini neimportate`}
                    {imp.result.stats.skippedToc && ", cuprinsul omis"}
                  </span>
                )}
              </div>
              <label className="import-field">
                <span>Folder</span>
                <input
                  className="text" list="import-folders" placeholder="rădăcina repo-ului (sau scrie un folder nou, ex: docs/propuneri)"
                  value={impFolder} onChange={(e) => setImpFolder(e.target.value)}
                />
                <datalist id="import-folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
              </label>
              <label className="import-field">
                <span>Nume fișier</span>
                <input className="text" placeholder="document.md" value={impName} onChange={(e) => setImpName(e.target.value)} />
              </label>
              <div className="row">
                <span className="muted grow">
                  {impPath && <>Se creează <code>{impPath}</code>{impExists && <b> — există deja, alege alt nume</b>}</>}
                </span>
                <button className="btn primary" disabled={busy || !imp || !impPath || impExists}>Importă</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </>
  );
}
