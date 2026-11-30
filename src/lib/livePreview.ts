/**
 * "Live preview" for CodeMirror: the Markdown source is edited in place but
 * looks like the rendered document. Syntax marks (#, **, `, [](), >) are
 * hidden except on the lines that hold the cursor, so the file on disk stays
 * exactly what the user typed (no reformatting, comment anchors untouched).
 */
import { syntaxTree } from "@codemirror/language";
import { type EditorState, type Range, RangeSet } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate, WidgetType } from "@codemirror/view";

class BulletWidget extends WidgetType {
  eq() { return true; }
  toDOM() {
    const s = document.createElement("span");
    s.className = "cm-lp-bullet";
    s.textContent = "•";
    return s;
  }
}

class HrWidget extends WidgetType {
  eq() { return true; }
  toDOM() {
    const s = document.createElement("span");
    s.className = "cm-lp-hr";
    return s;
  }
}

class CheckboxWidget extends WidgetType {
  constructor(readonly checked: boolean) { super(); }
  eq(o: CheckboxWidget) { return o.checked === this.checked; }
  toDOM() {
    const s = document.createElement("span");
    s.className = "cm-lp-task";
    s.textContent = this.checked ? "☑" : "☐";
    return s;
  }
}

const hide = Decoration.replace({});
const bullet = Decoration.replace({ widget: new BulletWidget() });
const hr = Decoration.replace({ widget: new HrWidget() });
const mark = (cls: string) => Decoration.mark({ class: cls });
const line = (cls: string) => Decoration.line({ class: cls });

/** Line numbers touched by any selection range: syntax is shown there. */
function activeLines(state: EditorState): Set<number> {
  const set = new Set<number>();
  for (const r of state.selection.ranges) {
    const a = state.doc.lineAt(r.from).number;
    const b = state.doc.lineAt(r.to).number;
    for (let n = a; n <= b; n++) set.add(n);
  }
  return set;
}

function build(view: EditorView, focused: boolean): DecorationSet {
  const { state } = view;
  const active = focused ? activeLines(state) : new Set<number>();
  const isActive = (pos: number) => active.has(state.doc.lineAt(pos).number);
  const out: Range<Decoration>[] = [];
  const lineDeco = (from: number, to: number, cls: string) => {
    for (let pos = from; pos <= to; ) {
      const l = state.doc.lineAt(pos);
      out.push(line(cls).range(l.from));
      pos = l.to + 1;
    }
  };

  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter: (node) => {
        const name = node.name;
        const n = /^(?:ATX|Setext)Heading(\d)$/.exec(name);
        if (n) {
          lineDeco(node.from, node.to, `cm-lp-h cm-lp-h${n[1]}`);
          return;
        }
        switch (name) {
          case "HeaderMark": {
            if (isActive(node.from)) return;
            // "# " -> hide the hashes and the following space
            const end = state.doc.sliceString(node.to, node.to + 1) === " " ? node.to + 1 : node.to;
            const parent = node.node.parent?.name ?? "";
            if (parent.startsWith("SetextHeading")) out.push(hide.range(node.from, node.to));
            else if (end > node.from) out.push(hide.range(node.from, end));
            return;
          }
          case "StrongEmphasis": out.push(mark("cm-lp-strong").range(node.from, node.to)); return;
          case "Emphasis": out.push(mark("cm-lp-em").range(node.from, node.to)); return;
          case "Strikethrough": out.push(mark("cm-lp-strike").range(node.from, node.to)); return;
          case "InlineCode": out.push(mark("cm-lp-code").range(node.from, node.to)); return;
          case "EmphasisMark":
          case "StrikethroughMark":
            if (!isActive(node.from)) out.push(hide.range(node.from, node.to));
            return;
          case "CodeMark":
            // Inline code backticks only; fenced code keeps its ``` lines.
            if (node.node.parent?.name === "InlineCode" && !isActive(node.from)) out.push(hide.range(node.from, node.to));
            return;
          case "Link": {
            out.push(mark("cm-lp-link").range(node.from, node.to));
            if (isActive(node.from)) return false;
            // Hide [ ] ( url "title" ) – keep only the link text.
            const c = node.node.cursor();
            if (c.firstChild()) {
              let afterText = false;
              do {
                if (c.name === "LinkMark") {
                  const t = state.doc.sliceString(c.from, c.to);
                  if (t === "]") afterText = true;
                  out.push(hide.range(c.from, c.to));
                } else if (afterText && (c.name === "URL" || c.name === "LinkTitle" || c.name === "LinkLabel")) {
                  out.push(hide.range(c.from, c.to));
                }
              } while (c.nextSibling());
            }
            // Hide whitespace between url and title too.
            return false;
          }
          case "Blockquote": lineDeco(node.from, node.to, "cm-lp-quote"); return;
          case "QuoteMark": {
            if (isActive(node.from)) return;
            const end = state.doc.sliceString(node.to, node.to + 1) === " " ? node.to + 1 : node.to;
            out.push(hide.range(node.from, end));
            return;
          }
          case "ListMark": {
            const parent = node.node.parent?.parent?.name;
            const isTask = node.node.nextSibling?.name === "Task";
            if (parent === "BulletList" && isTask && !isActive(node.from)) {
              // "- [ ] task": the checkbox replaces the bullet
              const end = state.doc.sliceString(node.to, node.to + 1) === " " ? node.to + 1 : node.to;
              out.push(hide.range(node.from, end));
            } else if (parent === "BulletList" && !isActive(node.from)) out.push(bullet.range(node.from, node.to));
            else out.push(mark("cm-lp-listmark").range(node.from, node.to));
            return;
          }
          case "TaskMarker": {
            if (isActive(node.from)) return;
            const checked = /x/i.test(state.doc.sliceString(node.from, node.to));
            out.push(Decoration.replace({ widget: new CheckboxWidget(checked) }).range(node.from, node.to));
            return;
          }
          case "HorizontalRule":
            if (!isActive(node.from)) out.push(hr.range(node.from, node.to));
            return;
          case "FencedCode":
          case "CodeBlock":
            lineDeco(node.from, node.to, "cm-lp-codeblock");
            return false;
          case "Table":
            lineDeco(node.from, node.to, "cm-lp-table");
            return false;
          case "Image":
            out.push(mark("cm-lp-muted").range(node.from, node.to));
            return false;
        }
      },
    });
  }
  return RangeSet.of(out, true);
}

