// Grab-and-spin for the character card: drag sideways to turn it on its vertical axis, let go and
// it carries on at the throw's speed, then lands on whichever face is nearest, front or back, and
// stays there. A click or tap flips it over. A spin of two turns or more always lands face up, and the
// Player is dizzy for a moment: from the last quarter turn of the landing, the portrait turns into the
// user's dizzy loop and the card sways.
// - It floats while it spins: lifts, grows a little and bobs, higher the faster it turns, and sinks
//   back as it slows. Each spin leans at its own random angle, so no two throws look the same.
// - It glows while it spins, and the glow climbs with the turns: a frost glow first, then a white-hot
//   core from the second turn on. The glow is the card's own shape and size, so the light comes off
//   the card's edge; the turns change only its brightness.
// - Every second turn, still turning, lightning in the gate intro's style (dark core, bright outline,
//   real glow, double strike) strikes out from behind it in two volleys (glow is allowed for events). Turns count across re-grabs until the card rests, so a
//   card caught while it floats down still strikes on its next two turns.
// Motion level (settings.ts): Full has it all; Reduced keeps the spin, glow and flip but drops the
// float, lightning and dizzy loop; Off and no JS have none of it. Touch keeps vertical scrolling
// (touch-action: pan-y).
//
// Smoothness (/impeccable optimize): one transform write per frame, the throw leaves the hand at the
// drag's own speed, and everything that changes during a spin is a transform or an opacity on a layer
// made ahead of time, so a spin never repaints the card or a blur.
import { animate } from "animejs";
import { rng, strikePath, toPath } from "../lib/lightning";
import { motionLevel } from "./settings";

const DEG_PER_PX = 0.5;
const START_PX = 6; // a smaller move is a click or a text selection, not a grab
const BURST_TURNS = 2;
const EASE_POWER = 3; // the throw's "out(3)" ease starts at 3× its average speed
const LIFT_PX = 26;
const DIZZY_MS = 3000; // one loop of the dizzy animation

