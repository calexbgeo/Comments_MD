// Quick checks of the MDC format: node scripts/selftest.ts
import assert from "node:assert/strict";
import { parseMdc, serializeMdc, insertAnchor, anchoredIds, mergeDocs, cleanDoc, startMarker, endMarker, type MdcDoc } from "../src/lib/mdc.ts";

const body = "# Titlu\n\nPrimul paragraf aici.\n\n- element listă\n\nAl doilea paragraf.\n";
const start = body.indexOf("Primul");
const withAnchor = insertAnchor(body, start, start + "Primul paragraf".length, "t1");
const doc: MdcDoc = {
  body: withAnchor,
  threads: [{ id: "t1", quote: "Primul paragraf", resolved: false, comments: [{ id: "c1", author: "ana", at: "2026-11-30T10:00:00+02:00", body: "Ce înseamnă <asta> --> aici?" }] }],
};
const raw = serializeMdc(doc);
assert.ok(raw.includes("<!-- mdc:comments v1"));
assert.equal((raw.match(/-->/g) ?? []).length, 1, "only the block terminator may contain -->");
const back = parseMdc(raw);
assert.deepEqual(back.threads, doc.threads);
assert.equal(back.body, doc.body);
assert.ok(anchoredIds(back.body).has("t1"));
assert.equal(serializeMdc(back), raw, "round trip is stable");

// merge: A adds a reply, B adds a new thread on another paragraph
const A: MdcDoc = { ...back, threads: [{ ...back.threads[0], comments: [...back.threads[0].comments, { id: "c2", author: "ion", at: "2026-11-30T11:00:00+02:00", body: "reply" }] }] };
const s2 = back.body.indexOf("Al doilea");
const B: MdcDoc = { body: insertAnchor(back.body, s2, s2 + 9, "t2"), threads: [...back.threads, { id: "t2", quote: "Al doilea", resolved: true, resolvedBy: "x", comments: [] }] };
const m = mergeDocs(back, A, B);
assert.ok(!m.conflict);
if (!m.conflict) {
  assert.equal(m.doc.threads.length, 2);
  assert.equal(m.doc.threads.find((t) => t.id === "t1")!.comments.length, 2);
  assert.ok(anchoredIds(m.doc.body).has("t2") && anchoredIds(m.doc.body).has("t1"));
}
// conflicting edits on the same line
const c = mergeDocs(back, { ...back, body: back.body.replace("Al doilea", "X") }, { ...back, body: back.body.replace("Al doilea", "Y") });
assert.ok(c.conflict);
// clean
const clean = serializeMdc(cleanDoc(back));
assert.equal(clean, body);
// garbage JSON is kept as body, not lost
const broken = raw.replace('"threads"', '"threads" oops');
assert.ok(parseMdc(broken).parseError && parseMdc(broken).body.includes("oops"));
console.log("mdc selftest OK");

