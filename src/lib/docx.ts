/**
 * Import a .docx (Google Docs → File → Download → Word, or Microsoft Word)
 * into an MDC document: Markdown body + comment threads anchored on the exact
 * text the comments refer to (taken from commentRangeStart/End in the file).
 *
 * Runs in the browser and in Node (no dependencies): a tiny ZIP reader on top
 * of DecompressionStream and a tiny XML parser.
 */
import { anchoredIds, endMarker, newId, removeAnchors, startMarker, type Comment, type MdcDoc, type Thread } from "./mdc.ts";

export type DocxImport = {
  doc: MdcDoc;
  /** Title suggestion (document title or first heading). */
  title: string;
  stats: { threads: number; comments: number; unanchored: number; images: number; skippedToc: boolean };
};

/* ---------------- ZIP ---------------- */

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzip(buf: Uint8Array): Promise<Map<string, Uint8Array>> {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Fișierul nu este un .docx valid (arhivă ZIP).");
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const out = new Map<string, Uint8Array>();
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("Arhivă .docx coruptă.");
    const method = dv.getUint16(p + 10, true);
    const size = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!name.endsWith(".xml") && !name.endsWith(".rels")) continue;
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const raw = buf.subarray(start, start + size);
    if (method === 0) out.set(name, raw);
    else if (method === 8) out.set(name, await inflateRaw(raw));
  }
  return out;
}

/* ---------------- XML ---------------- */

type XEl = { tag: string; attrs: Record<string, string>; kids: XNode[] };
type XNode = XEl | string;

const ENT: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const decodeEnt = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m,
  );

function parseXml(src: string): XEl {
  const root: XEl = { tag: "#root", attrs: {}, kids: [] };
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<![^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)([^>]*?)(\/?)>|([^<]+)/g;
  for (let m; (m = re.exec(src)); ) {
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.kids.push(m[1]);
    else if (m[2]) { if (stack.length > 1) stack.pop(); }
    else if (m[3]) {
      const el: XEl = { tag: m[3], attrs: {}, kids: [] };
      for (const a of m[4].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) el.attrs[a[1]] = decodeEnt(a[2] ?? a[3]);
      top.kids.push(el);
      if (!m[5]) stack.push(el);
    } else if (m[6]) top.kids.push(decodeEnt(m[6]));
  }
  return root;
}

const els = (e: XEl | undefined) => (e ? (e.kids.filter((k) => typeof k !== "string") as XEl[]) : []);
const child = (e: XEl | undefined, tag: string) => els(e).find((k) => k.tag === tag);
const path = (e: XEl | undefined, ...tags: string[]) => tags.reduce<XEl | undefined>((x, t) => child(x, t), e);
function* descendants(e: XEl, tag: string): Generator<XEl> {
  for (const k of els(e)) {
    if (k.tag === tag) yield k;
    yield* descendants(k, tag);
  }
}
const textOf = (e: XEl): string => e.kids.map((k) => (typeof k === "string" ? (e.tag === "w:t" ? k : "") : textOf(k))).join("");
const flag = (rPr: XEl | undefined, tag: string) => {
  const x = child(rPr, tag);
  return Boolean(x) && !["0", "false", "none"].includes(x!.attrs["w:val"] ?? "1");
};

/* ---------------- conversion ---------------- */

