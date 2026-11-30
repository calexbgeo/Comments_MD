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
  if (res.status === 403 || res.status === 404) {
    const gh = ((await res.json().catch(() => ({}))) as { message?: string }).message ?? "";
    throw new HttpError(
      403,
      /personal access token/i.test(gh)
        ? "GitHub a refuzat salvarea: token-ul nu are drept de scriere pe acest repo, deși contul tău îl poate avea. " +
          "Token-urile fine-grained nu pot scrie în repo-urile altor conturi personale (unde ești doar colaborator). " +
          "Folosește un token clasic cu scope „repo” (sau „public_repo” pentru repo-uri publice)."
        : "Nu ai drept de scriere în acest repo.",
    );
  }
  if (!res.ok) throw new HttpError(res.status, ((await res.json()) as { message?: string }).message ?? "GitHub error");
  const data = (await res.json()) as { content: { sha: string }; commit: { sha: string; html_url: string } };
  return Response.json({ sha: data.content.sha, commit: data.commit.sha, commitUrl: data.commit.html_url });
});