// comment merge: A edits c1, B deletes nothing but adds c3; then A deletes c3 later etc.
{
  const { mergeComments, removeAnchors } = await import("../src/lib/mdc.ts");
  const c1 = { id: "c1", author: "ana", at: "1", body: "x" };
  const c2 = { id: "c2", author: "ion", at: "2", body: "y" };
  const c3 = { id: "c3", author: "ion", at: "3", body: "z" };
  // mine edits c1, theirs adds c3
  let r = mergeComments([c1, c2], [{ ...c1, body: "x2", editedAt: "4" }, c2], [c1, c2, c3]);
  assert.deepEqual(r.map((c) => c.body), ["x2", "y", "z"]);
  // mine deletes c2, theirs untouched -> deleted
  r = mergeComments([c1, c2], [c1], [c1, c2]);
  assert.deepEqual(r.map((c) => c.id), ["c1"]);
  // theirs edits c2 that mine deleted -> kept
  r = mergeComments([c1, c2], [c1], [c1, { ...c2, body: "y2" }]);
  assert.deepEqual(r.map((c) => c.body), ["x", "y2"]);
  // theirs edits, mine untouched -> theirs
  r = mergeComments([c1], [c1], [{ ...c1, body: "t" }]);
  assert.equal(r[0].body, "t");
  // removing one thread's anchors keeps the text and other anchors
  const two = insertAnchor(withAnchor, withAnchor.indexOf("Al doilea"), withAnchor.indexOf("Al doilea") + 9, "t2");
  const without = removeAnchors(two, "t1");
  assert.ok(!anchoredIds(without).has("t1") && anchoredIds(without).has("t2"));
  assert.equal(removeAnchors(without, "t2"), body);
  // ai / editedAt survive a round trip
  const aiDoc: MdcDoc = { body, threads: [{ id: "t9", quote: "", resolved: true, resolvedBy: "ana", resolvedByAi: true, comments: [{ id: "c", author: "ana", ai: true, at: "1", editedAt: "2", body: "b" }] }] };
  assert.deepEqual(parseMdc(serializeMdc(aiDoc)).threads, aiDoc.threads);
  console.log("comment merge / delete selftest OK");
}

// the public rules copy linked from the comments block is up to date
{
  const { readFileSync } = await import("node:fs");
  const { RULES_MD } = await import("../src/lib/rules.ts");
  assert.equal(readFileSync(new URL("../REMARKMD_RULES.md", import.meta.url), "utf8"), RULES_MD, "run node scripts/write-rules.ts");
  assert.ok(raw.includes("REMARKMD_RULES.md"), "comments block links to the rules");
  console.log("rules copy OK");
}

// sidebar layout scenarios (src/lib/layout.ts)
{
  const { layoutCards, rankAnchored, rankDraft, rankGeneral } = await import("../src/lib/layout.ts");
  const L = (items: { id: string; rank: number[]; want: number; h: number }[]) => Object.fromEntries(layoutCards(items).tops);
  const LINE1 = 100, LINE2 = 124; // two consecutive lines of text
  const A = { id: "A", rank: rankAnchored(10, 0), want: LINE1, h: 80 };
  const B = { id: "B", rank: rankAnchored(30, 1), want: LINE1, h: 80 };
  // 1. two comments on the same line: in the order of their text, B right below A
  assert.deepEqual(L([B, A]), { A: 100, B: 190 });
  // 2. a comment on the next line goes below both (pushed down, never up)
  const D = { id: "D", rank: rankAnchored(50, 2), want: LINE2, h: 80 };
  assert.deepEqual(L([A, B, D]), { A: 100, B: 190, D: 280 });
  // new comment box on the same line, between A and B: A stays, box after A, B and D move down
  const draft = { id: "__draft", rank: rankDraft(20), want: LINE1, h: 120 };
  assert.deepEqual(L([A, B, D, draft]), { A: 100, __draft: 190, B: 320, D: 410 });
  // ...after saving, the new thread (offset 20) sits exactly where the box was: no jump
  const C = { id: "C", rank: rankAnchored(20, 3), want: LINE1, h: 120 };
  assert.deepEqual(L([A, B, D, C]), { A: 100, C: 190, B: 320, D: 410 });
  // new comment box before everything on the line: it goes first, the rest only move down
  assert.deepEqual(L([A, B, { ...draft, rank: rankDraft(5) }]), { __draft: 100, A: 230, B: 320 });
  // same start offset as an existing thread: the box goes first (as the saved thread will)
  assert.deepEqual(L([A, { ...draft, rank: rankDraft(10) }]), { __draft: 100, A: 230 });
  // 3. interacting with B (it grows from 80 to 200 while replying/editing): A and B stay put, only D moves
  assert.deepEqual(L([A, { ...B, h: 200 }, D]), { A: 100, B: 190, D: 400 });
  // a card far from the others is not pulled up by the ones above
  const E = { id: "E", rank: rankAnchored(900, 4), want: 2000, h: 80 };
  assert.deepEqual(L([A, B, E]), { A: 100, B: 190, E: 2000 });
  // general comments (text deleted) first, then the anchored ones
  const G = { id: "G", rank: rankGeneral(5), want: Number.NaN, h: 60 };
  assert.deepEqual(L([A, G]), { G: 0, A: 100 });
  assert.deepEqual(L([A, { ...G, h: 150 }]), { G: 0, A: 160 });
  // anchor not rendered (no position): right after the previous card, in text order
  const N = { id: "N", rank: rankAnchored(40, 6), want: Number.NaN, h: 50 };
  assert.deepEqual(L([A, B, N, D]), { A: 100, B: 190, N: 280, D: 340 });
  // never above the top of the sidebar
  assert.deepEqual(L([{ ...A, want: -30 }]), { A: 0 });
  // bottom reported so the page can grow when comments are longer than the document
  assert.equal(layoutCards([A, B, D]).bottom, 360);
  console.log("sidebar layout selftest OK");
}

