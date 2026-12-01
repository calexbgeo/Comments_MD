"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, askNewDocPath, fmtDate, nowIso, qs, useMe } from "@/lib/client";
import {
  anchoredIds, cleanDoc, displayName, insertAnchor, mergeDocs, newId, parseMdc, removeAnchors, serializeMdc, startMarker,
  type MdcDoc, type Thread,
} from "@/lib/mdc";
import { renderMarkdown, selectionToSource, threadRange } from "@/lib/render";
import { compareRank, layoutCards, rankAnchored, rankDraft, rankGeneral } from "@/lib/layout";
import { TopBar } from "./TopBar";
import { useRepo } from "./useRepo";
import { ThreadCard } from "./ThreadCard";
import { MdEditor } from "./MdEditor";
import { Icon } from "./Icon";

type Loaded = { raw: string; sha: string | null; doc: MdcDoc; parseError?: string };
type Pending = { range: Range; start: number; end: number; quote: string; top: number; inCode?: boolean };
type Draft = Pending & { text: string };
type Commit = { sha: string; url: string; message: string; author: string; date: string };

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export function DocView({ owner, repo, path, branch: branchParam }: { owner: string; repo: string; path: string; branch?: string }) {
  const me = useMe();
  const { info, error: repoErr, branch } = useRepo(owner, repo, branchParam);
  const login = me?.user?.login ?? "";
  const router = useRouter();

  const [cur, setCur] = useState<Loaded | null>(null); // latest version from GitHub
  const [old, setOld] = useState<{ commit: Commit; doc: MdcDoc; raw: string } | null>(null); // history view
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState<{ text: string; url?: string }>();
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [editBody, setEditBody] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [history, setHistory] = useState<Commit[] | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [listFilter, setListFilter] = useState<"all" | "open" | "resolved">("all");
  const [focusId, setFocusId] = useState<{ id: string } | null>(null);
  const [tick, setTick] = useState(0);

  const paperRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const sideRef = useRef<HTMLDivElement>(null);
  const rangesRef = useRef(new Map<string, Range>());
  const draftFocused = useRef(false);
  const revealId = useRef<string | null>(null); // card to scroll into view after the next layout

  const canWrite = Boolean(info?.canPush) && !old;
  const filesHref = `/p/${owner}/${repo}${branch ? `?branch=${encodeURIComponent(branch)}` : ""}`;
  const shown = old?.doc ?? cur?.doc ?? null;

  /* ---------------- loading ---------------- */

  const fetchLatest = useCallback(async (): Promise<Loaded> => {
    const r = await api<{ exists: boolean; content: string; sha: string | null }>(
      `/api/file?${qs({ owner, repo, path, ref: branch! })}`,
    );
    if (!r.exists) throw new ApiError(404, "Documentul nu există în acest branch.");
    const parsed = parseMdc(r.content);
    return { raw: r.content, sha: r.sha, doc: { body: parsed.body, threads: parsed.threads }, parseError: parsed.parseError };
  }, [owner, repo, path, branch]);

  const refresh = useCallback(async () => {
    if (!branch) return;
    try {
      setError(undefined);
      const latest = await fetchLatest();
      setCur(latest);
      setStatus({ text: `Actualizat ${new Date().toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [branch, fetchLatest]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { refresh(); }, [refresh]);

  // Pull new comments when coming back to the tab (unless the user is typing).
  const quiet = mode === "view" && !draft && !old && !busy;
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "visible" && quiet) refresh(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [quiet, refresh]);

  /* ---------------- saving (one commit per save, merge on conflict) ---------------- */

  async function commit(mutate: (d: MdcDoc) => MdcDoc, message: string, opts: { clean?: boolean } = {}): Promise<boolean> {
    if (!cur || !branch) return false;
    setBusy(true);
    setError(undefined);
    let baseDoc = cur.doc;
    let mineDoc = mutate(clone(cur.doc));
    let sha = cur.sha;
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        if (opts.clean) mineDoc = cleanDoc(mineDoc);
        const content = serializeMdc(mineDoc);
        try {
          const r = await api<{ sha: string; commit: string; commitUrl: string }>("/api/file", {
            method: "PUT",
            body: JSON.stringify({ owner, repo, branch, path, content, sha, message }),
          });
          setCur({ raw: content, sha: r.sha, doc: parseMdc(content) });
          setStatus({ text: `Salvat în GitHub · ${r.commit.slice(0, 7)}`, url: r.commitUrl });
          if (history) loadHistory();
          return true;
        } catch (e) {
          if (!(e instanceof ApiError && e.conflict)) throw e;
          // Someone else saved meanwhile: merge their version with ours and retry.
          const latest = await fetchLatest();
          const merged = mergeDocs(baseDoc, mineDoc, latest.doc);
          if (merged.conflict) {
            setCur(latest);
            throw new Error("Conflict: altcineva a modificat aceleași rânduri între timp. Am încărcat ultima versiune; refă modificarea.");
          }
          baseDoc = latest.doc;
          mineDoc = merged.doc;
          sha = latest.sha;
        }
      }
      throw new Error("Documentul se schimbă prea des; încearcă din nou.");
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const who = () => ({ author: login, authorName: me?.user?.name || login, at: nowIso() });
  const short = (s: string, n = 50) => (s.length > n ? `${s.slice(0, n)}…` : s).replace(/\s+/g, " ");

  async function saveDraft() {
    if (!draft?.text.trim()) return;
    const id = newId();
    const thread: Thread = {
      id,
      quote: draft.quote.slice(0, 300),
      resolved: false,
      comments: [{ id: newId(), ...who(), body: draft.text.trim() }],
    };
    const { start, end } = draft;
    const ok = await commit(
      (d) => ({ body: insertAnchor(d.body, start, end, id), threads: [...d.threads, thread] }),
      `comment(${login}): ${path} — "${short(draft.text)}"`,
    );
    if (ok) { setDraft(null); setActiveId(id); }
  }

  const reply = (id: string) => (text: string) =>
    commit(
      (d) => ({ ...d, threads: d.threads.map((t) => (t.id === id ? { ...t, comments: [...t.comments, { id: newId(), ...who(), body: text }] } : t)) }),
      `reply(${login}): ${path} — "${short(text)}"`,
    );

  const resolve = (id: string) => (resolved: boolean) =>
    commit(
      (d) => ({
        ...d,
        threads: d.threads.map((t) =>
          t.id !== id ? t : resolved
            ? { ...t, resolved: true, resolvedBy: login, resolvedAt: nowIso() }
            : { ...t, resolved: false, resolvedBy: undefined, resolvedAt: undefined },
        ),
      }),
      `${resolved ? "resolve" : "reopen"}(${login}): ${path} — thread ${id}`,
    ).then((ok) => { if (ok && resolved && !showResolved) setActiveId(null); });

  const editComment = (tid: string) => (cid: string, text: string) =>
    commit(
      (d) => ({
        ...d,
        threads: d.threads.map((t) => (t.id !== tid ? t : {
          ...t,
          comments: t.comments.map((c) => (c.id === cid && c.author === login ? { ...c, body: text, editedAt: nowIso() } : c)),
        })),
      }),
      `edit-comment(${login}): ${path} — "${short(text)}"`,
    );

  const deleteComment = (tid: string) => (cid: string) => {
    if (!confirm("Ștergi acest comentariu?")) return;
    commit(
      (d) => ({ ...d, threads: d.threads.map((t) => (t.id !== tid ? t : { ...t, comments: t.comments.filter((c) => c.id !== cid) })) }),
      `delete-comment(${login}): ${path} — thread ${tid}`,
    );
  };

  const deleteThread = (tid: string) => () => {
    if (!confirm("Ștergi tot thread-ul, cu toate răspunsurile? (Rămâne doar în istoricul Git.)")) return;
    commit(
      (d) => ({ body: removeAnchors(d.body, tid), threads: d.threads.filter((t) => t.id !== tid) }),
      `delete-thread(${login}): ${path} — thread ${tid}`,
    ).then((ok) => { if (ok) setActiveId(null); });
  };

  async function deleteAll() {
    if (!confirm(`Ștergi toate comentariile din document (${threads.length} thread-uri, inclusiv cele rezolvate)? Textul rămâne neschimbat; comentariile rămân doar în istoricul Git.`)) return;
    const ok = await commit((d) => d, `clean(${login}): ${path} — remove all comments`, { clean: true });
    if (ok) { setActiveId(null); setListOpen(false); }
  }

  async function renameDoc() {
    if (!cur?.sha) return;
    const to = askNewDocPath(path);
    if (!to) return;
    setBusy(true);
    setError(undefined);
    try {
      await api("/api/file", {
        method: "PATCH",
        body: JSON.stringify({ owner, repo, branch, from: path, to, sha: cur.sha, message: `docs(${login}): rename ${path} to ${to}` }),
      });
      router.replace(`/p/${owner}/${repo}/doc?${qs({ path: to, ...(branch ? { branch } : {}) })}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  async function deleteDoc() {
    if (!cur?.sha) return;
    const n = threads.length;
    if (!confirm(`Ștergi documentul ${path}${n ? `, cu cele ${n} thread-uri de comentarii` : ""}? Se face un commit; fișierul rămâne în istoricul Git.`)) return;
    setBusy(true);
    setError(undefined);
    try {
      await api("/api/file", {
        method: "DELETE",
        body: JSON.stringify({ owner, repo, branch, path, sha: cur.sha, message: `docs(${login}): delete ${path}` }),
      });
      router.push(filesHref);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  async function saveEdit(clean = false) {
    if (clean && !confirm("Salvezi documentul fără niciun comentariu? Toate thread-urile vor fi șterse (rămân doar în istoricul Git).")) return;
    const body = editBody;
    const ok = await commit((d) => ({ ...d, body }), clean ? `clean(${login}): ${path} — remove all comments` : `edit(${login}): ${path}`, { clean });
    if (ok) setMode("view");
  }

  function startEdit() {
    if (!cur) return;
    setEditBody(cur.doc.body);
    setDraft(null);
    setPending(null);
    setMode("edit");
  }

  function cancelEdit() {
    if (editBody !== cur?.doc.body && !confirm("Renunți la modificările nesalvate?")) return;
    setMode("view");
  }

  /* ---------------- history ---------------- */

  async function loadHistory() {
    try {
      const r = await api<{ commits: Commit[] }>(`/api/history?${qs({ owner, repo, path, ref: branch! })}`);
      setHistory(r.commits);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function openVersion(c: Commit) {
    try {
      const r = await api<{ content: string }>(`/api/file?${qs({ owner, repo, path, ref: c.sha })}`);
      setOld({ commit: c, raw: r.content, doc: parseMdc(r.content) });
      setActiveId(null);
      setDraft(null);
      setPending(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function restore() {
    if (!old || !confirm(`Restaurezi versiunea din ${fmtDate(old.commit.date)}? Se creează un commit nou.`)) return;
    const doc = clone(old.doc);
    const sha7 = old.commit.sha.slice(0, 7);
    // Overwrite on top of the latest version (no merge).
    try {
      const latest = await fetchLatest();
      setCur(latest);
      setBusy(true);
      const content = serializeMdc(doc);
      const r = await api<{ sha: string; commit: string; commitUrl: string }>("/api/file", {
        method: "PUT",
        body: JSON.stringify({ owner, repo, branch, path, content, sha: latest.sha, message: `restore(${login}): ${path} to ${sha7}` }),
      });
      setCur({ raw: content, sha: r.sha, doc: parseMdc(content) });
      setOld(null);
      setStatus({ text: `Restaurat · ${r.commit.slice(0, 7)}`, url: r.commitUrl });
      loadHistory();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /* ---------------- rendering & selection ---------------- */

  // Images go through our server with the user's token, so they also load from private repos.
  const imgRef = old?.commit.sha ?? branch ?? "";
  const resolveImage = useMemo(() => {
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";
    return (src: string) => {
      const full = decodeURIComponent(new URL(src.startsWith("/") ? src : dir + src, "https://x/").pathname.slice(1));
      return `/api/raw?${qs({ owner, repo, ref: imgRef, path: full })}`;
    };
  }, [owner, repo, path, imgRef]);

  const body = shown?.body ?? "";
  const rendered = useMemo(() => renderMarkdown(body, { resolveImage }), [body, resolveImage]);
  const anchored = useMemo(() => anchoredIds(body), [body]);
  const threads = shown?.threads ?? [];
  // Threads whose text was deleted become general comments, shown at the top.
  // (Same order as the sidebar layout, so narrow screens list them the same way.)
  const rankOf = (t: Thread, i: number) => (anchored.has(t.id) ? rankAnchored(body.indexOf(startMarker(t.id)), i) : rankGeneral(i));
  const visibleThreads = threads
    .map((t, i) => ({ t, rank: rankOf(t, i) }))
    .filter(({ t }) => showResolved || !t.resolved)
    .sort((a, b) => compareRank(a.rank, b.rank))
    .map(({ t }) => t);
  const openCount = threads.filter((t) => !t.resolved).length;
  // "All comments" list: newest activity first.
  const lastAt = (t: Thread) => t.comments.reduce((m, c) => (c.at > m ? c.at : m), t.resolvedAt ?? "");
  const listed = threads
    .filter((t) => listFilter === "all" || (listFilter === "open") === !t.resolved)
    .sort((a, b) => lastAt(b).localeCompare(lastAt(a)));

  function goToThread(t: Thread) {
    if (t.resolved) setShowResolved(true);
    setListOpen(false);
    setActiveId(t.id);
    setFocusId({ id: t.id });
  }

  // Scroll to a thread picked from the list (after cards are laid out).
  useEffect(() => {
    if (!focusId) return;
    const r = rangesRef.current.get(focusId.id);
    const card = sideRef.current?.querySelector<HTMLElement>(`[data-tid="${CSS.escape(focusId.id)}"]`);
    const top = r ? r.getBoundingClientRect().top : card?.getBoundingClientRect().top;
    if (top !== undefined) window.scrollTo({ top: window.scrollY + top - 160, behavior: "smooth" });
  }, [focusId]);

  function onSelect() {
    if (!canWrite || mode !== "view" || draft) return;
    const root = articleRef.current!;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return setPending(null);
    const range = sel.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) return setPending(null);
    const top = range.getBoundingClientRect().top - paperRef.current!.getBoundingClientRect().top;
    const inCode = Array.from(root.querySelectorAll("pre")).some((p) => range.intersectsNode(p));
    const src = selectionToSource(root, range, body);
    if (!src && !inCode) return setPending(null);
    setPending({ range: range.cloneRange(), start: src?.start ?? 0, end: src?.end ?? 0, quote: range.toString().trim(), top, inCode });
  }

  // Follow the selection wherever it changes (mouse released outside the text,
  // keyboard, a new selection replacing the old one), once per frame.
  const onSelectRef = useRef(onSelect);
  useLayoutEffect(() => { onSelectRef.current = onSelect; });
  useEffect(() => {
    let raf = 0;
    const onChange = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => onSelectRef.current());
    };
    document.addEventListener("selectionchange", onChange);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("selectionchange", onChange); };
  }, []);

  function startDraft() {
    if (!pending || pending.inCode) return;
    draftFocused.current = false;
    setDraft({ ...pending, text: "" });
    setPending(null);
    setActiveId(null);
    window.getSelection()?.removeAllRanges();
  }

  // Ctrl/Cmd+Alt+M = add comment (as in Google Docs)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.altKey && e.code === "KeyM" && pending) { e.preventDefault(); startDraft(); }
      if (e.key === "Escape") { setDraft(null); setActiveId(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function onArticleClick(e: React.MouseEvent) {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) return;
    type CaretDoc = Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
    const d = document as CaretDoc;
    let node: Node | undefined; let off = 0;
    const p = d.caretPositionFromPoint?.(e.clientX, e.clientY);
    if (p) { node = p.offsetNode; off = p.offset; }
    else {
      const r = document.caretRangeFromPoint?.(e.clientX, e.clientY);
      if (r) { node = r.startContainer; off = r.startOffset; }
    }
    if (!node) return;
    let best: string | null = null; let bestLen = Infinity;
    for (const t of visibleThreads) {
      const r = rangesRef.current.get(t.id);
      if (r && r.isPointInRange(node, off)) {
        const len = r.toString().length;
        if (len < bestLen) { best = t.id; bestLen = len; }
      }
    }
    if (best !== activeId) revealId.current = best;
    setActiveId(best);
  }

  // Highlights (CSS Custom Highlight API: no DOM changes) + card layout.
  useLayoutEffect(() => {
    const root = articleRef.current;
    const side = sideRef.current;
    const paper = paperRef.current;
    if (!root || !side || !paper || mode !== "view") return;

    const ranges = new Map<string, Range>();
    for (const t of threads) {
      const r = threadRange(root, t.id);
      if (r) ranges.set(t.id, r);
    }
    rangesRef.current = ranges;

    if (typeof CSS !== "undefined" && "highlights" in CSS) {
      const normal: Range[] = [];
      const active: Range[] = [];
      for (const t of threads) {
        const r = ranges.get(t.id);
        if (!r || t.resolved) continue;
        (t.id === activeId ? active : normal).push(r);
      }
      CSS.highlights.set("mdc", new Highlight(...normal));
      CSS.highlights.set("mdc-active", new Highlight(...active));
      CSS.highlights.set("mdc-draft", draft ? new Highlight(draft.range) : new Highlight());
    }

    // Place cards next to their text, without overlapping.
    if (window.matchMedia("(max-width: 900px)").matches) {
      // Narrow screens: cards flow below the text, so scrolling to the box is wanted.
      paper.style.minHeight = "";
      if (draft && !draftFocused.current) {
        side.querySelector<HTMLTextAreaElement>("[data-draft-input]")?.focus();
        draftFocused.current = true;
      }
      return;
    }
    const sideRect = side.getBoundingClientRect();
    const sideTop = sideRect.top;
    const threadIndex = new Map(threads.map((t, i) => [t.id, i]));
    const cards = Array.from(side.querySelectorAll<HTMLElement>("[data-tid]"));
    const items = cards.map((el) => {
      const id = el.dataset.tid!;
      const h = el.offsetHeight;
      if (id === "__draft" && draft) {
        return { el, id, h, rank: rankDraft(draft.start), want: draft.top + paper.getBoundingClientRect().top - sideTop };
      }
      const index = threadIndex.get(id) ?? 0;
      if (!anchored.has(id)) return { el, id, h, rank: rankGeneral(index), want: Number.NaN };
      const r = ranges.get(id);
      return { el, id, h, rank: rankAnchored(body.indexOf(startMarker(id)), index), want: r ? r.getBoundingClientRect().top - sideTop : Number.NaN };
    });
    const { tops, bottom } = layoutCards(items);
    for (const it of items) it.el.style.top = `${tops.get(it.id)}px`;
    side.style.minHeight = `${bottom + 40}px`;
    // More comments than document: grow the page so the cards stay next to it
    // (never pull cards up: the one being read or edited would move).
    const docEnd = root.getBoundingClientRect().bottom - sideTop;
    const paperTop = paper.getBoundingClientRect().top - sideTop;
    paper.style.minHeight = bottom > docEnd ? `max(70vh, ${Math.ceil(bottom - paperTop + 48)}px)` : "";

    // Bring a card into view without moving any card: the new-comment box when
    // it opens, or a card picked by clicking its text, if it is off screen.
    // Uses the computed position (the CSS transition may still be running).
    const reveal = (id: string) => {
      const it = items.find((x) => x.id === id);
      if (!it) return;
      const top = sideTop + tops.get(id)!;
      const headerBottom = document.querySelector(".doctoolbar")?.getBoundingClientRect().bottom ?? 0;
      if (top + it.h > window.innerHeight - 16) {
        window.scrollBy({ top: Math.min(top + it.h - window.innerHeight + 24, top - headerBottom - 16), behavior: "smooth" });
      } else if (top < headerBottom + 8) {
        window.scrollBy({ top: top - headerBottom - 16, behavior: "smooth" });
      }
    };
    if (revealId.current) {
      reveal(revealId.current);
      revealId.current = null;
    }

    // Focus the new-comment box once it is placed; preventScroll because
    // reveal() above already scrolled only as much as needed.
    if (draft && !draftFocused.current) {
      reveal("__draft");
      side.querySelector<HTMLTextAreaElement>("[data-draft-input]")?.focus({ preventScroll: true });
      draftFocused.current = true;
    }
  });

  // Cards change height on their own (typing a reply, editing a comment):
  // lay them out again so the new-comment box and the active card push the others away.
  useEffect(() => {
    const side = sideRef.current;
    if (!side || typeof ResizeObserver === "undefined") return;
    const heights = new WeakMap<Element, number>();
    const ro = new ResizeObserver((entries) => {
      let changed = false;
      for (const e of entries) {
        const h = Math.round(e.borderBoxSize?.[0]?.blockSize ?? e.contentRect.height);
        if (heights.get(e.target) !== h) { heights.set(e.target, h); changed = true; }
      }
      if (changed) setTick((t) => t + 1);
    });
    const observeAll = () => side.querySelectorAll("[data-tid]").forEach((el) => ro.observe(el));
    observeAll();
    const mo = new MutationObserver(observeAll);
    mo.observe(side, { childList: true });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, []);

  useEffect(() => {
    const onResize = () => setTick((t) => t + 1);
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  void tick;

  /* ---------------- UI ---------------- */

  const name = path.split("/").pop();
  const crumbs = (
    <>
      <span>/</span>
      <Link href={filesHref}>{owner}/{repo}</Link>
      <span>/</span>
      <span className="cur" title={path}>{name}</span>
    </>
  );

  return (
    <>
      <TopBar me={me} crumbs={crumbs} />
      <div className="doctoolbar">
        {mode === "view" ? (
          <>
            <button className="btn small" onClick={refresh} disabled={busy || !!old} title="Trage ultimele modificări și comentarii din GitHub"><Icon name="refresh" /> Refresh</button>
            {canWrite && <button className="btn small" onClick={startEdit} disabled={busy || !cur}><Icon name="edit" /> Editează</button>}
            <button
              className={`btn small${listOpen ? " primary" : ""}`}
              onClick={() => { setListOpen(!listOpen); setHistory(null); setOld(null); }}
              title="Lista tuturor comentariilor, inclusiv cele rezolvate și cele vechi"
            >
              <Icon name="comment" /> Toate comentariile ({threads.length})
            </button>
            <button className={`btn small${history ? " primary" : ""}`} onClick={() => { setListOpen(false); if (history) { setHistory(null); setOld(null); } else loadHistory(); }}>
              <Icon name="history" /> Istoric versiuni
            </button>
            {canWrite && threads.length > 0 && (
              <button className="btn small danger" onClick={deleteAll} disabled={busy || !cur} title="Șterge toate comentariile și ancorele lor din document">
                <Icon name="trash" /> Șterge toate comentariile
              </button>
            )}
            {canWrite && (
              <button className="btn small" onClick={renameDoc} disabled={busy || !cur?.sha} title="Schimbă numele sau folderul documentului">
                <Icon name="rename" /> Redenumește
              </button>
            )}
            {canWrite && (
              <button className="btn small danger" onClick={deleteDoc} disabled={busy || !cur?.sha} title="Șterge fișierul din repo (rămâne în istoricul Git)">
                <Icon name="trash" /> Șterge documentul
              </button>
            )}
            <label className="row" style={{ fontSize: 13, gap: 4 }}>
              <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} /> Arată rezolvate
            </label>
            <span className="status">{openCount} comentarii deschise</span>
          </>
        ) : (
          <>
            <button className="btn primary small" onClick={() => saveEdit(false)} disabled={busy}>Salvează</button>
            <button className="btn small danger" onClick={() => saveEdit(true)} disabled={busy}>Salvează fără comentarii</button>
            <button className="btn small" onClick={cancelEdit} disabled={busy}>Renunță</button>
            <span className="status">Punctele galbene marchează textul comentat. Dacă ștergi textul, comentariul rămâne fără ancoră.</span>
          </>
        )}
        <div style={{ flex: 1 }} />
        {busy && <span className="status">Se salvează…</span>}
        {!busy && status && (
          <span className="status">{status.url ? <a href={status.url} target="_blank" rel="noreferrer">{status.text}</a> : status.text}</span>
        )}
      </div>

      <div className="docwrap">
        <div>
          {(error || repoErr) && <div className="banner">{error || repoErr}</div>}
          {cur?.parseError && <div className="banner">Blocul de comentarii din fișier nu e JSON valid, așa că îl afișez ca text. ({cur.parseError})</div>}
          {info && !info.canPush && <div className="banner info">Doar citire: nu ai drept de scriere în acest repo.</div>}
          {old && (
            <div className="banner info row" style={{ justifyContent: "space-between" }}>
              <span>Vizualizezi versiunea din <b>{fmtDate(old.commit.date)}</b> ({old.commit.author}, {old.commit.sha.slice(0, 7)}).</span>
              <span className="row">
                {info?.canPush && <button className="btn small" onClick={restore} disabled={busy}>Restaurează</button>}
                <button className="btn small" onClick={() => setOld(null)}>Înapoi la ultima versiune</button>
              </span>
            </div>
          )}

          {mode === "edit" ? (
            <MdEditor initial={editBody} onChange={setEditBody} />
          ) : (
            <div className="paper" ref={paperRef}>
              {!shown && !error && <p className="muted">Se încarcă…</p>}
              <article className="md" ref={articleRef} onMouseUp={onSelect} onKeyUp={onSelect} onClick={onArticleClick}>
                {rendered}
              </article>
              {pending && !draft && (
                <button
                  className="addbtn"
                  style={{ top: pending.top }}
                  title={pending.inCode ? "Nu se pot comenta blocurile de cod" : "Adaugă comentariu (Ctrl+Alt+M)"}
                  disabled={pending.inCode}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={startDraft}
                >
                  <Icon name={pending.inCode ? "ban" : "comment"} size={18} />
                </button>
              )}
            </div>
          )}
        </div>

        <aside className="sidebar" ref={sideRef}>
          {mode === "view" && history && (
            <div className="card history" style={{ padding: 8, marginBottom: 16, position: "relative", zIndex: 6 }}>
              <div className="sidehead" style={{ padding: "4px 10px" }}>Istoric versiuni</div>
              <button className={`item${!old ? " sel" : ""}`} onClick={() => setOld(null)}>
                <div className="msg"><b>Versiunea curentă</b></div>
              </button>
              {history.map((c) => (
                <button key={c.sha} className={`item${old?.commit.sha === c.sha ? " sel" : ""}`} onClick={() => openVersion(c)} title={c.message}>
                  <div className="msg">{c.message.split("\n")[0]}</div>
                  <div className="meta">{c.author} · {fmtDate(c.date)} · <a href={c.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{c.sha.slice(0, 7)}</a></div>
                </button>
              ))}
            </div>
          )}
          {mode === "view" && listOpen && !history && (
            <div className="card history allc" style={{ padding: 8 }}>
              <div className="sidehead" style={{ padding: "4px 10px" }}>Toate comentariile</div>
              <div className="tabs">
                {([["all", `Toate (${threads.length})`], ["open", `Deschise (${openCount})`], ["resolved", `Rezolvate (${threads.length - openCount})`]] as const).map(([k, label]) => (
                  <button key={k} className={`btn small${listFilter === k ? " sel" : ""}`} onClick={() => setListFilter(k)}>{label}</button>
                ))}
              </div>
              {listed.length === 0 && <p className="muted" style={{ fontSize: 13, padding: "0 10px" }}>Niciun comentariu aici.</p>}
              {listed.map((t) => {
                const first = t.comments[0];
                const last = t.comments[t.comments.length - 1];
                return (
                  <button key={t.id} className="item" onClick={() => goToThread(t)}>
                    {t.quote && <div className={`quote${anchored.has(t.id) ? "" : " orphan"}`}>{t.quote}</div>}
                    <div className="first">{first ? <><b>{displayName(first)}:</b> {first.body}</> : <i>(fără text)</i>}</div>
                    <div className="meta row" style={{ gap: 6, flexWrap: "wrap" }}>
                      <span className={`badge${t.resolved ? "" : " open"}`}>{t.resolved ? "Rezolvat" : "Deschis"}</span>
                      {first && <span>{fmtDate(first.at)}</span>}
                      {t.comments.length > 1 && <span>· {t.comments.length - 1} răspunsuri, ultimul {displayName(last)}</span>}
                      {!anchored.has(t.id) && <span>· comentariu general (text șters)</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          {mode === "view" && !history && !listOpen && (
            <>
              {draft && (
                <div className="thread active" data-tid="__draft">
                  <div className="quote">{draft.quote}</div>
                  <div className="comment"><div className="who"><b>{me?.user?.name || login}</b></div></div>
                  <textarea
                    className="text"
                    data-draft-input
                    placeholder="Adaugă un comentariu…"
                    value={draft.text}
                    onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveDraft(); }}
                  />
                  <div className="actions">
                    <button className="btn small" onClick={() => setDraft(null)} disabled={busy}>Anulează</button>
                    <button className="btn primary small" onClick={saveDraft} disabled={busy || !draft.text.trim()}>Save</button>
                  </div>
                </div>
              )}
              {visibleThreads.map((t) => (
                <ThreadCard
                  key={t.id}
                  thread={t}
                  anchored={anchored.has(t.id)}
                  active={activeId === t.id}
                  canWrite={canWrite}
                  busy={busy}
                  login={login}
                  onActivate={() => setActiveId(t.id)}
                  onReply={reply(t.id)}
                  onResolve={resolve(t.id)}
                  onEdit={editComment(t.id)}
                  onDeleteComment={deleteComment(t.id)}
                  onDeleteThread={deleteThread(t.id)}
                />
              ))}
              {shown && visibleThreads.length === 0 && !draft && (
                <p className="muted" style={{ fontSize: 13 }}>
                  {canWrite ? <>Selectează un text din document și apasă <Icon name="comment" size={13} style={{ verticalAlign: "-2px" }} /> ca să adaugi un comentariu.</> : "Niciun comentariu."}
                </p>
              )}
            </>
          )}
        </aside>
      </div>
    </>
  );
}
