import "server-only";
import { getSession } from "./session";

const API = "https://api.github.com";

export class HttpError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export async function gh(token: string, path: string, init: RequestInit = {}) {
  return fetch(`${API}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
}

export async function ghJson<T = unknown>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await gh(token, path, init);
  if (!res.ok) {
    let message = res.statusText;
    try {
      message = ((await res.json()) as { message?: string }).message ?? message;
    } catch {}
    throw new HttpError(res.status, message);
  }
  return (await res.json()) as T;
}

export async function requireToken(): Promise<string> {
  const s = await getSession();
  if (!s.token) throw new HttpError(401, "Not signed in");
  return s.token;
}

/** Wrap a route handler so thrown HttpErrors become JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) {
        return Response.json({ error: e.message, ...e.extra }, { status: e.status });
      }
      console.error(e);
      return Response.json({ error: String(e) }, { status: 500 });
    }
  };
}

const SEG = /^[A-Za-z0-9_.-]+$/;
export function repoPath(owner: string | null, repo: string | null) {
  if (!owner || !repo || !SEG.test(owner) || !SEG.test(repo)) throw new HttpError(400, "Invalid owner/repo");
  return `/repos/${owner}/${repo}`;
}

export const encPath = (p: string) => p.split("/").map(encodeURIComponent).join("/");

export function validDocPath(p: string | null): string {
  if (!p || p.startsWith("/") || p.split("/").some((s) => s === ".." || s === "") || !/\.(md|markdown)$/i.test(p)) {
    throw new HttpError(400, "Invalid document path (must be a relative .md path)");
  }
  return p;
}
