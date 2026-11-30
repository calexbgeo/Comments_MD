"use client";
import { useState } from "react";
import type { Thread } from "@/lib/mdc";
import { fmtDate } from "@/lib/client";

type Props = {
  thread: Thread;
  anchored: boolean;
  active: boolean;
  canWrite: boolean;
  busy: boolean;
  onActivate: () => void;
  onReply: (text: string) => Promise<boolean>;
  onResolve: (resolved: boolean) => void;
};

export function ThreadCard({ thread, anchored, active, canWrite, busy, onActivate, onReply, onResolve }: Props) {
  const [text, setText] = useState("");

  async function send() {
    if (await onReply(text.trim())) setText("");
  }

  return (
    <div
      className={`thread${active ? " active" : ""}${thread.resolved ? " resolved" : ""}`}
      data-tid={thread.id}
      onClick={onActivate}
    >
      {canWrite && (
        <div className="head">
          {thread.resolved ? (
            <button className="btn ghost small" disabled={busy} onClick={(e) => { e.stopPropagation(); onResolve(false); }}>
              ↺ Redeschide
            </button>
          ) : (
            <button className="btn ghost small" title="Marchează ca rezolvat" disabled={busy} onClick={(e) => { e.stopPropagation(); onResolve(true); }}>
              ✓ Resolve
            </button>
          )}
        </div>
      )}
      {thread.quote && (
        <div className={`quote${anchored ? "" : " orphan"}`} title={anchored ? "" : "Textul comentat a fost șters"}>
          {thread.quote}
        </div>
      )}
      {thread.comments.map((c) => (
        <div className="comment" key={c.id}>
          <div className="who">
            <b>{c.authorName || c.author}</b>
            {c.author.startsWith("agent:") && <span className="agent">AI</span>}
          </div>
          <div className="when">{fmtDate(c.at)}</div>
          <div className="body">{c.body}</div>
        </div>
      ))}
      {thread.resolved && (
        <div className="when" style={{ marginTop: 8, color: "var(--ok)" }}>
          ✓ Rezolvat{thread.resolvedBy ? ` de ${thread.resolvedBy.replace(/^agent:/, "")}` : ""}
          {thread.resolvedBy?.startsWith("agent:") && <span className="agent">AI</span>}
          {thread.resolvedAt ? ` · ${fmtDate(thread.resolvedAt)}` : ""}
        </div>
      )}
      {canWrite && !thread.resolved && (
        <div className="reply" onClick={(e) => e.stopPropagation()}>
          <textarea
            className={`text${text || active ? "" : " collapsed"}`}
            rows={text || active ? 3 : 1}
            placeholder="Răspunde…"
            value={text}
            onFocus={onActivate}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim()) send(); }}
          />
          {text.trim() && (
            <div className="actions">
              <button className="btn small" onClick={() => setText("")}>Anulează</button>
              <button className="btn primary small" disabled={busy} onClick={send}>Save</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
