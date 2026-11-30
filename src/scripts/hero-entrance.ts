/** Which spin-drop the hero runs: none under reduced motion (a CSS fade covers it), the drop in
    place on phones, the drop and glide to its column on wide screens. After the gate intro it waits
    for the gate and runs the full ~1.4s; without it, the same entrance shortened to 0.9s. It plays
    once per session (tab): once seen, the hero just rests in place. */
export const DROP_SHARE = 0.5; // of the drop-glide: the drop, then the hold and the glide

export function heroEntrance(o: { reduced: boolean; introOn: boolean; wide: boolean; seen: boolean }): {
  mode: "none" | "drop" | "drop-glide";
  waitForGate: boolean;
  durationMs: number;
} {
  if (o.reduced || o.seen) return { mode: "none", waitForGate: false, durationMs: 0 };
  const full = o.introOn ? 1400 : 900;
  return o.wide
    ? { mode: "drop-glide", waitForGate: o.introOn, durationMs: full }
    : { mode: "drop", waitForGate: o.introOn, durationMs: full * DROP_SHARE };
}
