// The hero's spin-drop entrance (one Anime.js timeline). The card appears small and high, spinning
// on its vertical axis, and drops to full size face up: at the viewport's center on wide screens
// (then, after a beat, it glides to its column while the headline, bio and actions rise in one
// after another), in its
// own place on phones. Transform and opacity only.
// While it runs the card is marked [data-entering]: card-spin.ts ignores grabs and clicks and
// card-tilt.ts stands it straight. The spin turns .cc-inner (the element card-spin turns) and ends
// with its inline transform cleared, so card-spin's angle 0 stays true; the move and the scale go
// on the .hero-card slot, clear of the tilt's transform on .char-card.
// A summoning glow (Zest blue, ice core) blooms behind the card as it drops, is brightest as it
// lands, and fades out with the glide (on phones, just after the landing): the event's light, gone
// at rest. Behind it Zest's sigil (Hero.astro's template) turns against the spin. As the card
// settles (BURST_SHARE of the drop, not after it rests) the sigil flares, the card's edge flashes
// (its .cc-glow layers), a gold energy burst flies out from behind it with an ice ring; a
// foil glare sweeps the face; then the sigil
// grows and dissolves.
// All of these layers are made here and removed at the end, so none exists without JS.
// Once per session (tab): sessionStorage remembers it from the moment it starts.
// Only at the Full motion level (Reduced: hero.css fades both columns in; Off: shown at once), never
// without JS; nothing either if
// the card is off-screen at load (a reload mid-page).
// Hero.astro's inline script hides the hero ([data-motion]) before first paint, so the settled card
// never flashes; this takes over from it. If the module never loads, that script reveals the hero
// itself after 4s; a hero no longer hidden by then is left as it is.
// The gate contract (gate-intro.ts): the gate sets html[data-intro] away from "on" before it
// dispatches zest:gate-done, so an init that runs after the gate sees no intro and starts at once.
// A skipped gate (detail.skipped: Skip, Esc) gets the short no-intro entrance; detail.motion false
// (the guest picked motion Off) leaves the card in place with no entrance. zest:gate-open says
// the gate script is running (it may wait on the guest for long), so the fallback stands down.
import { createTimeline, stagger, type Timeline } from "animejs";
import { DROP_SHARE, heroEntrance } from "./hero-entrance";
import { motionLevel } from "./settings";

const HOLD_SHARE = 0.18; // the beat face up before the glide (about 250ms of the full entrance)
const START_SCALE = 0.55;
const HIGH_PX = 90;
const BURST_SHARE = 0.72; // of the drop: the card is ~45° from facing front and still easing in
// shortcut: a fixed time after the gate opens (its switch-on and ~1.7s of typing), not a signal
// from the gate; upgrade if the question's length or the typing speed changes a lot.
const PREDRAW_AFTER_GATE_MS = 3500;
const GATE_FALLBACK_MS = 4500; // if the gate script never runs (no zest:gate-open), start anyway
const SEEN_KEY = "zest-hero-entered"; // Hero.astro's inline script reads it too

// sessionStorage can throw (some privacy modes); then the entrance just counts as not seen.
const seen = () => {
  try {
    return sessionStorage.getItem(SEEN_KEY) !== null;
  } catch {
    return false;
  }
};
const markSeen = () => {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {}
};

let controller: AbortController | undefined;
let undo: (() => void) | undefined;

