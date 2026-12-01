"use client";
import { useEffect, useRef, useState } from "react";
import { Compartment, EditorSelection, EditorState, type Range } from "@codemirror/state";
import {
  Decoration, EditorView, MatchDecorator, ViewPlugin, WidgetType, drawSelection, keymap, lineNumbers,
  highlightActiveLine, placeholder, type DecorationSet, type ViewUpdate,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { MARKER_RE } from "@/lib/mdc";
import { docTheme, livePreview } from "@/lib/livePreview";
import { Icon } from "./Icon";

/* ---------- comment anchors: atomic, nearly invisible; commented text highlighted ---------- */

class AnchorWidget extends WidgetType {
  constructor(readonly end: boolean, readonly id: string) { super(); }
  eq(o: AnchorWidget) { return o.end === this.end && o.id === this.id; }
  toDOM() {
    const el = document.createElement("span");
    el.className = `cm-mdc-anchor${this.end ? " end" : ""}`;
    el.title = `${this.end ? "Sfârșit" : "Început"} text comentat`;
    return el;
  }
}

const matcher = new MatchDecorator({
  regexp: /<span data-mdc(-end)?="([A-Za-z0-9_-]+)"><\/span>/g,
  decoration: (m) => Decoration.replace({ widget: new AnchorWidget(Boolean(m[1]), m[2]) }),
});

const anchors = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) { this.decorations = matcher.createDeco(view); }
    update(u: ViewUpdate) { this.decorations = matcher.updateDeco(u, this.decorations); }
  },
  {
    decorations: (v) => v.decorations,
    provide: (p) => EditorView.atomicRanges.of((view) => view.plugin(p)?.decorations ?? Decoration.none),
  },
);

function commentedRanges(state: EditorState): DecorationSet {
  const text = state.doc.toString();
  const starts = new Map<string, number>();
  const out: Range<Decoration>[] = [];
  const deco = Decoration.mark({ class: "cm-lp-commented" });
  for (const m of text.matchAll(new RegExp(MARKER_RE.source, "g"))) {
    if (!m[1]) starts.set(m[2], m.index! + m[0].length);
    else {
      const s = starts.get(m[2]);
      if (s !== undefined && s < m.index!) out.push(deco.range(s, m.index!));
    }
  }
  return Decoration.set(out, true);
}

const commented = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) { this.decorations = commentedRanges(view.state); }
    update(u: ViewUpdate) { if (u.docChanged) this.decorations = commentedRanges(u.state); }
  },
  { decorations: (v) => v.decorations },
);

/* ---------- formatting commands ---------- */

function toggleWrap(view: EditorView, mark: string) {
  const { state } = view;
  view.dispatch(
    state.changeByRange((r) => {
      const before = state.sliceDoc(r.from - mark.length, r.from);
      const after = state.sliceDoc(r.to, r.to + mark.length);
      if (before === mark && after === mark) {
        return {
          changes: [{ from: r.from - mark.length, to: r.from }, { from: r.to, to: r.to + mark.length }],
          range: EditorSelection.range(r.from - mark.length, r.to - mark.length),
        };
      }
      return {
        changes: [{ from: r.from, insert: mark }, { from: r.to, insert: mark }],
        range: EditorSelection.range(r.from + mark.length, r.to + mark.length),
      };
    }),
  );
  view.focus();
  return true;
}

const BLOCK_PREFIX = /^(#{1,6} |> |[-*+] (\[[ xX]\] )?|\d+[.)] )/;

function setLinePrefix(view: EditorView, prefix: string) {
  const { state } = view;
  const changes: { from: number; to: number; insert: string }[] = [];
  const seen = new Set<number>();
  for (const r of state.selection.ranges) {
    for (let pos = r.from; pos <= r.to; ) {
      const l = state.doc.lineAt(pos);
      if (!seen.has(l.number)) {
        seen.add(l.number);
        const cur = BLOCK_PREFIX.exec(l.text)?.[0] ?? "";
        const numbered = prefix === "1. ";
        const same = numbered ? /^\d+[.)] $/.test(cur) : cur === prefix;
        const next = same ? "" : numbered ? `${seen.size}. ` : prefix;
        changes.push({ from: l.from, to: l.from + cur.length, insert: next });
      }
      pos = l.to + 1;
    }
  }
  view.dispatch({ changes });
  view.focus();
  return true;
}

function insertLink(view: EditorView) {
  const { state } = view;
  const r = state.selection.main;
  const text = state.sliceDoc(r.from, r.to) || "text";
  const insert = `[${text}](https://)`;
  const urlFrom = r.from + text.length + 3;
  view.dispatch({ changes: { from: r.from, to: r.to, insert }, selection: EditorSelection.range(urlFrom, urlFrom + 8) });
  view.focus();
  return true;
}

