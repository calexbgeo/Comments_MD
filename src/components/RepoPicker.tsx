"use client";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { Icon } from "./Icon";

export type AccessibleRepo = {
  fullName: string;
  owner: string;
  ownerType: string;
  private: boolean;
  archived: boolean;
  defaultBranch: string;
  description: string | null;
  pushedAt: string | null;
  canPush: boolean;
};

type Props = {
  connected: Set<string>;
  busyRepo: string | null;
  onConnect: (r: AccessibleRepo) => void;
};

/** Searchable list of the repos the user can access, grouped by owner. */
export function RepoPicker({ connected, busyRepo, onConnect }: Props) {
  const [repos, setRepos] = useState<AccessibleRepo[] | null>(null);
  const [err, setErr] = useState<string>();
  const [q, setQ] = useState("");
  const [owner, setOwner] = useState("");

  useEffect(() => {
    api<{ repos: AccessibleRepo[] }>("/api/repos").then((r) => setRepos(r.repos), (e: Error) => setErr(e.message));
  }, []);

  const owners = useMemo(() => [...new Set((repos ?? []).map((r) => r.owner))].sort((a, b) => a.localeCompare(b)), [repos]);

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return (repos ?? []).filter(
      (r) =>
        (!owner || r.owner === owner) &&
        words.every((w) => r.fullName.toLowerCase().includes(w) || (r.description ?? "").toLowerCase().includes(w)),
    );
  }, [repos, q, owner]);

  if (err) return <div className="banner">Nu am putut încărca repo-urile tale: {err}</div>;
  if (!repos) return <p className="muted">Se încarcă repo-urile la care ai acces…</p>;

  return (
    <div className="picker">
      <div className="row" style={{ marginBottom: 8 }}>
        <input className="text" placeholder={`Caută în ${repos.length} repo-uri…`} value={q} onChange={(e) => setQ(e.target.value)} />
        {owners.length > 1 && (
          <select className="text" style={{ width: 200 }} value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">Toate conturile</option>
            {owners.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        )}
      </div>
      <ul className="list picklist">
        {shown.length === 0 && <li className="muted">Niciun repo găsit.</li>}
        {shown.map((r) => {
          const isConnected = connected.has(r.fullName.toLowerCase());
          return (
            <li key={r.fullName}>
              <div className="grow">
                <div>
                  <b>{r.fullName}</b>{" "}
                  {r.private && <span className="tag"><Icon name="lock" size={11} /> privat</span>}{" "}
                  {!r.canPush && <span className="tag" title="Poți citi, dar nu poți salva comentarii">doar citire</span>}{" "}
                  {r.archived && <span className="tag">arhivat</span>}
                </div>
                {r.description && <div className="muted desc">{r.description}</div>}
              </div>
              {isConnected ? (
                <span className="muted" style={{ fontSize: 13 }}><Icon name="check" size={14} /> Conectat</span>
              ) : (
                <button className="btn small" disabled={busyRepo !== null} onClick={() => onConnect(r)}>
                  {busyRepo === r.fullName ? "Se conectează…" : "Conectează"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
