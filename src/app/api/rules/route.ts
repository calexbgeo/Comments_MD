import { NextRequest } from "next/server";
import { encPath, gh, handle, HttpError, repoPath, requireToken } from "@/lib/github";
import { POINTER_MARK, POINTER_MD, RULES_MD, RULES_PATH } from "@/lib/rules";

type File = { content: string; sha: string } | null;

async function getFile(token: string, base: string, path: string, ref: string): Promise<File> {
  const res = await gh(token, `${base}/contents/${encPath(path)}?ref=${encodeURIComponent(ref)}`);
  if (res.status === 404 || res.status === 409) return null; // missing file / empty repo
  if (!res.ok) throw new HttpError(res.status, ((await res.json()) as { message?: string }).message ?? "GitHub error");
  const d = (await res.json()) as { content: string; sha: string };
  return { content: Buffer.from(d.content ?? "", "base64").toString("utf8"), sha: d.sha };
}

async function putFile(token: string, base: string, path: string, branch: string, content: string, sha: string | null, message: string) {
  const res = await gh(token, `${base}/contents/${encPath(path)}`, {
    method: "PUT",
    body: JSON.stringify({ message, branch, content: Buffer.from(content, "utf8").toString("base64"), ...(sha ? { sha } : {}) }),
  });
  if (!res.ok) {
    const msg = ((await res.json().catch(() => ({}))) as { message?: string }).message ?? "GitHub error";
    throw new HttpError(res.status === 404 ? 403 : res.status, `${path}: ${msg}`);
  }
}

/** What exists in the repo: the rules file and the pointers in AGENTS.md / CLAUDE.md. */
async function status(token: string, base: string, branch: string) {
  const [rules, agents, claude] = await Promise.all([
    getFile(token, base, RULES_PATH, branch),
    getFile(token, base, "AGENTS.md", branch),
    getFile(token, base, "CLAUDE.md", branch),
  ]);
  return {
    files: { rules, agents, claude },
    installed: Boolean(rules) && (Boolean(agents?.content.includes(POINTER_MARK)) || Boolean(claude?.content.includes(POINTER_MARK))),
    rules: Boolean(rules),
  };
}

export const GET = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const q = req.nextUrl.searchParams;
  const s = await status(token, repoPath(q.get("owner"), q.get("repo")), q.get("branch") ?? "main");
  return Response.json({ installed: s.installed, rules: s.rules, path: RULES_PATH });
});

/**
 * Install the rules: create MD_COMMENTS_RULES.md and add a short pointer to it
 * in AGENTS.md and CLAUDE.md (appended if the file exists, created otherwise).
 */
export const POST = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const { owner, repo, branch } = (await req.json()) as { owner: string; repo: string; branch: string };
  const base = repoPath(owner, repo);
  const { files } = await status(token, base, branch);
  const changed: string[] = [];

  if (!files.rules) {
    await putFile(token, base, RULES_PATH, branch, RULES_MD, null, `docs: add ${RULES_PATH} (rules for AI agents reading comments)`);
    changed.push(RULES_PATH);
  }
  for (const [path, file] of [["AGENTS.md", files.agents], ["CLAUDE.md", files.claude]] as const) {
    if (file?.content.includes(POINTER_MARK)) continue;
    const content = file
      ? `${file.content.replace(/\s*$/, "")}\n\n${POINTER_MD}`
      : path === "CLAUDE.md"
        ? `# CLAUDE.md\n\n${POINTER_MD}`
        : `# AGENTS.md\n\n${POINTER_MD}`;
    await putFile(token, base, path, branch, content, file?.sha ?? null, `docs: point ${path} to ${RULES_PATH}`);
    changed.push(path);
  }
  return Response.json({ changed });
});
