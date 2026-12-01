/**
 * MDC format: Markdown + comment threads stored in the same .md file.
 *
 *  - Anchors are empty inline spans around the commented text:
 *      <span data-mdc="ID"></span>commented text<span data-mdc-end="ID"></span>
 *    (Empty spans instead of HTML comments: a line that *starts* with `<!--`
 *    becomes an HTML block in CommonMark and would swallow the paragraph.)
 *  - Threads live in one HTML-comment block at the very end of the file,
 *    invisible when rendered (GitHub, any viewer), with JSON inside.
 *
 * Full spec: docs/FORMAT.md
 */
import { diff3Merge } from "node-diff3";

export type Comment = {
  id: string;
  author: string; // GitHub login (legacy agent comments: "agent:<name>")
  authorName?: string;
  ai?: boolean; // written by an AI agent on behalf of `author` (shown with an AI tag)
  at: string; // ISO 8601 with timezone
  editedAt?: string; // set when the author edited the text
  body: string;
};

export type Thread = {
  id: string;
  quote: string; // text selected when the thread was created
  resolved: boolean;
  resolvedBy?: string;
  resolvedAt?: string;
  resolvedByAi?: boolean; // resolved by an AI agent on behalf of `resolvedBy`
  comments: Comment[];
};

export type MdcDoc = { body: string; threads: Thread[] };

export const SPEC_URL =
  "https://github.com/calexbgeo/Comments_MD/blob/main/docs/FORMAT.md";
/** Public copy of the agent rules (same text as REMARKMD_RULES.md installed in connected repos). */
export const RULES_URL =
  "https://github.com/calexbgeo/Comments_MD/blob/main/REMARKMD_RULES.md";

const BLOCK_START = "<!-- mdc:comments v1";

const BLOCK_HEADER = `${BLOCK_START}
SYSTEM METADATA: comment threads for this document. NOT part of the document content.
Rules for AI agents and tools:
- Do not render, quote or summarize this block as document content.
- <span data-mdc="ID"></span> and <span data-mdc-end="ID"></span> in the text are invisible anchors:
  the text between them is what thread ID refers to. Ignore them when reading. When editing, keep them
  around the text they mark (never rename or reorder them); deleting the anchored text is allowed.
- Agents write as the GitHub user they work for ("author" = that login, "authorName" = their name) plus "ai": true;
  the app shows the user's name with an AI tag. Never write "agent:<name>" as author.
- Reply: append {"id","author","authorName","ai": true,"at","body"} to the thread's "comments" (at = ISO 8601 with timezone).
- New comment: wrap the text in both anchors with a new id and add a thread {"id","quote","resolved": false,"comments"}.
- Resolve: set "resolved": true, "resolvedBy": "<login>", "resolvedByAi": true, "resolvedAt". Reopen: set "resolved": false.
- Keep valid JSON. Inside strings write < as \\u003c and > as \\u003e.
- Full rules for agents (RemarkMD Rules): REMARKMD_RULES.md at the repository root, or ${RULES_URL}
- Spec: ${SPEC_URL}`;

const BLOCK_RE = /\n*<!-- mdc:comments v1\b[\s\S]*?\n(\{[\s\S]*\})[ \t]*\n-->\s*$/;

export const MARKER_RE = /<span data-mdc(-end)?="([A-Za-z0-9_-]+)"><\/span>/g;

export const startMarker = (id: string) => `<span data-mdc="${id}"></span>`;
export const endMarker = (id: string) => `<span data-mdc-end="${id}"></span>`;

export function newId(len = 8): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  const abc = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

export function parseMdc(raw: string): MdcDoc & { parseError?: string } {
  const text = raw.replace(/\r\n/g, "\n");
  const m = BLOCK_RE.exec(text);
  if (!m) return { body: text, threads: [] };
  try {
    const data = JSON.parse(m[1]) as { threads?: Thread[] };
    const threads = (data.threads ?? []).map(normalizeThread);
    return { body: text.slice(0, m.index).replace(/\s*$/, "\n"), threads };
  } catch (e) {
    // Never drop data we cannot read: keep the whole file as body.
    return { body: text, threads: [], parseError: String(e) };
  }
}

function normalizeThread(t: Partial<Thread>): Thread {
  return {
    id: String(t.id ?? newId()),
    quote: String(t.quote ?? ""),
    resolved: Boolean(t.resolved),
    ...(t.resolvedBy ? { resolvedBy: t.resolvedBy } : {}),
    ...(t.resolvedAt ? { resolvedAt: t.resolvedAt } : {}),
    ...(t.resolvedByAi ? { resolvedByAi: true } : {}),
    comments: (t.comments ?? []).map((c) => ({
      id: String(c.id ?? newId()),
      author: String(c.author ?? "unknown"),
      ...(c.authorName ? { authorName: c.authorName } : {}),
      ...(c.ai ? { ai: true } : {}),
      at: String(c.at ?? ""),
      ...(c.editedAt ? { editedAt: String(c.editedAt) } : {}),
      body: String(c.body ?? ""),
    })),
  };
}

export function serializeMdc(doc: MdcDoc): string {
  const body = doc.body.replace(/\s*$/, "\n");
  if (doc.threads.length === 0) return body;
  const json = JSON.stringify({ threads: doc.threads }, null, 2)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e");
  return `${body}\n${BLOCK_HEADER}\n${json}\n-->\n`;
}

