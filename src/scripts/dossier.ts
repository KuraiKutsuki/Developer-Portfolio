// The quest dossiers: papers that slide out of the envelope and back in, papers that can be dragged, a fit for
// short screens, and a still page behind an open one. Opening, closing, Escape and focus return are native
// (`command="show-modal"` on the card's title); browsers without invoker buttons get a small stand-in below.
// The motion is WAAPI, not Anime.js: the Anime.js loop is paused while a dossier is open.
import { engine } from "animejs";
import { motionLevel } from "./settings";
import { timeAtProgress, type Bezier } from "../lib/easing";

let undo: (() => void) | undefined;
let paused: Animation[] = [];
let frozen = false;

const wide = () => matchMedia("(width >= 48rem)").matches;

/** Freeze everything behind the dialog: Anime.js, and every CSS or WAAPI animation outside it. */
function pauseBehind(dialog: HTMLDialogElement): void {
  document.documentElement.dataset.dossierOpen = "";
  // engine.pause() alone isn't enough: any play() (a scroll-triggered entrance) calls engine.wake(),
  // which restarts the loop. With the default main loop off, wake() does nothing until resumeBehind.
  engine.useDefaultMainLoop = false;
  engine.pause();
  frozen = true;
  paused = document.getAnimations().filter((a) => {
    const target = (a.effect as KeyframeEffect | null)?.target;
    // Any dossier's own transitions keep running: a closing one must still finish fading out.
    return a.playState === "running" && !target?.closest("dialog.dossier");
  });
  for (const a of paused) a.pause();
}

function resumeBehind(): void {
  delete document.documentElement.dataset.dossierOpen;
  for (const a of paused) if (a.playState === "paused") a.play();
  paused = [];
  if (!frozen) return;
  frozen = false;
  engine.useDefaultMainLoop = true;
  // resume() returns early unless paused is set, and it re-times every running animation so each one
  // continues from where it stopped instead of jumping ahead by the time the dossier was open.
  engine.paused = true;
  engine.resume();
}

/** Desktop never scrolls: on a short or narrow screen the whole dossier is zoomed down to fit. */
function fit(dialog: HTMLDialogElement): void {
  dialog.style.zoom = "";
  if (!dialog.open || !wide()) return;
  // The flap hangs off the right edge and the polaroid off the left.
  const flap = dialog.querySelector<HTMLElement>(".ds-flap")?.offsetWidth ?? 0;
  const overhang = Math.max(0, -(dialog.querySelector<HTMLElement>(".ds-photo")?.offsetLeft ?? 0));
  const scale = Math.min(1, (innerHeight - 32) / dialog.offsetHeight, (innerWidth - 32) / (dialog.offsetWidth + flap + overhang));
  if (scale < 1) dialog.style.zoom = String(scale);
}