const ESC = /([\\`*_[\]<>|~])/g;
const esc = (s: string) => s.replace(ESC, "\\$1");
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "anonim";
const isoTz = (d?: string) => (!d ? new Date().toISOString() : /Z$/.test(d) ? d.replace(/Z$/, "+00:00") : /[+-]\d\d:\d\d$/.test(d) ? d : `${d}+00:00`);
const WORD = /[\p{L}\p{N}_]/u;
const PUNCT = /[\p{P}\p{S}]/u;
/** Parentheses, `|` (table cells) and whitespace would end or split a Markdown link target. */
const encodeUrl = (url: string) =>
  url.replace(/[()|<>\s]/g, (c) => (c.charCodeAt(0) < 0x80 ? `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}` : encodeURIComponent(c)));
/**
 * Placed between emphasis delimiters that would otherwise not parse
 * ("**foo*****bar***", "**(x)**y"). Raw HTML: invisible in the app and on GitHub.
 */
const SEP = "<span></span>";

type Item = { k: "t"; text: string; b: boolean; i: boolean } | { k: "m"; md: string } | { k: "s" | "e"; cid: string };

export async function docxToMdc(data: ArrayBuffer | Uint8Array): Promise<DocxImport> {
  const files = await unzip(data instanceof Uint8Array ? data : new Uint8Array(data));
  const dec = new TextDecoder();
  const xml = (name: string) => {
    const f = files.get(name);
    return f ? parseXml(dec.decode(f)) : undefined;
  };
  const document = xml("word/document.xml");
  const body = path(document, "w:document", "w:body");
  if (!body) throw new Error("Fișierul nu conține un document Word (word/document.xml).");

  // Styles: id -> lowercase name ("heading 1", "title"), works for localized style ids too.
  const styleName = new Map<string, string>();
  for (const s of descendants(xml("word/styles.xml") ?? { tag: "", attrs: {}, kids: [] }, "w:style")) {
    styleName.set(s.attrs["w:styleId"], (child(s, "w:name")?.attrs["w:val"] ?? s.attrs["w:styleId"]).toLowerCase());
  }
  // Numbering: numId -> ilvl -> ordered?
  const ordered = new Map<string, Map<string, boolean>>();
  const numbering = xml("word/numbering.xml");
  if (numbering) {
    const abs = new Map<string, Map<string, boolean>>();
    for (const a of descendants(numbering, "w:abstractNum")) {
      const lv = new Map<string, boolean>();
      for (const l of els(a).filter((x) => x.tag === "w:lvl")) lv.set(l.attrs["w:ilvl"], (child(l, "w:numFmt")?.attrs["w:val"] ?? "bullet") !== "bullet");
      abs.set(a.attrs["w:abstractNumId"], lv);
    }
    for (const n of descendants(numbering, "w:num")) {
      const a = child(n, "w:abstractNumId")?.attrs["w:val"];
      if (a && abs.has(a)) ordered.set(n.attrs["w:numId"], abs.get(a)!);
    }
  }
  // External hyperlinks
  const links = new Map<string, string>();
  for (const r of descendants(xml("word/_rels/document.xml.rels") ?? { tag: "", attrs: {}, kids: [] }, "Relationship")) {
    if (r.attrs.TargetMode === "External") links.set(r.attrs.Id, r.attrs.Target);
  }

  // Comments and their reply structure (commentsExtended: paraIdParent, done)
  type C = { author: string; date?: string; text: string; paraId?: string };
  const comments = new Map<string, C>();
  for (const c of descendants(xml("word/comments.xml") ?? { tag: "", attrs: {}, kids: [] }, "w:comment")) {
    const paras = [...descendants(c, "w:p")];
    comments.set(c.attrs["w:id"], {
      author: c.attrs["w:author"] || "Anonim",
      date: c.attrs["w:date"],
      text: paras.map(textOf).join("\n").trim(),
      paraId: paras.at(-1)?.attrs["w14:paraId"],
    });
  }
  const ext = new Map<string, { parent?: string; done: boolean }>();
  for (const e of descendants(xml("word/commentsExtended.xml") ?? { tag: "", attrs: {}, kids: [] }, "w15:commentEx")) {
    ext.set(e.attrs["w15:paraId"], { parent: e.attrs["w15:paraIdParent"], done: e.attrs["w15:done"] === "1" });
  }
  const byPara = new Map([...comments].filter(([, c]) => c.paraId).map(([id, c]) => [c.paraId!, id]));
  const rootOf = (cid: string) => {
    const seen = new Set<string>();
    while (!seen.has(cid)) {
      seen.add(cid);
      const parent = ext.get(comments.get(cid)!.paraId ?? "")?.parent;
      if (!parent || !byPara.has(parent)) return cid;
      cid = byPara.get(parent)!;
    }
    return cid;
  };
  const threadOf = new Map([...comments.keys()].map((id) => [id, rootOf(id)]));
  const mdcId = new Map([...comments.keys()].filter((id) => threadOf.get(id) === id).map((id) => [id, newId()]));

  // Document
  const active = new Set<string>();
  const quotes = new Map<string, string[]>();
  let images = 0;
  let skippedToc = false;

  function inlineItems(p: XEl, out: Item[]) {
    for (const ch of els(p)) {
      switch (ch.tag) {
        case "w:r": {
          const rPr = child(ch, "w:rPr");
          const b = flag(rPr, "w:b"), i = flag(rPr, "w:i");
          for (const x of els(ch)) {
            if (x.tag === "w:t") out.push({ k: "t", text: textOf(x), b, i });
            else if (x.tag === "w:tab") out.push({ k: "t", text: " ", b, i });
            else if (x.tag === "w:noBreakHyphen") out.push({ k: "t", text: "-", b, i });
            else if (x.tag === "w:sym") {
              // Symbol fonts store their glyphs at F0xx (private use area).
              let code = parseInt(x.attrs["w:char"] ?? "", 16);
              if (code >= 0xf000 && code <= 0xf0ff) code -= 0xf000;
              if (code > 0x1f) out.push({ k: "t", text: String.fromCodePoint(code), b, i });
            }
            // w:softHyphen is only a hint where the word may be split: nothing to show.
            else if (x.tag === "w:br" || x.tag === "w:cr") out.push({ k: "m", md: "<br>" });
            else if (x.tag === "w:drawing" || x.tag === "w:pict") { images++; out.push({ k: "m", md: "*(imagine neimportată)*" }); }
          }
          break;
        }
        case "w:hyperlink": {
          const url = links.get(ch.attrs["r:id"]);
          if (url) out.push({ k: "m", md: "[" });
          inlineItems(ch, out);
          if (url) out.push({ k: "m", md: `](${encodeUrl(url)})` });
          break;
        }
        case "w:ins": case "w:smartTag": case "w:fldSimple": case "w:sdt": case "w:sdtContent":
          inlineItems(ch, out);
          break;
        case "w:commentRangeStart": case "w:commentRangeEnd": {
          const cid = ch.attrs["w:id"];
          // Replies carry the same range as their parent: only the thread root gets anchors.
          if (mdcId.has(cid)) out.push({ k: ch.tag.endsWith("Start") ? "s" : "e", cid });
          break;
        }
      }
    }
  }

  function inline(p: XEl): string {
    const items: Item[] = [];
    inlineItems(p, items);
    // Emphasis is a stack of open delimiters ("b" = **, "i" = *): between runs only
    // what changes is closed or opened, so bold "foo" + bold-italic "bar" gives
    // "**foo*bar***". Closing delimiters go before whitespace and comment markers,
    // opening ones after them (CommonMark needs delimiters next to the text).
    let out = "";
    let pending = ""; // whitespace and markers not yet written
    const open: ("b" | "i")[] = [];
    const DELIM = { b: "**", i: "*" };
    const wordy = (c: string | undefined) => c !== undefined && !/\s/.test(c) && !PUNCT.test(c);
    /** Delimiters that move the stack to { b, i }: [closing, opening]. */
    const moveTo = (b: boolean, i: boolean): [string, string] => {
      const want = { b, i };
      let close = "";
      while (open.some((x) => !want[x])) close += DELIM[open.pop()!];
      let opening = "";
      for (const x of ["b", "i"] as const) if (want[x] && !open.includes(x)) { open.push(x); opening += DELIM[x]; }
      return [close, opening];
    };
    /** Writes closing delimiters, pending, opening delimiters, then `next`. */
    const write = ([close, opening]: [string, string], next: string) => {
      if (close && !pending) {
        // A closing run right before an opening run, before "*", or after punctuation
        // and before a letter would not parse: separate them.
        if (opening || next[0] === "*" || (PUNCT.test(out.at(-1) ?? "") && wordy(opening ? opening[0] : next[0]))) close += SEP;
      }
      let before = out + close + pending;
      if (opening && wordy(before.at(-1)) && PUNCT.test(next[0] ?? "")) before += SEP;
      out = before + opening + next;
      pending = "";
    };
    for (const it of items) {
      if (it.k === "m") {
        // Links, line breaks, images: emphasis must not cross them.
        write(moveTo(false, false), it.md);
      } else if (it.k !== "t") {
        const id = mdcId.get(it.cid)!;
        pending += it.k === "s" ? startMarker(id) : endMarker(id);
        if (it.k === "s") active.add(it.cid);
        else active.delete(it.cid);
      } else {
        for (const a of active) quotes.set(a, [...(quotes.get(a) ?? []), it.text]);
        const lead = it.text.match(/^\s*/)![0];
        const trail = it.text.slice(lead.length).match(/\s*$/)![0];
        const core = esc(it.text.trim());
        if (!core) { pending += it.text; continue; }
        pending += lead;
        write(moveTo(it.b, it.i), core);
        pending = trail;
      }
    }
    write(moveTo(false, false), "");
    for (const a of active) quotes.set(a, [...(quotes.get(a) ?? []), " "]); // range continues in the next block
    return out.replace(/^(\s|<br>)+|(\s|<br>)+$/g, "");
  }

  const blocks: { md: string; list: boolean }[] = [];
  const MARKERS = /<span data-mdc(?:-end)?="[^"]+"><\/span>/g;
  let carry = "";
  let title = "";
  const hasTitle = [...descendants(body, "w:pStyle")].some((s) => styleName.get(s.attrs["w:val"]) === "title");

  function paragraph(p: XEl) {
    const pPr = child(p, "w:pPr");
    const style = styleName.get(child(pPr, "w:pStyle")?.attrs["w:val"] ?? "") ?? "normal";
    const numPr = child(pPr, "w:numPr");
    const numId = child(numPr, "w:numId")?.attrs["w:val"];
    // numId 0 is how Word turns numbering off for a paragraph whose style has it.
    const num = numPr && numId && numId !== "0" ? numPr : undefined;
    let text = inline(p);
    if (!text.replace(MARKERS, "").trim()) {
      // Empty paragraph: keep any anchors it holds for the next block.
      carry += (text.match(MARKERS) ?? []).join("");
      return;
    }
    text = carry + text;
    carry = "";
    // A heading is bold already: drop emphasis only when it covers the whole heading.
    const plain = text.match(/^(\*{1,3})((?:[^*\\]|\\.)+)\1$/)?.[2] ?? text;
    const h = style.match(/^heading (\d)$/);
    if (style === "title") {
      blocks.push({ md: `# ${plain}`, list: false });
      title ||= plain;
    } else if (h) {
      const level = Math.min(6, Number(h[1]) + (hasTitle ? 1 : 0));
      blocks.push({ md: `${"#".repeat(level)} ${plain}`, list: false });
      title ||= plain;
    } else if (style === "subtitle") {
      blocks.push({ md: `*${text}*`, list: false });
    } else if (num) {
      const lvl = child(num, "w:ilvl")?.attrs["w:val"] ?? "0";
      const isOrdered = ordered.get(numId!)?.get(lvl) ?? false;
      blocks.push({ md: `${"    ".repeat(Number(lvl))}${isOrdered ? "1." : "-"} ${text}`, list: true });
    } else {
      // Text that would read as a heading, list item or quote. For "1. " the
      // punctuation is escaped ("1\. "): a backslash before a digit shows literally.
      blocks.push({ md: text.replace(/^(?:(#{1,6}\s|[-+]\s|>)|(\d+)([.)]\s))/, (_, a, d, rest) => (a ? `\\${a}` : `${d}\\${rest}`)), list: false });
    }
  }

  /**
   * Word may put a comment range between paragraphs, rows or cells (a range over
   * several paragraphs or a table). Returns the marker, or "" for replies and
   * other elements.
   */
  function rangeMarker(el: XEl): { start: boolean; md: string } | undefined {
    if (el.tag !== "w:commentRangeStart" && el.tag !== "w:commentRangeEnd") return undefined;
    const cid = el.attrs["w:id"];
    const id = mdcId.get(cid);
    const start = el.tag === "w:commentRangeStart";
    if (!id) return { start, md: "" };
    if (start) active.add(cid);
    else active.delete(cid);
    return { start, md: start ? startMarker(id) : endMarker(id) };
  }

  function table(t: XEl) {
    // Markers waiting for the next cell's text (start markers, and anchors held
    // by an empty paragraph just before the table); end markers go after the last text.
    let pre = carry;
    carry = "";
    let last: { cells: string[]; at: number } | undefined;
    const append = (md: string) => {
      if (last) last.cells[last.at] += md;
      else pre += md;
    };
    const marker = (el: XEl) => {
      const m = rangeMarker(el);
      if (m?.start) pre += m.md;
      else if (m) append(m.md);
      return Boolean(m);
    };
    const rows: string[][] = [];
    for (const r of els(t)) {
      if (marker(r) || r.tag !== "w:tr") continue;
      const cells: string[] = [];
      rows.push(cells);
      for (const c of els(r)) {
        if (marker(c) || c.tag !== "w:tc") continue;
        const parts: string[] = [];
        cells.push("");
        for (const x of els(c)) {
          const m = rangeMarker(x);
          if (m) {
            if (m.start) pre += m.md;
            else if (parts.length) parts[parts.length - 1] += m.md;
            else append(m.md);
          } else if (x.tag === "w:p") {
            const s = inline(x);
            if (!s.replace(MARKERS, "").trim()) pre += s; // empty paragraph: keep its anchors
            else { parts.push(pre + s); pre = ""; }
          }
        }
        cells[cells.length - 1] = parts.join("<br>").replace(/\n/g, " ");
        if (parts.length) last = { cells, at: cells.length - 1 };
      }
    }
    if (!rows.length) { carry = pre; return; }
    if (pre) {
      // Markers after the last text: end markers close on it, the rest go on.
      const ends = pre.match(/<span data-mdc-end="[^"]+"><\/span>/g) ?? [];
      append(ends.join(""));
      carry = pre.replace(/<span data-mdc-end="[^"]+"><\/span>/g, "");
    }
    const cols = Math.max(...rows.map((r) => r.length));
    const line = (r: string[]) => `| ${[...r, ...Array(cols - r.length).fill("")].map((c) => c || " ").join(" | ")} |`;
    blocks.push({ md: [line(rows[0]), `|${" --- |".repeat(cols)}`, ...rows.slice(1).map(line)].join("\n"), list: false });
  }

  function walk(container: XEl) {
    for (const el of els(container)) {
      const m = rangeMarker(el);
      if (m) {
        // End of a range before any text: close it on the previous block.
        if (!m.start && !carry && blocks.length) blocks[blocks.length - 1].md += m.md;
        else carry += m.md;
      } else if (el.tag === "w:p") paragraph(el);
      else if (el.tag === "w:tbl") table(el);
      else if (el.tag === "w:sdt") {
        const gallery = [...descendants(el, "w:docPartGallery")][0]?.attrs["w:val"] ?? "";
        if (/contents/i.test(gallery)) { skippedToc = true; continue; }
        const content = child(el, "w:sdtContent");
        if (content) walk(content);
      }
    }
  }
  walk(body);
  if (carry && blocks.length) blocks[blocks.length - 1].md += carry;

  let md = "";
  blocks.forEach((b, i) => {
    md += i === 0 ? b.md : (b.list && blocks[i - 1].list ? "\n" : "\n\n") + b.md;
  });
  md += "\n";

  // Google lets a range start/end in the middle of a word ("tool-u|ri"): snap to word boundaries.
  for (const [cid, id] of mdcId) {
    const s = startMarker(id), e = endMarker(id);
    let i = md.indexOf(s);
    // An escaped character ("\_") is moved over whole, never split from its backslash.
    const unesc = (x: string) => x.replace(/\\(.)/g, "$1");
    if (i > 0 && WORD.test(md[i - 1]) && WORD.test(md[i + s.length] ?? "")) {
      let j = i;
      while (j > 0 && (WORD.test(md[j - 1]) || md[j - 1] === "-")) j -= md[j - 2] === "\\" ? 2 : 1;
      quotes.set(cid, [unesc(md.slice(j, i)), ...(quotes.get(cid) ?? [])]);
      md = md.slice(0, j) + s + md.slice(j, i) + md.slice(i + s.length);
    }
    i = md.indexOf(e);
    if (i > 0 && WORD.test(md[i - 1]) && WORD.test(md[i + e.length] ?? "")) {
      let j = i + e.length;
      while (j < md.length && (WORD.test(md[j]) || md[j] === "-" || (md[j] === "\\" && WORD.test(md[j + 1] ?? "")))) j += md[j] === "\\" ? 2 : 1;
      quotes.set(cid, [...(quotes.get(cid) ?? []), unesc(md.slice(i + e.length, j))]);
      md = md.slice(0, i) + md.slice(i + e.length, j) + e + md.slice(j);
    }
  }

  // A range missing its start or end (e.g. inside the skipped table of contents) -> general comment.
  const ok = anchoredIds(md);
  for (const id of mdcId.values()) if (!ok.has(id)) md = removeAnchors(md, id);

  const threads: Thread[] = [...mdcId]
    .map(([cid, id]): Thread => {
      const root = comments.get(cid)!;
      const msgs: Comment[] = [...comments]
        .filter(([x]) => threadOf.get(x) === cid)
        .sort(([, a], [, b]) => (a.date ?? "").localeCompare(b.date ?? ""))
        .map(([, c]) => ({ id: newId(6), author: `import:${slug(c.author)}`, authorName: c.author, at: isoTz(c.date), body: c.text }));
      const done = ext.get(root.paraId ?? "")?.done ?? false;
      const t: Thread = { id, quote: (quotes.get(cid) ?? []).join("").replace(/\s+/g, " ").trim(), resolved: done, comments: msgs };
      if (done) t.resolvedAt = msgs.at(-1)?.at;
      return t;
    })
    .sort((a, b) => (a.comments[0]?.at ?? "").localeCompare(b.comments[0]?.at ?? ""));

  return {
    doc: { body: md, threads },
    title,
    stats: {
      threads: threads.length,
      comments: threads.reduce((n, t) => n + t.comments.length, 0),
      unanchored: threads.filter((t) => !ok.has(t.id)).length,
      images,
      skippedToc,
    },
  };
}
