import type { Moment } from "../scripts/guide-lines";

/** The next line of a rotating list after `last` (-1 before the first). */
export const nextInRotation = (length: number, last: number): number => (last + 1) % length;

/** On phones: the card whose centre is nearest the screen's middle, if one sits in its middle 40%; else -1. */
export function settledCard(rects: { top: number; bottom: number }[], viewportH: number): number {
  const mid = viewportH / 2;
  let best = -1;
  let bestOff = viewportH * 0.2; // half of the middle 40%
  rects.forEach((r, i) => {
    const off = Math.abs((r.top + r.bottom) / 2 - mid);
    if (off <= bestOff) [best, bestOff] = [i, off];
  });
  return best;
}

/** Scale and place her so the top `shown` share of her height fills the stage, centred, 2% from the top. */
export function frame(stageW: number, stageH: number, modelW: number, modelH: number, shown: number) {
  const scale = stageH / (modelH * shown);
  return { scale, x: (stageW - modelW * scale) / 2, y: stageH * 0.02 };
}

/** Joins an assets base (a URL or a site path) and a file path with exactly one slash. */
export const guideAsset = (base: string, path: string): string =>
  `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;

/** Her motions for each moment, as 0-based indexes into her Gesture group (mNN is NN-1). Picked by eye on
    spike B; the user chose next, head and body (2026-12-04). "ambient" plays between moments. */
export const MOTIONS: Record<Moment | "ambient", number[]> = {
  welcome: [0, 4, 9],
  welcomeBack: [8],
  card: [6, 1, 12],
  open: [6],
  next: [7],
  showAll: [20],
  showFewer: [17],
  head: [17, 18],
  face: [11, 15], // m12 startled, hands up; m16 hands to her face (2026-12-05)
  body: [23, 17],
  idle: [2, 3, 10, 19],
  // m24 left out: it's her annoyed reaction now, so it never plays out of the blue.
  ambient: [1, 12, 13, 21, 22, 24, 25],
};

/** The first motion in `list` not among the `recent` ones, or else the first in `list`. */
export const pickMotion = (list: number[], recent: number[]): number => list.find((i) => !recent.includes(i)) ?? list[0];

/** Runs `fn` when the browser is idle (at most `timeout` ms later); returns a cancel. Safari has no
    requestIdleCallback, so there it runs on a short timer instead. */
export function whenIdle(fn: () => void, timeout: number): () => void {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(fn, { timeout });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 200);
  return () => clearTimeout(id);
}

/** How opaque she looks at a point on the phone bust: her own `alpha` (0–1) under the stage's fade (quests.css
    .qs-stage: solid down to 68% of its height, then fading out), `y` as a share of the stage's height. */
export const seenAlpha = (alpha: number, y: number): number => alpha * Math.max(0, Math.min(1, (1 - y) / 0.32));

/** Whether her dossier bust fits: 14rem free on each side of the dossier's envelope. */
export const bustRoom = (viewportW: number, dossierW: number, remPx: number): boolean => (viewportW - dossierW) / 2 >= 14 * remPx;