// ---- .docx import (src/lib/docx.ts) on a small hand-made file ----
{
  const { docxToMdc } = await import("../src/lib/docx.ts");
  const enc = new TextEncoder();
  // Minimal ZIP writer (stored, no compression); the reader ignores CRCs.
  const zip = (entries: Record<string, string>) => {
    const parts: Uint8Array[] = [], central: Uint8Array[] = [];
    let off = 0;
    for (const [name, text] of Object.entries(entries)) {
      const n = enc.encode(name), d = enc.encode(text);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, off, true);
      parts.push(new Uint8Array(h.buffer), n, d);
      central.push(new Uint8Array(c.buffer), n);
      off += 30 + n.length + d.length;
    }
    const size = central.reduce((s, x) => s + x.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, Object.keys(entries).length, true); e.setUint16(10, Object.keys(entries).length, true);
    e.setUint32(12, size, true); e.setUint32(16, off, true);
    const all = [...parts, ...central, new Uint8Array(e.buffer)];
    const out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
    all.reduce((o, x) => (out.set(x, o), o + x.length), 0);
    return out;
  };
  const NS = 'xmlns:w="w" xmlns:w14="w14" xmlns:w15="w15" xmlns:r="r"';
  const r = (t: string, b = false) => `<w:r>${b ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${t}</w:t></w:r>`;
  const p = (inner: string, pPr = "") => `<w:p><w:pPr>${pPr}</w:pPr>${inner}</w:p>`;
  const docx = zip({
    "word/document.xml": `<w:document ${NS}><w:body>
      ${p(r("Plan"), '<w:pStyle w:val="Title"/>')}
      ${p(r("Context"), '<w:pStyle w:val="Heading1"/>')}
      ${p(`${r("Avem 40 de tool-u")}<w:commentRangeStart w:id="1"/>${r("ri scrise ")}${r("manual", true)}<w:commentRangeEnd w:id="1"/>${r(" &amp; testate &lt;azi&gt;.")}`)}
      ${p(r("primul"), '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr>')}
      ${p(r("al doilea"), '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr>')}
      ${p(`<w:hyperlink r:id="rId9">${r("spec")}</w:hyperlink>`)}
      <w:tbl><w:tr><w:tc>${p(r("A"))}</w:tc><w:tc>${p(r("B|C"))}</w:tc></w:tr><w:tr><w:tc>${p(`<w:commentRangeStart w:id="3"/>${r("1")}<w:commentRangeEnd w:id="3"/>`)}</w:tc><w:tc>${p(r("2"))}</w:tc></w:tr></w:tbl>
    </w:body></w:document>`,
    "word/styles.xml": `<w:styles ${NS}><w:style w:styleId="Title"><w:name w:val="Title"/></w:style><w:style w:styleId="Heading1"><w:name w:val="heading 1"/></w:style></w:styles>`,
    "word/numbering.xml": `<w:numbering ${NS}><w:abstractNum w:abstractNumId="7"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:num w:numId="2"><w:abstractNumId w:val="7"/></w:num></w:numbering>`,
    "word/_rels/document.xml.rels": `<Relationships><Relationship Id="rId9" Type="hyperlink" Target="https://example.com/a b" TargetMode="External"/></Relationships>`,
    "word/comments.xml": `<w:comments ${NS}>
      <w:comment w:id="1" w:author="Ana Pop" w:date="2026-11-30T10:00:00Z"><w:p w14:paraId="P1">${r("De ce manual?")}</w:p></w:comment>
      <w:comment w:id="2" w:author="Ion" w:date="2026-11-30T11:00:00Z"><w:p w14:paraId="P2">${r("Așa e mai sigur.")}</w:p></w:comment>
      <w:comment w:id="3" w:author="Ana Pop" w:date="2026-11-30T12:00:00Z"><w:p w14:paraId="P3">${r("OK")}</w:p></w:comment>
    </w:comments>`,
    "word/commentsExtended.xml": `<w15:commentsEx ${NS}><w15:commentEx w15:paraId="P1" w15:done="0"/><w15:commentEx w15:paraId="P2" w15:paraIdParent="P1" w15:done="0"/><w15:commentEx w15:paraId="P3" w15:done="1"/></w15:commentsEx>`,
  });
  const { doc, title, stats } = await docxToMdc(docx);
  assert.equal(title, "Plan");
  assert.deepEqual(stats, { threads: 2, comments: 3, unanchored: 0, images: 0, skippedToc: false });
  const [t1, t3] = doc.threads;
  assert.equal(t1.quote, "tool-uri scrise manual", "anchor snapped to the word start");
  assert.deepEqual(t1.comments.map((c) => [c.author, c.authorName, c.body]), [["import:ana-pop", "Ana Pop", "De ce manual?"], ["import:ion", "Ion", "Așa e mai sigur."]]);
  assert.equal(t1.comments[0].at, "2026-11-30T10:00:00+00:00");
  assert.ok(!t1.resolved && t3.resolved && t3.quote === "1");
  const plain = doc.body.replace(/<span data-mdc(-end)?="[^"]+"><\/span>/g, "");
  assert.equal(
    plain,
    "# Plan\n\n## Context\n\nAvem 40 de tool-uri scrise **manual** & testate \\<azi\\>.\n\n1. primul\n1. al doilea\n\n[spec](https://example.com/a%20b)\n\n| A | B\\|C |\n| --- | --- |\n| 1 | 2 |\n",
  );
  assert.ok(doc.body.includes(`de ${startMarker(t1.id)}tool-uri scrise **manual**${endMarker(t1.id)} &`));
  const round = parseMdc(serializeMdc(doc));
  assert.deepEqual(round.threads, doc.threads);
  assert.equal(anchoredIds(round.body).size, 2);

  // Edge cases: breaks, numbering off, partial-bold headings, emphasis between
  // runs, escaped chars in snapped anchors, block-level comment ranges, URLs, symbols.
  const rf = (t: string, rPr: string) => `<w:r><w:rPr>${rPr}</w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`;
  const docx2 = zip({
    "word/document.xml": `<w:document ${NS}><w:body>
      ${p(`${r("Line one")}<w:r><w:br/></w:r>${r("Line two")}`)}
      ${p(r("1. Scope of work"))}
      ${p(r("not a list"), '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="0"/></w:numPr>')}
      ${p(`${r("Step 1:", true)}${r(" Install")}`, '<w:pStyle w:val="Heading1"/>')}
      ${p(r("Note*"), '<w:pStyle w:val="Heading1"/>')}
      ${p(r("All bold", true), '<w:pStyle w:val="Heading1"/>')}
      ${p(`${rf("foo", "<w:b/>")}${rf("bar", "<w:b/><w:i/>")}${r(" ")}${r("(x)", true)}${r("y a")}${r("(z)", true)}`)}
      ${p(`${r("snake_ca")}<w:commentRangeStart w:id="1"/>${r("se is")}<w:commentRangeEnd w:id="1"/>${r(" fine")}`)}
      ${p("")}
      <w:commentRangeStart w:id="2"/>
      ${p(r("First para"))}
      ${p(r("Second para"))}
      <w:commentRangeEnd w:id="2"/>
      ${p('<w:commentRangeStart w:id="3"/>')}
      <w:tbl><w:tr><w:tc>${p(r("A1"))}${p(r("more"))}</w:tc><w:tc>${p(`${r("B1")}<w:commentRangeEnd w:id="3"/>`)}</w:tc></w:tr></w:tbl>
      ${p(`<w:hyperlink r:id="rId9">${r("spec")}</w:hyperlink>`)}
      ${p(`<w:r><w:t>e</w:t><w:noBreakHyphen/><w:t>mail</w:t><w:softHyphen/><w:sym w:font="Arial" w:char="2192"/></w:r>`)}
    </w:body></w:document>`,
    "word/styles.xml": `<w:styles ${NS}><w:style w:styleId="Heading1"><w:name w:val="heading 1"/></w:style></w:styles>`,
    "word/_rels/document.xml.rels": `<Relationships><Relationship Id="rId9" Type="hyperlink" Target="https://example.com/a)b|c" TargetMode="External"/></Relationships>`,
    "word/comments.xml": `<w:comments ${NS}>
      <w:comment w:id="1" w:author="A" w:date="2026-11-30T10:00:00Z"><w:p>${r("c1")}</w:p></w:comment>
      <w:comment w:id="2" w:author="A" w:date="2026-11-30T11:00:00Z"><w:p>${r("c2")}</w:p></w:comment>
      <w:comment w:id="3" w:author="A" w:date="2026-11-30T12:00:00Z"><w:p>${r("c3")}</w:p></w:comment>
    </w:comments>`,
  });
  const d2 = await docxToMdc(docx2);
  assert.equal(d2.stats.unanchored, 0, "all three ranges stay anchored");
  const [c1, c2, c3] = d2.doc.threads;
  assert.equal(c1.quote, "snake_case is");
  assert.equal(c2.quote, "First para Second para");
  assert.equal(c3.quote, "A1 more B1");
  assert.ok(d2.doc.body.includes(`${startMarker(c1.id)}snake\\_case is${endMarker(c1.id)}`));
  assert.ok(d2.doc.body.includes(`${startMarker(c2.id)}First para\n\nSecond para${endMarker(c2.id)}`));
  assert.ok(d2.doc.body.includes(`| ${startMarker(c3.id)}A1<br>more | B1${endMarker(c3.id)} |`));
  assert.equal(
    d2.doc.body.replace(/<span data-mdc(-end)?="[^"]+"><\/span>/g, ""),
    [
      "Line one<br>Line two",
      "1\\. Scope of work",
      "not a list",
      "# **Step 1:** Install",
      "# Note\\*",
      "# All bold",
      "**foo*bar* (x)**<span></span>y a<span></span>**(z)**",
      "snake\\_case is fine",
      "First para",
      "Second para",
      "| A1<br>more | B1 |\n| --- | --- |",
      "[spec](https://example.com/a%29b%7Cc)",
      "e-mail→",
    ].join("\n\n") + "\n",
  );
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { renderMarkdown } = await import("../src/lib/render.ts");
  const html = renderToStaticMarkup(renderMarkdown(d2.doc.body));
  assert.ok(/Line one<\/span><br\/><span[^>]*>Line two/.test(html), "<br> renders as a line break");
  assert.ok(html.includes("<strong><span") && !/\*\*|\\1/.test(html.replace(/<[^>]+>/g, "")), "no stray * or \\ on the page");
  console.log("docx import selftest OK");
}
