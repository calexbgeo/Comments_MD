import { NextRequest } from "next/server";
import { encPath, gh, handle, HttpError, repoPath, requireToken } from "@/lib/github";
import { OLD_POINTERS, POINTER_MARK, POINTER_MD, RULES_MARK_RE, RULES_MD, RULES_PATH, RULES_VERSION } from "@/lib/rules";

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
  // Our rules file, in an older version: safe to replace. A file without our
  // mark was written by someone else and is never overwritten.
  const version = rules ? RULES_MARK_RE.exec(rules.content)?.[1] : undefined;
  const outdated = Boolean(version && version !== RULES_VERSION);
  const pointer = (f: File) => Boolean(f?.content.includes(POINTER_MARK));
  const oldPointer = (f: File) => OLD_POINTERS.some((o) => f?.content.includes(o));
  return {
    files: { rules, agents, claude },
    installed: Boolean(rules) && !outdated && (pointer(agents) || pointer(claude)) && !oldPointer(agents) && !oldPointer(claude),
    rules: Boolean(rules),
    outdated: outdated || oldPointer(agents) || oldPointer(claude),
    canReplaceRules: outdated,
  };
}

export const GET = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const q = req.nextUrl.searchParams;
  const s = await status(token, repoPath(q.get("owner"), q.get("repo")), q.get("branch") ?? "main");
  return Response.json({ installed: s.installed, rules: s.rules, outdated: s.outdated, path: RULES_PATH });
});

/**
 * Install the rules: create MD_COMMENTS_RULES.md and add a short pointer to it
 * in AGENTS.md and CLAUDE.md (appended if the file exists, created otherwise).
 */
export const POST = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const { owner, repo, branch } = (await req.json()) as { owner: string; repo: string; branch: string };
  const base = repoPath(owner, repo);
  const { files, canReplaceRules } = await status(token, base, branch);
  const changed: string[] = [];

  if (!files.rules) {
    await putFile(token, base, RULES_PATH, branch, RULES_MD, null, `docs: add ${RULES_PATH} (rules for AI agents working with comments)`);
    changed.push(RULES_PATH);
  } else if (canReplaceRules) {
    await putFile(token, base, RULES_PATH, branch, RULES_MD, files.rules.sha, `docs: update ${RULES_PATH} to v${RULES_VERSION} (add, reply, resolve as an agent)`);
    changed.push(RULES_PATH);
  }
  for (const [path, file] of [["AGENTS.md", files.agents], ["CLAUDE.md", files.claude]] as const) {
    const old = OLD_POINTERS.find((o) => file?.content.includes(o));
    if (file && old) {
      await putFile(token, base, path, branch, file.content.replace(old, POINTER_MD), file.sha, `docs: update the ${RULES_PATH} pointer in ${path}`);
      changed.push(path);
      continue;
    }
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
