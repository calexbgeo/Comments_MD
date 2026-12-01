"use client";
import { useEffect, useState } from "react";

export type Me = { user: { login: string; name: string; avatar: string } | null; oauthEnabled: boolean };

export class ApiError extends Error {
  constructor(public status: number, message: string, public conflict = false) {
    super(message);
  }
}

export async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: init.body ? { "Content-Type": "application/json", ...init.headers } : init.headers,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; conflict?: boolean };
  if (!res.ok) throw new ApiError(res.status, data.error ?? res.statusText, Boolean(data.conflict));
  return data;
}

export function useMe() {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    api<Me>("/api/me").then(setMe).catch(() => setMe({ user: null, oauthEnabled: false }));
  }, []);
  return me;
}

/* Connected projects (repos), kept per browser. */
export type Project = { owner: string; repo: string; branch: string; addedAt: string; private?: boolean };
const KEY = "mdc.projects.v1";

export function loadProjects(): Project[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Project[];
  } catch {
    return [];
  }
}
export function saveProjects(p: Project[]) {
  localStorage.setItem(KEY, JSON.stringify(p));
}

/** Accepts "owner/repo", "https://github.com/owner/repo(.git)" etc. */
export function parseRepoInput(input: string): { owner: string; repo: string } | null {
  const m = input
    .trim()
    .replace(/^git@github\.com:/, "")
    .replace(/^https?:\/\/(www\.)?github\.com\//, "")
    .replace(/\.git$/, "")
    .replace(/\/+$/, "")
    .match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  return m ? { owner: m[1], repo: m[2] } : null;
}

/**
 * Asks for a document's new path (folder included). Returns the cleaned path
 * (".md" added if missing), or null if cancelled or unchanged.
 */
export function askNewDocPath(current: string): string | null {
  const input = prompt("Numele nou al documentului. Poți schimba și folderul (ex: docs/plan.md).", current);
  if (input === null) return null;
  let to = input.trim().replace(/^\/+|\/+$/g, "").replace(/\/{2,}/g, "/");
  if (!to) return null;
  if (!/\.(md|markdown)$/i.test(to)) to += ".md";
  return to === current ? null : to;
}

export const qs = (o: Record<string, string>) => new URLSearchParams(o).toString();

export function fmtDate(iso: string) {
  const d = new Date(iso);
  return isNaN(+d)
    ? iso
    : d.toLocaleString("ro-RO", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Local time as ISO 8601 with offset, e.g. 2026-11-30T17:40:00+02:00 */
export function nowIso() {
  const d = new Date();
  const off = -d.getTimezoneOffset();
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, "0");
  const local = new Date(d.getTime() + off * 60000).toISOString().slice(0, 19);
  return `${local}${off >= 0 ? "+" : "-"}${pad(off / 60)}:${pad(off % 60)}`;
}
