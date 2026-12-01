import { NextRequest } from "next/server";
import { encPath, gh, ghJson, handle, HttpError, repoPath, requireToken, validDocPath } from "@/lib/github";

type GhContent = { sha: string; content: string; encoding: string; size: number };

/** Read one document (at a branch or a commit sha). */
export const GET = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const q = req.nextUrl.searchParams;
  const base = repoPath(q.get("owner"), q.get("repo"));
  const path = validDocPath(q.get("path"));
  const ref = q.get("ref") ?? "main";
  const res = await gh(token, `${base}/contents/${encPath(path)}?ref=${encodeURIComponent(ref)}`);
  if (res.status === 404) return Response.json({ exists: false, content: "", sha: null });
  if (!res.ok) throw new HttpError(res.status, ((await res.json()) as { message?: string }).message ?? "GitHub error");
  const data = (await res.json()) as GhContent;
  let b64 = data.content;
  if (data.encoding !== "base64" || (!b64 && data.size > 0)) {
    // Files over 1 MB: content comes from the blob API instead.
    b64 = (await ghJson<{ content: string }>(token, `${base}/git/blobs/${data.sha}`)).content;
  }
  return Response.json({ exists: true, content: Buffer.from(b64, "base64").toString("utf8"), sha: data.sha });
});

/**
 * Save one document = one commit on the branch.
 * `sha` is the blob we started from: GitHub refuses the write (409) if
 * someone else committed meanwhile, and the client then merges and retries.
 */
export const PUT = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const body = (await req.json()) as {
    owner: string; repo: string; branch: string; path: string;
    content: string; sha: string | null; message: string;
  };
  const base = repoPath(body.owner, body.repo);
  const path = validDocPath(body.path);
  const res = await gh(token, `${base}/contents/${encPath(path)}`, {
    method: "PUT",
    body: JSON.stringify({
      message: body.message,
      content: Buffer.from(body.content, "utf8").toString("base64"),
      branch: body.branch,
      ...(body.sha ? { sha: body.sha } : {}),
    }),
  });
  if (res.status === 409 || (res.status === 422 && !body.sha)) {
    throw new HttpError(409, "The document changed on GitHub since you opened it", { conflict: true });
  }
  await writeRefused(res, "salvarea");
  if (!res.ok) throw new HttpError(res.status, ((await res.json()) as { message?: string }).message ?? "GitHub error");
  const data = (await res.json()) as { content: { sha: string }; commit: { sha: string; html_url: string } };
  return Response.json({ sha: data.content.sha, commit: data.commit.sha, commitUrl: data.commit.html_url });
});

/**
 * Delete one document = one commit on the branch (it stays in the Git history).
 * With `sha`, GitHub refuses (409) if someone changed the file meanwhile;
 * without it (from the file list) the current version is deleted.
 */
export const DELETE = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const body = (await req.json()) as { owner: string; repo: string; branch: string; path: string; sha: string | null; message: string };
  const base = repoPath(body.owner, body.repo);
  const path = validDocPath(body.path);
  let sha = body.sha;
  if (!sha) {
    const cur = await gh(token, `${base}/contents/${encPath(path)}?ref=${encodeURIComponent(body.branch)}`);
    if (cur.status === 404) throw new HttpError(404, "Documentul nu mai există (poate l-a șters deja altcineva).");
    if (!cur.ok) throw new HttpError(cur.status, ((await cur.json()) as { message?: string }).message ?? "GitHub error");
    sha = ((await cur.json()) as GhContent).sha;
  }
  const res = await gh(token, `${base}/contents/${encPath(path)}`, {
    method: "DELETE",
    body: JSON.stringify({ message: body.message, sha, branch: body.branch }),
  });
  if (res.status === 409 || res.status === 422) {
    throw new HttpError(409, "Documentul s-a schimbat pe GitHub între timp. Dă Refresh și încearcă din nou.", { conflict: true });
  }
  await writeRefused(res, "ștergerea");
  if (!res.ok) throw new HttpError(res.status, ((await res.json()) as { message?: string }).message ?? "GitHub error");
  const data = (await res.json()) as { commit: { sha: string; html_url: string } };
  return Response.json({ commit: data.commit.sha, commitUrl: data.commit.html_url });
});

