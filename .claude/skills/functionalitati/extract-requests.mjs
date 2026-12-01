#!/usr/bin/env node
// Prints the user's own messages from Claude Code transcripts (.jsonl), oldest first,
// so the feature list can be rebuilt even after the conversation was compacted.
// Usage:
//   node extract-requests.mjs                 -> newest transcript of every project dir that mentions this repo
//   node extract-requests.mjs <file.jsonl>... -> the given transcripts
//   --since 2026-11-30                        -> only messages on/after this date
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
let since = "";
const files = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--since") since = args[++i] ?? "";
  else files.push(args[i]);
}

if (files.length === 0) {
  // Default: every transcript that mentions the RemarkMD / Comments_MD repo.
  const root = path.join(os.homedir(), ".claude", "projects");
  for (const dir of fs.existsSync(root) ? fs.readdirSync(root) : []) {
    const d = path.join(root, dir);
    if (!fs.statSync(d).isDirectory()) continue;
    for (const f of fs.readdirSync(d)) {
      if (!f.endsWith(".jsonl")) continue;
      const p = path.join(d, f);
      const text = fs.readFileSync(p, "utf8");
      if (/Comments_MD|RemarkMD|remarkmd/i.test(text)) files.push(p);
    }
  }
}

const NOISE = /^<(command-|local-command|system-reminder|task-notification|bash-|user-prompt-submit-hook)/;
const out = [];
for (const file of files) {
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (e.type !== "user" || e.isMeta || e.isCompactSummary || e.message?.role !== "user") continue;
    const c = e.message.content;
    const parts = typeof c === "string" ? [c] : Array.isArray(c) ? c.filter((b) => b.type === "text").map((b) => b.text) : [];
    for (let text of parts) {
      text = text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "").trim();
      if (!text || NOISE.test(text) || text.startsWith("This session is being continued")) continue;
      const at = e.timestamp ?? "";
      if (since && at && at.slice(0, 10) < since) continue;
      out.push({ at, session: path.basename(file, ".jsonl").slice(0, 8), text });
    }
  }
}

out.sort((a, b) => a.at.localeCompare(b.at));
const seen = new Set();
for (const m of out) {
  const key = m.text;
  if (seen.has(key)) continue;
  seen.add(key);
  // Mask anything that looks like a GitHub token before printing.
  const text = m.text.replace(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g, "[TOKEN ASCUNS]");
  console.log(`### ${m.at.slice(0, 16).replace("T", " ")} (${m.session})\n${text}\n`);
}
console.error(`${seen.size} mesaje din ${files.length} transcript(e).`);