let controller: AbortController | undefined;
let cleanups: (() => void)[] = [];

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function initCardSpin(): void {
  controller?.abort();
  for (const undo of cleanups) undo();
  cleanups = [];
  controller = new AbortController();
  if (motionLevel() === "off") return;
  const { signal } = controller;
  const full = motionLevel() === "full";

  for (const card of document.querySelectorAll<HTMLElement>(".char-card")) {
    const inner = card.querySelector<HTMLElement>(".cc-inner");
    const [glow, hot] = card.querySelectorAll<HTMLElement>(".cc-glow");
    if (!inner || !glow || !hot) continue;
    card.dataset.spin = "";

    const state = { angle: 0 };
    let throwAnim: ReturnType<typeof animate> | undefined;
    let active = false; // from the grab until the card has landed and settled
    let dragging = false;
    let pointerId = -1;
    let downX = 0;
    let grabAngle = 0;
    let originAngle = 0; // where this spin began, for counting turns
    let nextBurst = BURST_TURNS; // the turn count that sets off the next lightning
    let lastX = 0;
    let lastT = 0;
    let velocity = 0; // degrees per ms, from the drag
    let frameRequest = 0;
    let prevAngle = 0;
    let prevT = 0;
    let shine = 0; // the glow's smoothed strength, 0 to 1
    let air = 0; // how high the card floats, 0 to 1
    let flashAt = -Infinity; // the last burst's time
    let leanX = 0; // this spin's random lean, in degrees at full float
    let leanZ = 0;
    let size: [number, number] = [0, 0]; // the card's width and height, read when a spin begins
    let dizzyAt = NaN; // a big spin's face-up landing angle; the dizzy loop starts as it nears it
    const dizzy = createDizzy(card);

    /** Rest on whichever face it landed on: the front (0°) or the back (180°). */
    const finish = () => {
      active = false;
      delete card.dataset.spinning;
      const back = Math.round(state.angle / 180) % 2 !== 0;
      state.angle = back ? 180 : 0;
      shine = air = 0;
      if (back) {
        card.dataset.flipped = "";
        inner.style.transform = "perspective(1200px) rotateY(180deg)";
      } else {
        delete card.dataset.flipped;
        inner.style.removeProperty("transform");
      }
      for (const g of [glow, hot]) g.style.removeProperty("opacity");
    };

    /** Draws angle, float, lean and glow; runs at most once per frame. */
    const frame = () => {
      frameRequest = 0;
      if (!active) return;
      const now = performance.now();
      const dt = Math.max(1, now - prevT);
      const speed = Math.abs(state.angle - prevAngle) / dt;
      prevAngle = state.angle;
      prevT = now;
      const turns = Math.abs(state.angle - originAngle) / 360;
      const spinning = clamp01(speed / 1.2);

      // Float: a held card lifts a little; a fast one rises to full height. It rises quickly and
      // sinks slowly, so it drifts down as a throw slows.
      const airTarget = !full ? 0 : dragging ? Math.max(0.4, spinning) : spinning;
      air += (airTarget - air) * (airTarget > air ? 0.14 : 0.07);
      const bob = Math.sin(now / 170) * 3 * air;
      inner.style.transform =
        `perspective(1200px) translateY(${(-LIFT_PX * air + bob).toFixed(2)}px) scale(${(1 + 0.05 * air).toFixed(4)}) ` +
        `rotateZ(${(leanZ * air).toFixed(2)}deg) rotateX(${(leanX * air).toFixed(2)}deg) rotateY(${state.angle}deg)`;

      // Glow climbs with the turns: frost from the start, the white-hot tier from the second turn.
      // The burst's flash fades out over 700ms on top.
      shine += (spinning - shine) * 0.25;
      const flash = Math.max(0, 1 - (now - flashAt) / 700);
      const tier = Math.min(turns, 4);
      glow.style.opacity = String(Math.max(clamp01(shine * (0.5 + 0.17 * tier)), flash));
      hot.style.opacity = String(Math.max(shine * clamp01((turns - 1) / 2), flash));

      // At most one burst per 700ms, so a fast throw never flashes more than three times a second
      // (WCAG 2.3.1); a turn mark passed inside that gap is skipped.
      if (full && turns >= nextBurst) {
        nextBurst += BURST_TURNS;
        if (now - flashAt >= 700) {
          flashAt = now;
          burst(card, size, -LIFT_PX * air);
        }
      }

      // Dizzy from the last quarter turn on, once the front faces you for good, not after it rests.
      if (Math.abs(dizzyAt - state.angle) < 90) {
        dizzyAt = NaN;
        dizzy.show();
      }

      if (throwAnim) return; // the throw drives the next frame
      // Held, or landed but still floating down: keep drawing until it rests.
      if (dragging || air > 0.004 || flash > 0) schedule();
      else finish();
    };
    const schedule = () => {
      frameRequest ||= requestAnimationFrame(frame);
    };

    /** Takes hold of the card: stops a throw where it is; a fresh spin gets its own count and lean. */
    const begin = () => {
      dizzy.stop();
      dizzyAt = NaN;
      if (throwAnim) {
        throwAnim.pause();
        throwAnim = undefined;
      }
      if (!active) {
        size = [card.offsetWidth, card.offsetHeight]; // read here, never inside a frame that writes
        originAngle = prevAngle = state.angle;
        nextBurst = BURST_TURNS;
        leanX = (Math.random() * 2 - 1) * 9;
        leanZ = (Math.random() * 2 - 1) * 5;
        prevT = performance.now();
      }
      active = true;
      card.dataset.spinning = "";
    };

    const spinTo = (target: number, duration: number) => {
      throwAnim = animate(state, {
        angle: target,
        duration,
        ease: `out(${EASE_POWER})`,
        onUpdate: frame,
        onComplete: () => {
          throwAnim = undefined;
          schedule(); // float down, then finish
        },
      });
    };

    // The dizzy loop downloads on the first hover or touch, never with the page.
    if (full) card.addEventListener("pointerenter", dizzy.load, { signal });
    card.addEventListener(
      "pointerdown",
      (e) => {
        if (full) dizzy.load();
        // The entrance (hero-motion.ts) owns the card until it lands.
        if (e.button !== 0 || card.dataset.entering !== undefined) return;
        pointerId = e.pointerId;
        downX = lastX = e.clientX;
        lastT = e.timeStamp;
        velocity = 0;
      },
      { signal },
    );

    card.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerId !== pointerId) return;
        if (!dragging) {
          if (Math.abs(e.clientX - downX) < START_PX) return;
          dragging = true;
          card.setPointerCapture(e.pointerId);
          getSelection()?.removeAllRanges();
          // Grabbing a card mid-throw or mid-landing takes it from where it is; its turns keep counting.
          begin();
          grabAngle = prevAngle = state.angle;
          downX = e.clientX;
        }
        state.angle = grabAngle + (e.clientX - downX) * DEG_PER_PX;
        const dt = e.timeStamp - lastT;
        if (dt > 0) velocity = 0.75 * (((e.clientX - lastX) * DEG_PER_PX) / dt) + 0.25 * velocity;
        lastX = e.clientX;
        lastT = e.timeStamp;
        schedule();
      },
      { signal },
    );

    const release = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      pointerId = -1;
      if (!dragging) {
        // A click or tap without a drag flips the card over (not while a throw is still turning it).
        if (e.type === "pointerup" && !throwAnim) {
          begin();
          spinTo(Math.round(state.angle / 180) * 180 + 180, 650);
        }
        return;
      }
      dragging = false;
      // A pause before letting go means no throw: the card just settles. It lands on whichever face
      // is nearest, front or back.
      const v = e.timeStamp - lastT > 80 ? 0 : velocity;
      const reach = state.angle + v * 900;
      let target = Math.round(reach / 180) * 180;
      // A spin of two turns or more lands face up, so the dizzy Player is seen.
      if (Math.abs(target - originAngle) >= BURST_TURNS * 360) target = Math.round(reach / 360) * 360;
      if (full && Math.abs(target - originAngle) >= BURST_TURNS * 360) dizzyAt = target;
      const distance = Math.abs(target - state.angle);
      // The ease starts at EASE_POWER × distance / duration, so this duration makes the throw leave
      // the hand at the drag's own speed. A slow or backward throw just settles.
      const sameWay = Math.sign(target - state.angle) === Math.sign(v);
      const duration = sameWay && Math.abs(v) > 0.05 ? (EASE_POWER * distance) / Math.abs(v) : 450;
      spinTo(target, Math.min(3200, Math.max(380, duration)));
    };
    card.addEventListener("pointerup", release, { signal });
    card.addEventListener("pointercancel", release, { signal });

    cleanups.push(() => {
      throwAnim?.pause();
      cancelAnimationFrame(frameRequest);
      delete card.dataset.spin;
      dizzy.stop();
      state.angle = 0; // a new page starts face up
      finish();
    });
  }
}

