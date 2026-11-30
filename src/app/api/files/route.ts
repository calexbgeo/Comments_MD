import { NextRequest } from "next/server";
import { gh, handle, HttpError, repoPath, requireToken } from "@/lib/github";

/** All Markdown files in a branch. */
export const GET = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const q = req.nextUrl.searchParams;
  const ref = q.get("ref") ?? "main";
  const res = await gh(token, `${repoPath(q.get("owner"), q.get("repo"))}/git/trees/${encodeURIComponent(ref)}?recursive=1`);
  if (res.status === 409 || res.status === 404) {
    // 409 = empty repository, 404 = branch does not exist yet
    return Response.json({ files: [], empty: true });
  }
  if (!res.ok) throw new HttpError(res.status, ((await res.json()) as { message?: string }).message ?? "GitHub error");
  const data = (await res.json()) as { tree: { path: string; type: string; size?: number }[]; truncated: boolean };
  const files = data.tree
    .filter((t) => t.type === "blob" && /\.(md|markdown)$/i.test(t.path))
    .map((t) => ({ path: t.path, size: t.size ?? 0 }));
  return Response.json({ files, empty: false, truncated: data.truncated });
});