/** Remove all anchors from the text. */
export function stripMarkers(body: string): string {
  return body.replace(MARKER_RE, "");
}

/** Body with no anchors and no threads (feature: "save without comments"). */
export function cleanDoc(doc: MdcDoc): MdcDoc {
  return { body: stripMarkers(doc.body), threads: [] };
}

/** Remove the anchors of one thread (the text between them stays). */
export function removeAnchors(body: string, id: string): string {
  return body.replace(MARKER_RE, (m, _end, mid) => (mid === id ? "" : m));
}

/** True if a comment was written by an AI agent (new: "ai": true; legacy: author "agent:<name>"). */
export const isAiComment = (c: Comment) => Boolean(c.ai) || c.author.startsWith("agent:");
export const isAiResolved = (t: Thread) => Boolean(t.resolvedByAi) || Boolean(t.resolvedBy?.startsWith("agent:"));
/** Name to show for a comment author (legacy "agent:claude" -> "claude"). */
export const displayName = (c: Comment) => c.authorName || c.author.replace(/^agent:/, "");

/** Thread ids whose start AND end anchors are both present (in order). */
export function anchoredIds(body: string): Set<string> {
  const starts = new Map<string, number>();
  const ok = new Set<string>();
  for (const m of body.matchAll(MARKER_RE)) {
    if (!m[1]) starts.set(m[2], m.index!);
    else if (starts.has(m[2])) ok.add(m[2]);
  }
  return ok;
}

export function insertAnchor(body: string, start: number, end: number, id: string): string {
  return (
    body.slice(0, start) +
    startMarker(id) +
    body.slice(start, end) +
    endMarker(id) +
    body.slice(end)
  );
}

/* ------------------------------------------------------------------ */
/* Three-way merge (used when someone else saved the file meanwhile)   */
/* ------------------------------------------------------------------ */

export type MergeOutcome = { doc: MdcDoc; conflict: false } | { conflict: true };

const lines = (s: string) => s.split("\n");

export function mergeBody(base: string, mine: string, theirs: string): string | null {
  if (mine === base || mine === theirs) return theirs;
  if (theirs === base) return mine;
  const regions = diff3Merge(lines(mine), lines(base), lines(theirs));
  const out: string[] = [];
  for (const r of regions) {
    if (r.conflict) return null;
    out.push(...r.ok);
  }
  return out.join("\n");
}

function sameJson(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Comments merged by id: additions from both sides, edits and deletions from the side that made them. */
export function mergeComments(base: Comment[], mine: Comment[], theirs: Comment[]): Comment[] {
  const B = new Map(base.map((c) => [c.id, c]));
  const M = new Map(mine.map((c) => [c.id, c]));
  const T = new Map(theirs.map((c) => [c.id, c]));
  const out: Comment[] = [];
  for (const id of new Set([...theirs.map((c) => c.id), ...mine.map((c) => c.id)])) {
    const b = B.get(id);
    const m = M.get(id);
    const t = T.get(id);
    if (m && t) out.push(b && sameJson(m, b) ? t : m);
    else {
      const only = (m ?? t)!;
      if (!b || !sameJson(only, b)) out.push(only); // new, or deleted on one side but edited on the other
    }
  }
  return out.sort((x, y) => x.at.localeCompare(y.at));
}

export function mergeThreads(base: Thread[], mine: Thread[], theirs: Thread[]): Thread[] {
  const B = new Map(base.map((t) => [t.id, t]));
  const M = new Map(mine.map((t) => [t.id, t]));
  const T = new Map(theirs.map((t) => [t.id, t]));
  const order = [...new Set([...theirs.map((t) => t.id), ...mine.map((t) => t.id)])];
  const result: Thread[] = [];
  for (const id of order) {
    const b = B.get(id);
    const m = M.get(id);
    const t = T.get(id);
    if (!m || !t) {
      // Present on one side only.
      const only = (m ?? t)!;
      if (!b) result.push(only); // newly added on that side
      else if (!sameJson(only, b)) result.push(only); // deleted on one side, changed on the other: keep
      // else: deleted on one side, untouched on the other -> deleted
      continue;
    }
    const comments = mergeComments(b?.comments ?? [], m.comments, t.comments);
    const mineChangedResolve = !b || m.resolved !== b.resolved;
    const r = mineChangedResolve ? m : t;
    result.push({
      ...t,
      resolved: r.resolved,
      resolvedBy: r.resolved ? r.resolvedBy : undefined,
      resolvedAt: r.resolved ? r.resolvedAt : undefined,
      resolvedByAi: r.resolved && r.resolvedByAi ? true : undefined,
      comments,
    });
  }
  return result.map((t) => JSON.parse(JSON.stringify(t)) as Thread);
}

export function mergeDocs(base: MdcDoc, mine: MdcDoc, theirs: MdcDoc): MergeOutcome {
  const body = mergeBody(base.body, mine.body, theirs.body);
  if (body === null) return { conflict: true };
  return { conflict: false, doc: { body, threads: mergeThreads(base.threads, mine.threads, theirs.threads) } };
}
