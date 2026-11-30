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