/** The dizzy Player: the user's dizzy loop (a transparent animated WebP) over the portrait for one
    loop while the card sways. Fetched once as a blob; each showing gets a fresh object URL, so the
    animation always starts from its first frame. Skipped if it hasn't downloaded yet. */
function createDizzy(card: HTMLElement) {
  const src = card.dataset.dizzySrc;
  const art = card.querySelector(".cc-art");
  let blob: Blob | undefined;
  let loading = false;
  let img: HTMLImageElement | undefined;
  let timer = 0;

  const load = () => {
    if (loading || !src) return;
    loading = true;
    fetch(src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => (blob = b))
      .catch(() => (loading = false)); // try again on the next hover
  };

  const stop = () => {
    clearTimeout(timer);
    delete card.dataset.dizzy;
    const old = img;
    img = undefined;
    if (old) setTimeout(() => (old.remove(), URL.revokeObjectURL(old.src)), 300); // after the fade
  };

  const show = () => {
    if (!blob || !art) return;
    stop();
    const el = new Image();
    el.className = "cc-dizzy";
    el.alt = "";
    el.setAttribute("aria-hidden", "true");
    el.src = URL.createObjectURL(blob);
    art.append(el);
    img = el;
    // Fade in only once the first frame is decoded, so the swap never flashes empty.
    el.decode()
      .catch(() => undefined)
      .then(() => {
        if (img !== el) return;
        card.dataset.dizzy = "";
        timer = window.setTimeout(stop, DIZZY_MS);
      });
  };

  return { load, show, stop };
}

/** Two volleys of lightning in the card's colors, striking out from behind it. Both are built in
    this one frame; the second just starts its CSS animation 110ms later. */
function burst(card: HTMLElement, [w, h]: [number, number], liftPx: number): void {
  const seed = Date.now();
  card.prepend(volley(w, h, liftPx, 10, 0, seed), volley(w, h, liftPx, 7, 110, seed + 1));
}

/** One volley in the gate intro's style: natural forked bolts (midpoint splitting), each a dark core
    inside a bright outline with a real glow, double-striking (hit, dip, hit again, die out).
    Smoothness: the volley is drawn once as one layer; it shoots out by scaling up from the card's
    center and strikes by fading, both GPU-only, so nothing repaints during the strike. */
function volley(w: number, h: number, liftPx: number, count: number, delayMs: number, seed: number): SVGSVGElement {
  const hw = w / 2;
  const hh = h / 2;
  const rand = rng(seed);

  let d = "";
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.2 + rand() * 0.6) / count) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // From inside the card (hidden behind it while it faces you) out well past its edge.
    const edge = 1 / Math.max(Math.abs(cos) / hw, Math.abs(sin) / hh);
    const from = edge * 0.5;
    const to = edge + 90 + rand() * 160;
    const len = to - from;
    const main = strikePath(rand, [cos * from, sin * from], [cos * to, sin * to], len * 0.4, 5);
    d += toPath(main);
    // Two forks leave from points along the main bolt, angled off its direction.
    for (let f = 0; f < 2; f++) {
      const [fx, fy] = main[Math.floor(main.length * (0.35 + rand() * 0.4))];
      const ang = a + (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.45);
      const flen = len * (0.3 + rand() * 0.25);
      d += toPath(strikePath(rand, [fx, fy], [fx + Math.cos(ang) * flen, fy + Math.sin(ang) * flen], flen * 0.45, 4));
    }
  }

  const ns = "http://www.w3.org/2000/svg";
  const svgEl = document.createElementNS(ns, "svg");
  svgEl.setAttribute("class", "cc-burst");
  svgEl.setAttribute("aria-hidden", "true");
  svgEl.setAttribute("viewBox", `${-hw} ${-hh} ${w} ${h}`);
  svgEl.style.translate = `0 ${liftPx.toFixed(1)}px`; // centered on the floating card
  svgEl.style.animationDelay = `${delayMs}ms`;
  // Three strokes of one path holding every bolt: a wide aura, the bright outline, the dark core on top.
  for (const cls of ["cc-burst-aura", "cc-burst-edge", "cc-burst-core"]) {
    const p = document.createElementNS(ns, "path");
    p.setAttribute("class", cls);
    p.setAttribute("d", d);
    svgEl.append(p);
  }
  svgEl.addEventListener("animationend", (e) => e.animationName === "cc-strike" && svgEl.remove());
  return svgEl;
}