const formatKeys = keymap.of([
  { key: "Mod-b", run: (v) => toggleWrap(v, "**") },
  { key: "Mod-i", run: (v) => toggleWrap(v, "*") },
  { key: "Mod-k", run: insertLink },
  { key: "Mod-Alt-1", run: (v) => setLinePrefix(v, "# ") },
  { key: "Mod-Alt-2", run: (v) => setLinePrefix(v, "## ") },
  { key: "Mod-Alt-3", run: (v) => setLinePrefix(v, "### ") },
]);

const rawTheme = EditorView.theme({
  ".cm-scroller": { fontFamily: "var(--font-geist-mono), ui-monospace, monospace", fontSize: "14px" },
});

/* ---------- component ---------- */

type BtnProps = {
  view: React.RefObject<EditorView | null>;
  label: React.ReactNode;
  title: string;
  fn: (v: EditorView) => boolean;
  style?: React.CSSProperties;
};

function Btn({ view, label, title, fn, style }: BtnProps) {
  return (
    <button
      type="button"
      className="btn ghost small"
      title={title}
      style={style}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => { if (view.current) fn(view.current); }}
    >
      {label}
    </button>
  );
}

export function MdEditor({ initial, onChange }: { initial: string; onChange: (v: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const modeComp = useRef(new Compartment());
  const cb = useRef(onChange);
  const [raw, setRaw] = useState(false);
  useEffect(() => { cb.current = onChange; }, [onChange]);

  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initial,
        extensions: [
          history(),
          drawSelection(),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ spellcheck: "true", lang: "ro" }),
          markdown({ base: markdownLanguage }),
          formatKeys,
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          placeholder("Scrie aici…"),
          anchors,
          commented,
          modeComp.current.of([livePreview, docTheme]),
          EditorView.updateListener.of((u) => { if (u.docChanged) cb.current(u.state.doc.toString()); }),
        ],
      }),
    });
    viewRef.current = view;
    view.focus();
    return () => view.destroy();
    // Initial value only: the editor owns the text afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleRaw() {
    const next = !raw;
    setRaw(next);
    viewRef.current?.dispatch({
      effects: modeComp.current.reconfigure(next ? [lineNumbers(), highlightActiveLine(), rawTheme] : [livePreview, docTheme]),
    });
    viewRef.current?.focus();
  }

  return (
    <div className={`editor${raw ? " raw" : " visual"}`}>
      <div className="fmtbar">
        <Btn view={viewRef} label="B" title="Bold (Ctrl/Cmd+B)" fn={(v) => toggleWrap(v, "**")} style={{ fontWeight: 700 }} />
        <Btn view={viewRef} label="I" title="Italic (Ctrl/Cmd+I)" fn={(v) => toggleWrap(v, "*")} style={{ fontStyle: "italic" }} />
        <Btn view={viewRef} label="S" title="Tăiat" fn={(v) => toggleWrap(v, "~~")} style={{ textDecoration: "line-through" }} />
        <span className="sep" />
        <Btn view={viewRef} label="H1" title="Titlu 1 (Ctrl/Cmd+Alt+1)" fn={(v) => setLinePrefix(v, "# ")} />
        <Btn view={viewRef} label="H2" title="Titlu 2 (Ctrl/Cmd+Alt+2)" fn={(v) => setLinePrefix(v, "## ")} />
        <Btn view={viewRef} label="H3" title="Titlu 3 (Ctrl/Cmd+Alt+3)" fn={(v) => setLinePrefix(v, "### ")} />
        <span className="sep" />
        <Btn view={viewRef} label={<><Icon name="list" size={14} /> Listă</>} title="Listă cu buline" fn={(v) => setLinePrefix(v, "- ")} />
        <Btn view={viewRef} label={<><Icon name="listOrdered" size={14} /> Listă</>} title="Listă numerotată" fn={(v) => setLinePrefix(v, "1. ")} />
        <Btn view={viewRef} label={<><Icon name="task" size={14} /> Task</>} title="Listă de task-uri" fn={(v) => setLinePrefix(v, "- [ ] ")} />
        <Btn view={viewRef} label={<><Icon name="quote" size={14} /> Citat</>} title="Citat" fn={(v) => setLinePrefix(v, "> ")} />
        <span className="sep" />
        <Btn view={viewRef} label={<><Icon name="link" size={14} /> Link</>} title="Link (Ctrl/Cmd+K)" fn={insertLink} />
        <Btn view={viewRef} label={<Icon name="code" size={14} />} title="Cod inline" fn={(v) => toggleWrap(v, "`")} />
        <div style={{ flex: 1 }} />
        <label className="row" style={{ fontSize: 13, gap: 4, color: "var(--muted)" }} title="Arată sursa Markdown brută">
          <input type="checkbox" checked={raw} onChange={toggleRaw} /> Markdown
        </label>
      </div>
      <div className="editorbody" ref={host} />
    </div>
  );
}