/** The polaroid and the note can be picked up and moved anywhere on screen (desktop only). */
function initDrag(dialog: HTMLDialogElement, signal: AbortSignal): void {
  let top = 2;
  for (const el of dialog.querySelectorAll<HTMLElement>("[data-drag]")) {
    el.addEventListener("pointerdown", (e) => {
      // Links on the note stay plain links.
      if (e.button !== 0 || !wide() || (e.target as Element).closest("a, button")) return;
      e.preventDefault();
      // Under the fit zoom, a pointer pixel is 1/zoom of the paper's own pixels.
      const zoom = Number(dialog.style.zoom) || 1;
      const r = el.getBoundingClientRect();
      const [x0, y0] = [Number(el.dataset.x ?? 0), Number(el.dataset.y ?? 0)];
      // Keep the whole paper on screen.
      const clampX = (dx: number) => Math.min(innerWidth - r.right, Math.max(-r.left, dx));
      const clampY = (dy: number) => Math.min(innerHeight - r.bottom, Math.max(-r.top, dy));
      el.setPointerCapture(e.pointerId);
      el.style.zIndex = String(++top);
      el.dataset.dragging = "";

      const move = (m: PointerEvent) => {
        el.dataset.x = String(x0 + clampX(m.clientX - e.clientX) / zoom);
        el.dataset.y = String(y0 + clampY(m.clientY - e.clientY) / zoom);
        el.style.translate = `${el.dataset.x}px ${el.dataset.y}px`;
      };
      const drop = () => {
        delete el.dataset.dragging;
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", drop);
        el.removeEventListener("pointercancel", drop);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", drop);
      el.addEventListener("pointercancel", drop);
    }, { signal });
  }
}

// The papers travel out through the opening (the envelope's right edge), then are laid down in place; closing
// runs it backwards. While a paper is inside, the part left of the opening is clipped away. The clip's outer
// sides stay at -3rem so shadows and the paperclip still show.
const OUT = { duration: 650, split: 0.4, ease: ["cubic-bezier(0.45, 0, 0.55, 1)", "cubic-bezier(0.16, 1, 0.3, 1)"] };
const IN = { duration: 460, split: 0.55, ease: ["cubic-bezier(0.5, 0, 0.2, 1)", "cubic-bezier(0.55, 0, 1, 0.45)"] };
const FLAP_SHUT = "perspective(40rem) rotateY(-180deg)";
const FLAP_OPEN = "perspective(40rem) rotateY(0deg)";
const FLAP_OPEN_EASE: Bezier = [0.16, 1, 0.3, 1];
const FLAP_SHUT_EASE: Bezier = [0.55, 0, 1, 0.45];
const bezier = (b: Bezier) => `cubic-bezier(${b.join(", ")})`;

/** The snap's cap shows only while the flap is folded shut: it turns off (or on) at the moment the fold
    passes 90 degrees, so the open flap shows the snap's back. */
function snapFace(snap: HTMLElement, ease: Bezier, opening: boolean, timing: KeyframeAnimationOptions): Animation {
  const at = timeAtProgress(ease, 0.5);
  const [before, after] = opening ? [1, 0] : [0, 1];
  return snap.animate(
    [{ opacity: before }, { opacity: before, offset: at }, { opacity: after, offset: at }, { opacity: after }],
    timing,
  );
}

const animated = () => wide() && motionLevel() === "full";

function paperFrames(dialog: HTMLDialogElement, el: HTMLElement, out: boolean): Keyframe[] {
  const w = el.offsetWidth;
  const inside = dialog.clientWidth - el.offsetLeft - w; // its right edge at the opening
  const atEdge = inside + w; // its left edge at the opening
  const rest = `${el.dataset.x ?? 0}px ${el.dataset.y ?? 0}px`; // where it lies (dragged or not)
  const { split, ease } = out ? OUT : IN;
  const stops: Keyframe[] = [
    { translate: `${inside}px 0px`, clipPath: `inset(-3rem -3rem -3rem ${w}px)` },
    { translate: `${atEdge}px 0px`, clipPath: "inset(-3rem -3rem -3rem 0px)" },
    { translate: rest, clipPath: "inset(-3rem -3rem -3rem -3rem)" },
  ];
  if (!out) stops.reverse();
  return stops.map((k, i) => ({ ...k, offset: [0, split, 1][i], easing: ease[i] ?? "linear" }));
}

/** Opening (Full motion, desktop): the flap swings open, then the sheet, the polaroid and the note come out. */
function playOpen(dialog: HTMLDialogElement): Animation[] {
  const flap = dialog.querySelector<HTMLElement>(".ds-flap")!;
  const snap = dialog.querySelector<HTMLElement>(".ds-snap")!;
  const close = dialog.querySelector<HTMLElement>(".ds-close")!;
  const papers = [...dialog.querySelectorAll<HTMLElement>("[data-drag]")];
  return [
    flap.animate([{ transform: FLAP_SHUT }, { transform: FLAP_OPEN }], { duration: 280, delay: 120, easing: bezier(FLAP_OPEN_EASE), fill: "backwards" }),
    snapFace(snap, FLAP_OPEN_EASE, true, { duration: 280, delay: 120, fill: "backwards" }),
    close.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 320, fill: "backwards" }),
    ...papers.map((el, i) => el.animate(paperFrames(dialog, el, true), { duration: OUT.duration, delay: 340 + i * 100, fill: "backwards" })),
  ];
}

/** Closing: the papers go back in, note first, then the flap folds shut. */
function playClose(dialog: HTMLDialogElement): Animation[] {
  const flap = dialog.querySelector<HTMLElement>(".ds-flap")!;
  const snap = dialog.querySelector<HTMLElement>(".ds-snap")!;
  const close = dialog.querySelector<HTMLElement>(".ds-close")!;
  const papers = [...dialog.querySelectorAll<HTMLElement>("[data-drag]")].reverse();
  const last = (papers.length - 1) * 70 + IN.duration;
  return [
    close.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "forwards" }),
    ...papers.map((el, i) => el.animate(paperFrames(dialog, el, false), { duration: IN.duration, delay: i * 70, fill: "forwards" })),
    flap.animate([{ transform: FLAP_OPEN }, { transform: FLAP_SHUT }], { duration: 240, delay: last, easing: bezier(FLAP_SHUT_EASE), fill: "forwards" }),
    snapFace(snap, FLAP_SHUT_EASE, false, { duration: 240, delay: last, fill: "forwards" }),
  ];
}

