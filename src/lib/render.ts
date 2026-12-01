/**
 * Markdown -> React, keeping a map back to the source text.
 *
 * Every rendered text node is wrapped in <span data-s data-e> holding its
 * [start, end) offsets in the Markdown source, so a selection in the page
 * can be turned into a position where the comment anchor is inserted.
 * Anchor spans (<span data-mdc="ID">) become <span data-mdc-start="ID">
 * markers and <br> becomes a line break; all other raw HTML is dropped
 * (documents are untrusted).
 */
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import { visit, SKIP } from "unist-util-visit";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import type { Root, Element, ElementContent, RootContent, Parent, Nodes } from "hast";
import type { ReactNode } from "react";

const OPEN_MARKER = /^<span data-mdc(-end)?="([A-Za-z0-9_-]+)">$/;

/** resolveImage: turns a relative image path from the document into a URL. */
type Opts = { resolveImage?: (src: string) => string };

function rehypeMdc(opts: Opts) {
  return (tree: Root) => {
    visit(tree, (node: Nodes, index: number | undefined, parent: Parent | undefined) => {
      if (!parent || index === undefined) return;

      if (node.type === "raw") {
        const m = OPEN_MARKER.exec(node.value.trim());
        if (m) {
          const marker: Element = {
            type: "element",
            tagName: "span",
            properties: { [m[1] ? "dataMdcEnd" : "dataMdcStart"]: m[2], className: ["mdc-anchor"] },
            children: [],
          };
          parent.children[index] = marker as RootContent & ElementContent;
          return SKIP;
        }
        if (/^<br\s*\/?>$/i.test(node.value.trim())) {
          // Line break (the only way to have one inside a table cell).
          parent.children[index] = { type: "element", tagName: "br", properties: {}, children: [] } as RootContent & ElementContent;
          return SKIP;
        }
        parent.children.splice(index, 1); // drop any other raw HTML
        return index;
      }

      if (node.type === "element") {
        // No anchors inside code: source text there is shown literally.
        if (node.tagName === "code" || node.tagName === "pre") {
          if (node.tagName === "pre") node.properties.dataNocomment = true;
          return SKIP;
        }
        if (node.tagName === "a") {
          const href = String(node.properties.href ?? "");
          if (/^\s*(javascript|vbscript|data):/i.test(href)) delete node.properties.href;
          else if (/^https?:/i.test(href)) {
            node.properties.target = "_blank";
            node.properties.rel = ["noopener", "noreferrer"];
          }
        }
        if (node.tagName === "img" && opts.resolveImage) {
          const src = String(node.properties.src ?? "");
          if (src && !/^[a-z]+:|^\/\//i.test(src)) node.properties.src = opts.resolveImage(src);
        }
        return;
      }

      if (node.type === "text" && node.position?.start.offset !== undefined && node.position.end.offset !== undefined) {
        const wrapped: Element = {
          type: "element",
          tagName: "span",
          properties: { dataS: node.position.start.offset, dataE: node.position.end.offset },
          children: [{ type: "text", value: node.value }],
        };
        parent.children[index] = wrapped as RootContent & ElementContent;
        return SKIP;
      }
    });
  };
}

export function renderMarkdown(source: string, opts: Opts = {}): ReactNode {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeMdc, opts);
  const hast = processor.runSync(processor.parse(source)) as Root;
  return toJsxRuntime(hast, { Fragment, jsx, jsxs });
}

/* ------------------------------------------------------------------ */
/* DOM selection -> source offsets                                     */
/* ------------------------------------------------------------------ */

function offsetInSpan(span: HTMLElement, node: Node, offset: number, source: string): number {
  const s = Number(span.dataset.s);
  const e = Number(span.dataset.e);
  const pre = document.createRange();
  pre.setStart(span, 0);
  pre.setEnd(node, offset);
  const k = pre.toString().length;
  const len = span.textContent?.length ?? 0;
  if (k <= 0) return s;
  if (k >= len) return e;
  // Exact when the rendered text equals the source slice (no escapes/entities).
  return source.slice(s, e).length === len ? s + k : Math.min(s + k, e);
}

export function selectionToSource(
  root: HTMLElement,
  range: Range,
  source: string,
): { start: number; end: number } | null {
  const spans = Array.from(root.querySelectorAll<HTMLElement>("span[data-s]"));
  if (!spans.length) return null;
  const r = document.createRange();

  let start: number | null = null;
  for (const span of spans) {
    r.selectNodeContents(span);
    const cmp = r.comparePoint(range.startContainer, range.startOffset);
    if (cmp === 0) { start = offsetInSpan(span, range.startContainer, range.startOffset, source); break; }
    if (cmp < 0) { start = Number(span.dataset.s); break; }
  }
  let end: number | null = null;
  for (let i = spans.length - 1; i >= 0; i--) {
    r.selectNodeContents(spans[i]);
    const cmp = r.comparePoint(range.endContainer, range.endOffset);
    if (cmp === 0) { end = offsetInSpan(spans[i], range.endContainer, range.endOffset, source); break; }
    if (cmp > 0) { end = Number(spans[i].dataset.e); break; }
  }
  if (start === null || end === null || start >= end) return null;
  return { start, end };
}

/** DOM Range covering a thread's anchored text, or null if not anchored. */
export function threadRange(root: HTMLElement, id: string): Range | null {
  const a = root.querySelector(`[data-mdc-start="${CSS.escape(id)}"]`);
  const b = root.querySelector(`[data-mdc-end="${CSS.escape(id)}"]`);
  if (!a || !b) return null;
  if (!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)) return null;
  const range = document.createRange();
  range.setStartAfter(a);
  range.setEndBefore(b);
  return range;
}
