"use client";
import { useState } from "react";
import { displayName, isAiComment, isAiResolved, type Thread } from "@/lib/mdc";
import { fmtDate } from "@/lib/client";
import { Icon } from "./Icon";

type Props = {
  thread: Thread;
  anchored: boolean;
  active: boolean;
  canWrite: boolean;
  busy: boolean;
  login: string;
  onActivate: () => void;
  onReply: (text: string) => Promise<boolean>;
  onResolve: (resolved: boolean) => void;
  onEdit: (commentId: string, text: string) => Promise<boolean>;
  onDeleteComment: (commentId: string) => void;
  onDeleteThread: () => void;
};

export function ThreadCard({
  thread, anchored, active, canWrite, busy, login,
  onActivate, onReply, onResolve, onEdit, onDeleteComment, onDeleteThread,
}: Props) {
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);

  async function send() {
    if (await onReply(text.trim())) setText("");
  }

  async function saveEdit() {
    if (!editing?.text.trim()) return;
    if (await onEdit(editing.id, editing.text.trim())) setEditing(null);
  }

  const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };

  return (
    <div
      className={`thread${active ? " active" : ""}${thread.resolved ? " resolved" : ""}${anchored ? "" : " general"}`}
      data-tid={thread.id}
      onClick={onActivate}
    >
      {(canWrite || !anchored) && (
        <div className="head">
          {!anchored && <span className="generaltag" title="Textul comentat a fost șters, așa că acesta e acum un comentariu general">Comentariu general</span>}
          <div style={{ flex: 1 }} />
          {canWrite && (thread.resolved ? (
            <button className="btn ghost small" disabled={busy} onClick={stop(() => onResolve(false))}>
              <Icon name="reopen" /> Redeschide
            </button>
          ) : (
            <button className="btn ghost small" title="Marchează ca rezolvat" disabled={busy} onClick={stop(() => onResolve(true))}>
              <Icon name="check" /> Resolve
            </button>
          ))}
          {canWrite && (
            <button className="btn ghost small" title="Șterge tot thread-ul" disabled={busy} onClick={stop(onDeleteThread)}>
              <Icon name="trash" />
            </button>
          )}
        </div>
      )}
      {thread.quote && (
        <div className={`quote${anchored ? "" : " orphan"}`} title={anchored ? "" : "Textul comentat a fost șters"}>
          {thread.quote}
        </div>
      )}
      {thread.comments.map((c, i) => {
        const ai = isAiComment(c);
        const own = canWrite && !ai && c.author === login;
        return (
          <div className="comment" key={c.id}>
            <div className="who">
              <b>{displayName(c)}</b>
              {ai && <span className="agent">AI</span>}
              {canWrite && editing?.id !== c.id && (
                <span className="cacts">
                  {own && (
                    <button className="btn ghost tiny" title="Editează comentariul" disabled={busy} onClick={stop(() => setEditing({ id: c.id, text: c.body }))}><Icon name="edit" size={14} /></button>
                  )}
                  <button
                    className="btn ghost tiny"
                    title={i === 0 ? "Șterge comentariul (și tot thread-ul)" : "Șterge comentariul"}
                    disabled={busy}
                    onClick={stop(() => (i === 0 ? onDeleteThread() : onDeleteComment(c.id)))}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </span>
              )}
            </div>
            <div className="when">{fmtDate(c.at)}{c.editedAt ? " · editat" : ""}</div>
            {editing?.id === c.id ? (
              <div onClick={(e) => e.stopPropagation()}>
                <textarea
                  className="text"
                  autoFocus
                  value={editing.text}
                  onChange={(e) => setEditing({ id: c.id, text: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveEdit();
                    if (e.key === "Escape") { e.stopPropagation(); setEditing(null); }
                  }}
                />
                <div className="actions">
                  <button className="btn small" onClick={() => setEditing(null)}>Anulează</button>
                  <button className="btn primary small" disabled={busy || !editing.text.trim() || editing.text.trim() === c.body} onClick={saveEdit}>Save</button>
                </div>
              </div>
            ) : (
              <div className="body">{c.body}</div>
            )}
          </div>
        );
      })}
      {thread.resolved && (
        <div className="when" style={{ marginTop: 8, color: "var(--ok)" }}>
          <Icon name="check" size={13} style={{ verticalAlign: "-2px" }} /> Rezolvat{thread.resolvedBy ? ` de ${thread.resolvedBy.replace(/^agent:/, "")}` : ""}
          {isAiResolved(thread) && <span className="agent">AI</span>}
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
