// The character card's holographic tilt and foil shimmer, from the user's card mock: the card leans
// toward the mouse (up to 7°) and the foil sheen follows it. A sanctioned exception to the
// glow-at-rest rule (the user's call, 2026-11-29). Mouse only, so touch scrolling never tilts it;
// only at the Full motion level, never without JS.
import { motionLevel } from "./settings";

let controller: AbortController | undefined;

export function initCardTilt(): void {
  controller?.abort();
  controller = new AbortController();
  // A re-run (the motion level changed) first clears the last run's marks.
  for (const card of document.querySelectorAll<HTMLElement>(".char-card")) {
    delete card.dataset.tilt;
    for (const v of ["--tilt-x", "--tilt-y", "--foil-x", "--foil-y"]) card.style.removeProperty(v);
  }
  if (motionLevel() !== "full") return;
  const { signal } = controller;

  for (const card of document.querySelectorAll<HTMLElement>(".char-card")) {
    card.dataset.tilt = "";
    // Pointer events can outpace frames; read and write at most once per frame, from the latest one.
    let latest: PointerEvent | undefined;
    let frameRequest = 0;
    const frame = () => {
      frameRequest = 0;
      if (!latest) return;
      // While the card is being spun (card-spin.ts) or makes its entrance (hero-motion.ts), it stands straight.
      if (card.dataset.spinning !== undefined || card.dataset.entering !== undefined) {
        card.style.removeProperty("--tilt-x");
        card.style.removeProperty("--tilt-y");
        return;
      }
      const r = card.getBoundingClientRect();
      const px = (latest.clientX - r.left) / r.width;
      const py = (latest.clientY - r.top) / r.height;
      card.style.setProperty("--tilt-x", `${((0.5 - py) * 14).toFixed(2)}deg`);
      card.style.setProperty("--tilt-y", `${((px - 0.5) * 14).toFixed(2)}deg`);
      card.style.setProperty("--foil-x", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--foil-y", `${(py * 100).toFixed(1)}%`);
    };
    card.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType !== "mouse") return;
        latest = e;
        frameRequest ||= requestAnimationFrame(frame);
      },
      { signal },
    );
    card.addEventListener(
      "pointerleave",
      () => {
        latest = undefined;
        card.style.removeProperty("--tilt-x");
        card.style.removeProperty("--tilt-y");
      },
      { signal },
    );
  }
}
