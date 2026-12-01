// Quick checks of the MDC format: node scripts/selftest.ts
import assert from "node:assert/strict";
import { parseMdc, serializeMdc, insertAnchor, anchoredIds, mergeDocs, cleanDoc, type MdcDoc } from "../src/lib/mdc.ts";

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
