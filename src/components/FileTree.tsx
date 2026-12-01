"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "./Icon";

export type FileItem = { path: string; size: number };

type Folder = { name: string; path: string; folders: Folder[]; files: FileItem[]; count: number };

function buildTree(files: FileItem[]): Folder {
  const root: Folder = { name: "", path: "", folders: [], files: [], count: 0 };
  for (const f of files) {
    const parts = f.path.split("/");
    let cur = root;
    cur.count++;
    for (let i = 0; i < parts.length - 1; i++) {
      const path = parts.slice(0, i + 1).join("/");
      let next = cur.folders.find((x) => x.name === parts[i]);
      if (!next) {
        next = { name: parts[i], path, folders: [], files: [], count: 0 };
        cur.folders.push(next);
      }
      next.count++;
      cur = next;
    }
    cur.files.push(f);
  }
  const sort = (d: Folder) => {
    d.folders.sort((a, b) => a.name.localeCompare(b.name));
    d.files.sort((a, b) => a.path.localeCompare(b.path));
    d.folders.forEach(sort);
  };
  sort(root);
  return root;
}

const allFolders = (d: Folder): string[] => d.folders.flatMap((f) => [f.path, ...allFolders(f)]);

type Props = {
  files: FileItem[];
  storageKey: string;
  docHref: (path: string) => string;
  onNewIn?: (folder: string) => void;
  onImportIn?: (folder: string) => void;
  onDelete?: (path: string) => void;
  onRename?: (path: string) => void;
};

/** Markdown files shown in their folder structure, with collapsible folders and search. */
export function FileTree({ files, storageKey, docHref, onNewIn, onImportIn, onDelete, onRename }: Props) {
  const [q, setQ] = useState("");
  const tree = useMemo(() => buildTree(files), [files]);
  const [open, setOpen] = useState<Set<string> | null>(null);

  // Restore which folders were open; by default open everything for small repos.
  useEffect(() => {
    let saved: string[] | null = null;
    try { saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as string[] | null; } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(new Set(saved ?? (files.length <= 40 ? allFolders(tree) : [])));
  }, [storageKey, tree, files.length]);

  function toggle(path: string) {
    const next = new Set(open);
    if (next.has(path)) next.delete(path);
    else next.add(path);
    setOpen(next);
    localStorage.setItem(storageKey, JSON.stringify([...next]));
  }

  function setAll(expand: boolean) {
    const next = new Set(expand ? allFolders(tree) : []);
    setOpen(next);
    localStorage.setItem(storageKey, JSON.stringify([...next]));
  }

  // Search: flat filter, folders containing matches are shown open.
  const words = useMemo(() => q.toLowerCase().split(/\s+/).filter(Boolean), [q]);
  const filtered = useMemo(
    () => (words.length ? buildTree(files.filter((f) => words.every((w) => f.path.toLowerCase().includes(w)))) : tree),
    [words, files, tree],
  );
  const isOpen = (path: string) => words.length > 0 || Boolean(open?.has(path));

  function renderFolder(d: Folder, depth: number): React.ReactNode {
    return (
      <>
        {d.folders.map((f) => (
          <li key={`d:${f.path}`} className="tree-folder">
            <div className="tree-row" style={{ paddingLeft: 8 + depth * 18 }} onClick={() => toggle(f.path)}>
              <Icon className="caret" name={isOpen(f.path) ? "chevronDown" : "chevronRight"} size={14} />
              <Icon name={isOpen(f.path) ? "folderOpen" : "folder"} />
              <span className="grow name">{f.name}</span>
              <span className="muted count">{f.count}</span>
              {onNewIn && (
                <button
                  className="btn ghost small newin"
                  title={`Document nou în ${f.path}/`}
                  onClick={(e) => { e.stopPropagation(); onNewIn(f.path); }}
                >
                  <Icon name="plus" size={14} />
                </button>
              )}
              {onImportIn && (
                <button
                  className="btn ghost small newin"
                  title={`Importă .docx în ${f.path}/`}
                  onClick={(e) => { e.stopPropagation(); onImportIn(f.path); }}
                >
                  <Icon name="upload" size={14} />
                </button>
              )}
            </div>
            {isOpen(f.path) && <ul className="tree">{renderFolder(f, depth + 1)}</ul>}
          </li>
        ))}
        {d.files.map((f) => (
          <li key={`f:${f.path}`}>
            <Link className="tree-row file" style={{ paddingLeft: 8 + depth * 18 + 18 }} href={docHref(f.path)}>
              <Icon name="file" />
              <span className="grow name">{f.path.split("/").pop()}</span>
              <span className="muted count">{(f.size / 1024).toFixed(1)} KB</span>
              {onRename && (
                <button
                  className="btn ghost small newin"
                  title={`Redenumește sau mută ${f.path}`}
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); onRename(f.path); }}
                >
                  <Icon name="rename" size={14} />
                </button>
              )}
              {onDelete && (
                <button
                  className="btn ghost small newin"
                  title={`Șterge ${f.path}`}
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDelete(f.path); }}
                >
                  <Icon name="trash" size={14} />
                </button>
              )}
            </Link>
          </li>
        ))}
      </>
    );
  }

  if (!open) return null;
  return (
    <div>
      <div className="row" style={{ marginBottom: 8 }}>
        <input className="text" placeholder={`Caută în ${files.length} documente…`} value={q} onChange={(e) => setQ(e.target.value)} />
        {tree.folders.length > 0 && (
          <>
            <button className="btn small" onClick={() => setAll(true)}>Extinde tot</button>
            <button className="btn small" onClick={() => setAll(false)}>Restrânge tot</button>
          </>
        )}
      </div>
      {words.length > 0 && filtered.count === 0 && <p className="muted">Niciun document găsit.</p>}
      <ul className="tree">{renderFolder(filtered, 0)}</ul>
    </div>
  );
}
