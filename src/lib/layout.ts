/**
 * Where comment cards go in the sidebar (wide screens).
 *
 * Rules (kept deliberately simple so cards never jump around):
 *  1. Order is fixed by the document, not by pixels or by which card is
 *     active: general comments (text deleted) first, then by the position of
 *     the commented text in the file. Two comments on the same line keep the
 *     order of their text; the new-comment box takes its place in that order.
 *  2. Each card goes next to its text, or right below the previous card if
 *     that one is in the way. Cards are only ever pushed down, never up.
 *  3. Nothing depends on the active card, so clicking, replying, editing or
 *     resolving never moves a card; when a card grows, only cards below it move.
 */
export type CardItem = {
  id: string;
  /** Sort key, compared element by element. */
  rank: number[];
  /** Desired top (px, sidebar coordinates); not finite = no position (stack after the previous card). */
  want: number;
  h: number;
};

export function compareRank(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

export function layoutCards(items: CardItem[], gap = 10): { tops: Map<string, number>; bottom: number } {
  const sorted = [...items].sort((a, b) => compareRank(a.rank, b.rank));
  const tops = new Map<string, number>();
  let y = 0;
  let bottom = 0;
  for (const it of sorted) {
    const top = Math.max(Number.isFinite(it.want) ? it.want : y, y, 0);
    tops.set(it.id, top);
    y = top + it.h + gap;
    bottom = Math.max(bottom, top + it.h);
  }
  return { tops, bottom };
}

/** Sort keys: general comments, then by offset in the file; the draft goes before a thread starting at the same offset. */
export const rankGeneral = (index: number) => [0, index];
export const rankAnchored = (offset: number, index: number) => [1, offset, 1, index];
export const rankDraft = (offset: number) => [1, offset, 0, 0];