export function initHeroMotion(): void {
  const hero = document.querySelector<HTMLElement>(".hero");
  const armed = hero?.dataset.motion !== undefined; // read before undo, which clears it
  controller?.abort();
  undo?.();
  undo = undefined;
  if (!hero || !armed) return;
  // Every way out of the entrance comes through here; it also lets the nav bar in (nav.css).
  const reveal = () => {
    delete hero.dataset.motion;
    delete document.documentElement.dataset.heroEntering;
  };
  const copy = hero.querySelector<HTMLElement>(".hero-copy");
  const slot = hero.querySelector<HTMLElement>(".hero-card");
  const card = slot?.querySelector<HTMLElement>(".char-card");
  const inner = card?.querySelector<HTMLElement>(".cc-inner");
  if (!copy || !slot || !card || !inner) return void reveal();

  const state = {
    reduced: motionLevel() !== "full",
    introOn: document.documentElement.dataset.intro === "on",
    wide: matchMedia("(min-width: 1024px)").matches,
    seen: seen(),
  };
  const { mode, waitForGate, durationMs: fullMs } = heroEntrance(state);
  if (mode === "none") return void reveal();
  const at = slot.getBoundingClientRect();
  if (at.bottom <= 0 || at.top >= innerHeight) return void reveal();

  controller = new AbortController();
  // hero.css hides the card (and on wide screens the copy) until the timeline takes them over.
  hero.dataset.motion = mode; // the inline script guessed the same mode; set it in case the width changed
  card.dataset.entering = "";
  let tl: Timeline | undefined;
  let layers: HTMLElement[] = [];
  let fallback = 0;
  // The entrance's layers, made by predraw(). They go first in the slot (the sigil at the bottom,
  // then the glow, the burst and the ring), so the card paints over them; inside the slot, so they
  // travel with it.
  let ring!: HTMLElement, energy!: HTMLElement, glow!: HTMLElement, sigil!: HTMLElement, sweep!: HTMLElement;
  const edge = card.querySelectorAll<HTMLElement>(".cc-glow");
  const layer = (className: string, template?: string) => {
    const el = document.createElement("div");
    el.className = className;
    el.setAttribute("aria-hidden", "true");
    const art = template && slot.querySelector<HTMLTemplateElement>(`template.${template}`);
    if (art) el.append(art.content.cloneNode(true));
    layers.push(el);
    return el;
  };
  // A cold browser's first draw of the card and these layers took 0.5-0.9s, and it landed on the
  // entrance's first frames. predraw() makes the layers and draws everything invisibly (opacity
  // 0.001, hero.css), the card's back too (shown through the front: otherwise it is drawn only once
  // it faces the guest, mid-spin), at a quiet moment before the entrance starts.
  const predraw = () => {
    if (layers.length) return;
    ring = layer("hero-ring");
    energy = layer("hero-burst", "hero-burst-art");
    glow = layer("hero-summon");
    sigil = layer("hero-sigil", "hero-sigil-art");
    slot.prepend(sigil, glow, energy, ring);
    // The foil glare: a band of the card's foil sweeps across the face as it locks forward.
    sweep = layer("cc-sweep");
    card.querySelector(".cc-front .cc-foil")?.after(sweep);
    card.dataset.predraw = "";
  };
  let predrawTimer = 0;
  const finish = () => {
    clearTimeout(fallback);
    clearTimeout(predrawTimer);
    tl?.revert(); // clears every inline style it wrote, so everything rests where the CSS puts it
    tl = undefined;
    layers.forEach((l) => l.remove());
    layers = [];
    reveal();
    delete card.dataset.entering;
    delete card.dataset.predraw;
  };
  undo = finish;

  const start = ({ skipped = false, motion = true }: { skipped?: boolean; motion?: boolean } = {}) => {
    clearTimeout(fallback);
    if (tl) return; // the gate's event and the fallback start it once between them
    clearTimeout(predrawTimer);
    markSeen(); // now, not at the end, so leaving mid-entrance doesn't replay it
    // The guest lowered the motion level during the gate (its phone switch): the card rests in place.
    if (!motion || motionLevel() !== "full") return finish();
    predraw(); // a no-op unless the gate ended before its quiet moment came
    delete card.dataset.predraw; // the back hides its backface again, for the spin
    // A skipped gate never showed the zoom the full entrance comes out of: play the short one.
    const durationMs = skipped ? heroEntrance({ ...state, introOn: false }).durationMs : fullMs;
    const glide = mode === "drop-glide";
    // FLIP: from the slot's settled box, the offset that puts it at the viewport's center.
    const r = slot.getBoundingClientRect();
    const x = glide ? innerWidth / 2 - (r.left + r.width / 2) : 0;
    const y = glide ? innerHeight / 2 - (r.top + r.height / 2) : 0;
    const drop = glide ? durationMs * DROP_SHARE : durationMs;
    const turns = drop > 500 ? 2 : 1; // the short entrance turns once, so its faces never strobe
    const sweepMs = Math.min(500, drop * 0.8);
    const burstAt = drop * BURST_SHARE;
    const end = glide ? durationMs : drop * 1.6; // when the glow has faded
    const ringMs = Math.min(700, drop); // the short entrance's rings stay inside it
    const burstMs = Math.min(480, drop * 0.7);
    tl = createTimeline({ onComplete: finish })
      .add(slot, { x: [x, x], y: [y - HIGH_PX, y], scale: [START_SCALE, 1], duration: drop, ease: "out(3)" }, 0)
      .add(slot, { opacity: [0, 1], duration: drop * 0.4, ease: "out(2)" }, 0)
      // perspective(1200px), as in card-spin.ts, so the turn has depth.
      .add(inner, { perspective: ["1200px", "1200px"], rotateY: [turns * 360, 0], duration: drop, ease: "out(2)" }, 0)
      // The light the card comes out of: it blooms through the drop, fullest as the card lands.
      .add(glow, { scale: [0.4, 1], opacity: [0, 0.8], duration: drop, ease: "out(2)" }, 0)
      // The sigil turns against the spin the whole way, grows in, flares at the burst, then dissolves.
      .add(sigil, { rotate: [-140, 25], duration: end, ease: "out(2)" }, 0)
      .add(sigil, { scale: [0.6, 1], opacity: [0, 0.55], duration: burstAt, ease: "out(3)" }, 0)
      .add(sigil, { scale: [1, 1.25], opacity: [{ to: 0.75, duration: 80 }, { to: 0, duration: end - burstAt - 80 }], duration: end - burstAt, ease: "out(2)" }, burstAt)
      // The card's own edge flashes just ahead of the ring.
      .add(edge, { opacity: [{ to: 0.65, duration: 90 }, { to: 0, duration: 520 }], ease: "out(2)" }, burstAt - 30)
      .add(sweep, { x: ["-100%", "100%"], opacity: [{ to: 1, duration: sweepMs * 0.3 }, { to: 0, duration: sweepMs * 0.7 }], duration: sweepMs, ease: "inOut(2)" }, burstAt + 60);
    // The energy burst, the moment's star: gold rays flung out from behind the card with the ring, gone fast.
    tl.add(energy, { scale: [0.25, 1], rotate: [-6, 4], opacity: [{ to: 1, duration: 50 }, { to: 1, duration: 60 }, { to: 0, duration: burstMs - 110 }], duration: burstMs, ease: "out(4)" }, burstAt);
    tl.add(ring, { scale: [0.38, 1], opacity: [{ to: 0.7, duration: 60 }, { to: 0, duration: ringMs - 60 }], duration: ringMs, ease: "out(3)" }, burstAt);
    if (glide) {
      const glideAt = drop + durationMs * HOLD_SHARE;
      const glideMs = durationMs * (1 - DROP_SHARE - HOLD_SHARE);
      // The headline, bio and actions rise in one after another as the card docks, all inside the glide.
      const lines = [...copy.children] as HTMLElement[];
      const step = Math.min(70, glideMs / 6);
      tl.add(slot, { x: [x, 0], y: [y, 0], duration: glideMs, ease: "inOut(3)" }, glideAt)
        .add(lines, { opacity: [0, 1], y: [24, 0], duration: glideMs - step * (lines.length - 1), delay: stagger(step), ease: "out(3)" }, glideAt)
        .add(glow, { scale: [1, 1.2], opacity: [1, 0], duration: glideMs, ease: "out(2)" }, glideAt);
    } else {
      tl.add(glow, { scale: [1, 1.2], opacity: [1, 0], duration: drop * 0.6, ease: "out(2)" }, drop);
    }
  };

  if (waitForGate) {
    document.addEventListener("zest:gate-done", (e) => start((e as CustomEvent).detail), { once: true, signal: controller.signal });
    document.addEventListener(
      "zest:gate-open",
      () => {
        clearTimeout(fallback);
        // The quiet moment: the popup has switched on and typed its question, and the guest reads.
        // Once they act (Yes runs the gate's own heavy frames), it waits for the entrance instead.
        predrawTimer = window.setTimeout(predraw, PREDRAW_AFTER_GATE_MS);
        const act = () => clearTimeout(predrawTimer);
        for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, act, { once: true, capture: true, signal: controller?.signal });
      },
      { once: true, signal: controller.signal },
    );
    // No gate ever showed (its script never ran): the short entrance, as after a skip.
    fallback = window.setTimeout(() => start({ skipped: true }), GATE_FALLBACK_MS);
  } else {
    // No gate: predraw now, and the motion waits for it to reach the screen (two smooth frames in a
    // row, at most 1s), so a cold browser's slow first draw stalls the hidden card, not its spin.
    predraw();
    const { signal } = controller;
    const t0 = performance.now();
    let last = 0;
    let calm = 0;
    const settle = (now: number) => {
      if (signal.aborted) return;
      calm = last && now - last < 25 ? calm + 1 : 0;
      last = now;
      if (calm >= 2 || now - t0 > 1000) start();
      else requestAnimationFrame(settle);
    };
    requestAnimationFrame(settle);
  }
}