export const livePreview = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) { this.decorations = build(view, view.hasFocus); }
    update(u: ViewUpdate) {
      if (u.docChanged || u.viewportChanged || u.selectionSet || u.focusChanged || syntaxTree(u.startState) !== syntaxTree(u.state)) {
        this.decorations = build(u.view, u.view.hasFocus);
      }
    }
  },
  { decorations: (v) => v.decorations },
);

/** Document look: proportional font, comfortable width, no gutters. */
export const docTheme = EditorView.theme({
  "&": { fontSize: "16px", backgroundColor: "transparent" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-geist-sans), system-ui, sans-serif", lineHeight: "1.65" },
  ".cm-content": { padding: "0", caretColor: "var(--ink)" },
  ".cm-line": { padding: "0" },
  ".cm-lp-h": { fontWeight: "650", lineHeight: "1.3" },
  ".cm-lp-h1": { fontSize: "1.9em", paddingTop: "0.5em !important" },
  ".cm-lp-h2": { fontSize: "1.45em", paddingTop: "0.6em !important", borderBottom: "1px solid var(--line)" },
  ".cm-lp-h3": { fontSize: "1.2em", paddingTop: "0.5em !important" },
  ".cm-lp-h4, .cm-lp-h5, .cm-lp-h6": { fontSize: "1em", paddingTop: "0.4em !important" },
  ".cm-lp-strong": { fontWeight: "700" },
  ".cm-lp-em": { fontStyle: "italic" },
  ".cm-lp-strike": { textDecoration: "line-through" },
  ".cm-lp-code": { fontFamily: "var(--font-geist-mono), ui-monospace, monospace", fontSize: "0.88em", background: "#f0f2f4", borderRadius: "4px", padding: "0.1em 0.3em" },
  ".cm-lp-link": { color: "var(--accent)" },
  ".cm-lp-quote": { borderLeft: "4px solid var(--line)", paddingLeft: "1em !important", color: "var(--muted)" },
  ".cm-lp-codeblock": { fontFamily: "var(--font-geist-mono), ui-monospace, monospace", fontSize: "14px", background: "#f6f8fa", padding: "0 16px !important" },
  ".cm-lp-table": { fontFamily: "var(--font-geist-mono), ui-monospace, monospace", fontSize: "14px" },
  ".cm-lp-listmark": { color: "var(--muted)" },
  ".cm-lp-bullet": { color: "var(--muted)", display: "inline-block", width: "1em", textAlign: "center" },
  ".cm-lp-task": { color: "var(--accent)" },
  ".cm-lp-muted": { color: "var(--muted)" },
  ".cm-lp-hr": { display: "inline-block", width: "100%", borderTop: "1px solid var(--line)", verticalAlign: "middle" },
  ".cm-lp-commented": { backgroundColor: "var(--hl)" },
});