/**
 * Rename / move one document = one commit (Git sees a rename, history follows).
 * The contents API has no rename, so this builds the commit with the Git data API:
 * a tree with the blob at the new path and none at the old one.
 * With `sha`, refuses (409) if the file changed since it was opened.
 */
export const PATCH = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const body = (await req.json()) as { owner: string; repo: string; branch: string; from: string; to: string; sha: string | null; message: string };
  const base = repoPath(body.owner, body.repo);
  const from = validDocPath(body.from);
  const to = validDocPath(body.to);
  if (from === to) throw new HttpError(400, "Numele nou e același cu cel vechi.");
  const ref = `${base}/git/refs/heads/${encPath(body.branch)}`;
  const head = (await ghJson<{ object: { sha: string } }>(token, ref)).object.sha;
  const tree = (await ghJson<{ tree: { sha: string } }>(token, `${base}/git/commits/${head}`)).tree.sha;
  const at = (p: string) => gh(token, `${base}/contents/${encPath(p)}?ref=${head}`);

  const cur = await at(from);
  if (cur.status === 404) throw new HttpError(404, "Documentul nu mai există (poate l-a mutat sau șters altcineva).");
  if (!cur.ok) throw new HttpError(cur.status, ((await cur.json()) as { message?: string }).message ?? "GitHub error");
  const blob = ((await cur.json()) as GhContent).sha;
  if (body.sha && body.sha !== blob) {
    throw new HttpError(409, "Documentul s-a schimbat pe GitHub între timp. Dă Refresh și încearcă din nou.", { conflict: true });
  }
  // Paths differing only in letter case are the same file on Windows/macOS checkouts.
  if (from.toLowerCase() !== to.toLowerCase() && (await at(to)).ok) throw new HttpError(409, `Există deja un document ${to}.`);

  const newTree = await gh(token, `${base}/git/trees`, {
    method: "POST",
    body: JSON.stringify({
      base_tree: tree,
      tree: [
        { path: to, mode: "100644", type: "blob", sha: blob },
        { path: from, mode: "100644", type: "blob", sha: null },
      ],
    }),
  });
  await writeRefused(newTree, "redenumirea");
  if (!newTree.ok) throw new HttpError(newTree.status, ((await newTree.json()) as { message?: string }).message ?? "GitHub error");
  const commit = await ghJson<{ sha: string; html_url: string }>(token, `${base}/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message: body.message, tree: ((await newTree.json()) as { sha: string }).sha, parents: [head] }),
  });
  const moved = await gh(token, ref, { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }) });
  if (moved.status === 422) {
    throw new HttpError(409, "Altcineva a salvat în repo chiar acum. Încearcă din nou.", { conflict: true });
  }
  await writeRefused(moved, "redenumirea");
  if (!moved.ok) throw new HttpError(moved.status, ((await moved.json()) as { message?: string }).message ?? "GitHub error");
  return Response.json({ path: to, commit: commit.sha, commitUrl: commit.html_url });
});

/** 403/404 on a write: no write access (explained for fine-grained tokens). */
async function writeRefused(res: Response, what: string) {
  if (res.status !== 403 && res.status !== 404) return;
  const gh = ((await res.json().catch(() => ({}))) as { message?: string }).message ?? "";
  throw new HttpError(
    403,
    /personal access token/i.test(gh)
      ? `GitHub a refuzat ${what}: token-ul nu are drept de scriere pe acest repo, deși contul tău îl poate avea. ` +
        "Token-urile fine-grained nu pot scrie în repo-urile altor conturi personale (unde ești doar colaborator). " +
        "Folosește un token clasic cu scope „repo” (sau „public_repo” pentru repo-uri publice)."
      : "Nu ai drept de scriere în acest repo.",
  );
}