/** Every visit starts with the papers where they were laid. */
function resetPapers(dialog: HTMLDialogElement): void {
  for (const el of dialog.querySelectorAll<HTMLElement>("[data-drag]")) {
    delete el.dataset.x;
    delete el.dataset.y;
    el.style.translate = el.style.zIndex = "";
  }
}

/** Stand-ins for browsers without invoker buttons (`commandfor`) or `closedby="any"`. */
function initFallbacks(signal: AbortSignal): void {
  if (!("command" in HTMLButtonElement.prototype)) {
    document.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("button[commandfor]");
      const dialog = button && document.getElementById(button.getAttribute("commandfor")!);
      if (!button || !(dialog instanceof HTMLDialogElement)) return;
      const command = button.getAttribute("command");
      if (command === "show-modal" && !dialog.open) dialog.showModal();
      else if (command === "close") dialog.close();
    }, { signal });
  }
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    for (const dialog of document.querySelectorAll<HTMLDialogElement>("dialog.dossier")) {
      // A click on the backdrop lands on the dialog itself, outside its box.
      dialog.addEventListener("click", (e) => {
        if (e.target !== dialog) return;
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
      }, { signal });
    }
  }
}

export function initDossiers(): void {
  undo?.();
  const ac = new AbortController();
  const signal = ac.signal;
  initFallbacks(signal);

  for (const dialog of document.querySelectorAll<HTMLDialogElement>("dialog.dossier")) {
    initDrag(dialog, signal);
    // Opened by a mouse click, the title gets focus back on close without a visible ring; but after
    // Escape the browser shows it, which left the card glowing. Drop that focus unless a keyboard opened it.
    let blurOnClose: HTMLElement | null = null;
    dialog.addEventListener("command", (e) => {
      if ((e as CommandEvent).command !== "show-modal") return;
      const source = (e as CommandEvent).source as HTMLElement | null;
      blurOnClose = source && !source.matches(":focus-visible") ? source : null;
    }, { signal });

    let running: Animation[] = [];
    // Close, then drop the returned focus in the same task, before a frame can show the card's glow.
    const closeNow = () => {
      dialog.close();
      if (blurOnClose === document.activeElement) blurOnClose?.blur();
    };
    let closing = false;
    const stop = () => {
      for (const a of running) a.cancel();
      running = [];
    };

    // Before the first paint: beforetoggle fires inside showModal(), before the dialog is shown, and the
    // animation frame runs once it is laid out but not yet painted, so the papers start inside the envelope
    // instead of flashing in place first. (A microtask runs too early: still inside showModal().)
    dialog.addEventListener("beforetoggle", (e) => {
      if ((e as ToggleEvent).newState !== "open") return;
      requestAnimationFrame(() => {
        stop();
        resetPapers(dialog);
        fit(dialog);
        if (animated()) running = playOpen(dialog);
      });
    }, { signal });

    // Close button, Escape and a backdrop click all put the papers away first (both events can be cancelled).
    const putAway = (e: Event) => {
      if (!animated()) return;
      e.preventDefault();
      if (closing) return;
      closing = true;
      stop();
      running = playClose(dialog);
      Promise.all(running.map((a) => a.finished))
        .then(closeNow)
        .catch(() => {}) // cancelled: the dossier closed another way meanwhile
        .finally(() => (closing = false));
    };
    dialog.addEventListener("cancel", putAway, { signal });
    dialog.addEventListener("command", (e) => {
      if ((e as CommandEvent).command === "close") putAway(e);
    }, { signal });

    dialog.addEventListener("toggle", (e) => {
      if ((e as ToggleEvent).newState === "open") {
        pauseBehind(dialog);
      } else {
        // The put-away animations hold the papers inside while the envelope fades out; the next opening
        // cancels them.
        resetPapers(dialog);
        resumeBehind();
        if (blurOnClose === document.activeElement) blurOnClose?.blur();
        blurOnClose = null;
      }
    }, { signal });
  }

  const refit = () => document.querySelectorAll<HTMLDialogElement>("dialog.dossier[open]").forEach(fit);
  addEventListener("resize", refit, { signal });

  undo = () => {
    ac.abort();
    resumeBehind();
  };
}
