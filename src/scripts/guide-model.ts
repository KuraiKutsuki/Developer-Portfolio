// Yuzu's live model in the Quests section (Motion Full only; on phones, the floating bust at the bottom). Her still (QuestsSection.astro) is the
// guide until this loads and whenever it can't: at Reduced and Off nothing heavy loads at all. Once the section
// is on screen and the browser is idle, Live2D's Cubism Core (their hosted script, never bundled), PixiJS 8 and
// the engine load on demand, and her canvas fades in over the still. She follows the pointer, moves her mouth
// while a line types (`yuzu:say`), and a click on her face, head or body goes out as `yuzu:hit`. Each line comes
// with a gesture (MOTIONS), and between lines she moves a little on her own. A line with a voice clip plays it
// (lip-synced) once Sound is on and the guest has clicked or pressed a key on the page.
import type { Application } from "pixi.js";
import type { Live2DModel } from "untitled-pixi-live2d-engine/cubism";
import { CUBISM_CORE_URL, GUIDE_BASE, GUIDE_MODEL } from "../data/guide";
import { bustRoom, frame, guideAsset, MOTIONS, pickMotion, seenAlpha, whenIdle } from "../lib/guide";
import { announce, type YuzuSay } from "./guide-lines";
import { motionLevel } from "./settings";

/** The top 40% of her height fills her box (head to hips), lifted past the empty canvas above her hair. */
const SHOWN = 0.4;
const PHONE_SHOWN = 0.21; // phones: head to chest, the floating bust her still shows (quests.css)
const HEADROOM = 0.05; // the share of her model canvas above her hair
const FADE_MS = 300;
const AMBIENT_MS = [12_000, 20_000]; // the quiet between her own small movements
const BUST = 0.3; // in a dossier, the top 30% of her height: head to chest
const BUST_DELAY_MS = 1000; // most of a dossier's opening (flap, then papers) plays first
const BUST_MAX_REM = 26; // her dossier box takes the free room beside the envelope, up to this wide
// Her summoning into and out of a dossier: the section's wait (quests.css qs-draw, 900ms) made quicker, and
// its reverse, which fits well inside a dossier's ~900ms put-away so her summoning back plays as it closes.
const DRAW_MS = 500;
const SWAP_MS = 180; // her live model and her outline cross-fade
const DRAW_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const UNDRAW_MS = 300;
const UNDRAW_EASE = "cubic-bezier(0.7, 0, 0.84, 0)";
// In a dossier, her outline (dossier.css .ds-outline: 55/30 of the box tall, lifted 8%) shows down to 8% + 30/55.
const BUST_BOTTOM = "63%";
// After the page (or the gate intro): the hero's entrance (1400ms, hero-entrance.ts) and then the nav's slide-in
// (320ms, nav.css) have ended, so her one-time load (about one 370ms frame at 4x CPU) lands on a still hero.
const SETTLE_MS = 1800;
const SLOW_MS = 10_000; // her files still not in by then (a slow or hanging host): she stays a still
const DESKTOP = "(min-width: 64rem)";
// Her face for taps: her cheek, eye, nose and mouth parts (the model's cdi3 names them 頬, 目玉, 目, 鼻, 口).
const FACE_PARTS = ["Part01Hoho001", "Part01EyeBall001", "Part01Eye001", "Part01Nose001", "Part01Mouth001"];

/** The parts of Cubism's core model this script touches (the engine types it loosely). */
type CoreModel = {
  getModel(): { parameters: { ids: string[] }; parts: { ids: string[] }; drawables: { parentPartIndices: ArrayLike<number> } };
  setParameterValueByIndex(index: number, value: number): void;
};

let core: Promise<void> | undefined;
/** Injects Live2D's hosted Cubism Core once per visit; a failed load can be tried again. */
function loadCore(): Promise<void> {
  if ("Live2DCubismCore" in window) return Promise.resolve();
  core ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CUBISM_CORE_URL;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      core = undefined;
      reject(new Error("Cubism Core did not load"));
    };
    document.head.append(script);
  });
  return core;
}

/** Resolves once her outline has drawn (quests.css's qs-draw), or as soon as the section is off screen: there the
    draw is paused and no one would see her wait, so she arrives at once. */
function outlineDrawn(section: HTMLElement, still: HTMLElement): Promise<void> {
  const draw = still.getAnimations().find((a) => (a as CSSAnimation).animationName === "qs-draw");
  if (!draw || !section.hasAttribute("data-guide-view")) return Promise.resolve();
  return new Promise((done) => {
    const left = new MutationObserver(() => !section.hasAttribute("data-guide-view") && finish());
    const finish = () => (left.disconnect(), done());
    left.observe(section, { attributes: true, attributeFilter: ["data-guide-view"] });
    draw.finished.then(finish, finish); // cancelled when data-guide changes (an unload): go on, `cancelled` stops her
  });
}

let pluginAdded = false;
let teardown: (() => void) | undefined;

export function initGuideModel(): void {
  teardown?.();
  teardown = undefined;

  const section = document.querySelector<HTMLElement>(".qs");
  const host = section?.querySelector<HTMLElement>(".qs-host");
  const still = host?.querySelector<HTMLImageElement>(".qs-still");
  const bubble = section?.querySelector<HTMLElement>(".qs-bubble");
  if (!section || !host || !still) return;

  // If her still fails (the assets site is down), the hero portrait stands in, at every level.
  const fallBack = () => {
    const portrait = still.dataset.fallback;
    if (!portrait || still.hasAttribute("data-fallen")) return;
    still.setAttribute("data-fallen", ""); // quests.css sizes the portrait, a wider bust, to fit her box
    still.src = portrait;
  };
  still.addEventListener("error", fallBack);
  if (still.complete && still.currentSrc && !still.naturalWidth) fallBack();

  // "desk" or "phone" at Full, else "". Crossing the desktop width reloads her for the other layout.
  const live = () => (motionLevel() !== "full" ? "" : matchMedia(DESKTOP).matches ? "desk" : "phone");
  let wasLive = live();
  let stop: (() => void) | undefined; // undoes a load, finished or not

  // While she loads at Full, the wait shows in her column (quests.css): data-guide goes "loading" (her counter
  // and bell), "summoning" (her files are coming in), "arriving" (her canvas fades in). Once she is in, the
  // bubble appears and her lines start. If she can't load, the still and the bubble come back.
  const reveal = () => {
    if (!section.dataset.guide) return;
    delete section.dataset.guide;
    document.dispatchEvent(new CustomEvent("yuzu:ready"));
  };

  /** Loads her and keeps her running. Each resource joins `undo` once it exists, and every await checks
      whether the visit moved on meanwhile, so each is destroyed exactly once. */
  async function load() {
    const phone = wasLive === "phone";
    const home = phone ? PHONE_SHOWN : SHOWN; // her framing in the section
    let cancelled = false;
    const undo: (() => void)[] = [];
    // This load's own undo: `stop` moves on to a newer load, so a late failure here never touches that one.
    const undoAll = () => {
      cancelled = true;
      // Newest first; one failing step never leaves the rest undone.
      for (const fn of undo.splice(0).reverse()) {
        try {
          fn();
        } catch (err) {
          console.warn("Yuzu cleanup:", err);
        }
      }
    };
    stop = undoAll;
    const slow = window.setTimeout(() => {
      console.warn("Yuzu stays a still: her files took too long");
      undoAll();
      reveal();
    }, SLOW_MS);
    undo.push(() => clearTimeout(slow));

    try {
      section!.dataset.guide = "summoning";
      await loadCore();
      const PIXI = await import("pixi.js");
      const { Live2DModel: Model, Live2DPlugin, MotionPreloadStrategy, MotionPriority } = await import("untitled-pixi-live2d-engine/cubism");
      if (cancelled) return;
      if (!pluginAdded) PIXI.extensions.add(Live2DPlugin);
      pluginAdded = true;

      // Her stage: her column's box, widened on both sides (quests.css) so her arms are never cut off when she
      // moves. It may cross the cards, so it takes no pointer events; clicks on her are tested below.
      const stage = document.createElement("div");
      stage.className = "qs-stage";
      host!.after(stage);
      undo.push(() => stage.remove());

      const a: Application = new PIXI.Application();
      await a.init({ backgroundAlpha: 0, resizeTo: stage, preference: "webgl", antialias: true, autoDensity: true, resolution: Math.min(devicePixelRatio, 2) });
      const destroyApp = () => a.destroy({ removeView: true }, { children: true, texture: true, textureSource: true });
      if (cancelled) return destroyApp();
      undo.push(destroyApp);

      const m: Live2DModel = await Model.from(GUIDE_MODEL, {
        autoFocus: false,
        autoHitTest: false,
        ticker: a.ticker,
        crossOrigin: "anonymous",
        textureOptions: { lod: "single-auto" },
        motionPreload: MotionPreloadStrategy.ALL, // every gesture loads with her, never on its first moment
      });
      if (cancelled) return m.destroy();
      clearTimeout(slow); // her files are in; the rest is quick
      a.stage.addChild(m);
      // Before the app: destroying the app first kills its ticker, which the model then fails to leave.
      undo.push(() => m.destroy());
      // Dev only, for browser checks of her motions; the production build drops it.
      if (import.meta.env.DEV) {
        Object.assign(window, { __yuzu: m });
        undo.push(() => Object.assign(window, { __yuzu: undefined }));
      }

      // A fast load waits for her outline to finish drawing, so her fade-in never cuts it off.
      await outlineDrawn(section!, still!);
      if (cancelled) return;

      const canvas = a.canvas;
      canvas.classList.add("qs-canvas");
      canvas.setAttribute("aria-hidden", "true");
      stage.append(canvas);
      undo.push(() => still!.style.removeProperty("visibility"));

      let box: HTMLElement = stage; // where she's drawn: her stage, or her bust's box in a dossier
      let shown = home;
      /** Her scale and top-left corner when framed in `el` at `share`, in el's own pixels. */
      const placeIn = (el: HTMLElement, share: number) => {
        const { originalWidth: w, originalHeight: h } = m.internalModel;
        const f = frame(el.clientWidth, el.clientHeight, w, h, share);
        return { scale: f.scale, x: f.x, y: f.y - HEADROOM * h * f.scale };
      };
      const fit = () => {
        const p = placeIn(box, shown);
        m.scale.set(p.scale);
        m.position.set(p.x, p.y);
      };
      fit();
      a.renderer.on("resize", fit);

      // She fades in over her outline; then her bubble, and her lines begin.
      section!.dataset.guide = "arriving";
      canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: "ease-out" }).finished.then(
        () => {
          if (cancelled) return;
          still!.style.visibility = "hidden"; // her moving arms never uncover it
          bubble?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: "ease-out" });
          reveal();
        },
        () => {},
      );

      // Gaze (desktop): she follows the pointer anywhere on the page and looks ahead again when it leaves the
      // window. Phones have no pointer to follow, so she looks ahead.
      if (!phone) {
        const ahead = () => m.focus(m.x + m.width / 2, m.y + m.height / 2);
        const onMove = (e: PointerEvent) => {
          const r = canvas.getBoundingClientRect();
          m.focus(e.clientX - r.left, e.clientY - r.top);
        };
        const onOut = (e: MouseEvent) => !e.relatedTarget && ahead();
        addEventListener("pointermove", onMove, { passive: true });
        document.addEventListener("mouseout", onOut);
        undo.push(() => {
          removeEventListener("pointermove", onMove);
          document.removeEventListener("mouseout", onOut);
        });
      }

      // Mouth: moves while a line types. Cubism 5 takes parameter handles, not names, so it goes by index.
      const coreModel = m.internalModel.coreModel as unknown as CoreModel;
      const mouth = coreModel.getModel().parameters.ids.indexOf("ParamMouthOpenY");
      let talkUntil = 0;

      // Gestures: FORCE cuts off whatever she is doing, so gestures never stack. Idle lines and her own
      // movements play at NORMAL, which can't cut off a FORCE one (her welcome included). When a gesture
      // ends, the engine goes back to her Idle group by itself.
      const recent: number[] = []; // the last three, so a moment doesn't repeat the same gesture
      const gesture = (list: number[], force: boolean) => {
        const i = pickMotion(list, recent);
        recent.unshift(i);
        recent.length = Math.min(recent.length, 3);
        // Her motion files are all flagged to loop; once each, then back to Idle.
        void m.motion("Gesture", i, force ? MotionPriority.FORCE : MotionPriority.NORMAL, { loop: false });
      };
      let ambient = 0;
      const armAmbient = () => {
        clearTimeout(ambient);
        const [min, max] = AMBIENT_MS;
        ambient = window.setTimeout(() => {
          const resting = m.internalModel.motionManager.state.currentPriority <= MotionPriority.IDLE;
          if (a.ticker.started && resting) gesture(MOTIONS.ambient, false);
          armAmbient();
        }, min + Math.random() * (max - min));
      };
      armAmbient();
      undo.push(() => clearTimeout(ambient));

      // Voice: a clip plays only with Sound on and after the guest's first click or key press (browsers block
      // sound before that anyway). The engine refuses a clip while another plays, and a FORCE gesture cuts a
      // playing one off, so every line first hushes the last, then gestures, then speaks. Clips start in turn,
      // and one that finishes loading after a newer line has come is stopped.
      let voiceTurn = 0;
      let voiceQueue: Promise<unknown> = Promise.resolve();
      const soundOn = () => document.documentElement.dataset.sound === "on";
      // A clip blocks her Idle from starting, and the engine keeps that refused start reserved, so Idle would
      // never come back: once a clip ends or is stopped, the stale reservation goes.
      // Held here: destroying her clears the model's own reference, while a clip may still be loading.
      const voiceOut = m.internalModel.motionManager;
      const freeIdle = () => voiceOut.state.setReservedIdle(undefined, undefined);
      const hush = () => {
        voiceTurn++;
        if (!voiceOut.currentAudio) return;
        voiceOut.stopSpeaking();
        freeIdle();
      };
      const speak = (path: string) => {
        const turn = voiceTurn;
        voiceQueue = voiceQueue
          .then(async () => {
            if (turn !== voiceTurn) return;
            await m.speak(guideAsset(GUIDE_BASE, path), { onFinish: freeIdle, onError: (err) => console.warn("Yuzu's voice:", err) });
            if (turn === voiceTurn) return;
            // A newer line came, or she unloaded, while this clip loaded: stop it (without bumping the turn a
            // newer clip waits on).
            voiceOut.stopSpeaking();
            freeIdle();
          })
          .catch((err) => console.warn("Yuzu's voice:", err));
      };
      const onSound = () => soundOn() || hush();
      document.addEventListener("zest:settings", onSound);
      undo.push(() => {
        document.removeEventListener("zest:settings", onSound);
        hush();
      });

      const onSay = (e: Event) => {
        const { ms, moment, voice } = (e as CustomEvent<YuzuSay>).detail;
        hush();
        const voiced = !!voice && soundOn() && a.ticker.started && (navigator.userActivation?.hasBeenActive ?? false);
        // A voiced line's mouth follows the clip (the engine's lip sync), not the typing.
        talkUntil = !voiced && ms > 0 ? performance.now() + ms : 0;
        gesture(MOTIONS[moment], moment !== "idle");
        if (voiced) speak(voice);
        armAmbient();
      };
      const talk = () => {
        const now = performance.now();
        if (mouth < 0 || now > talkUntil) return;
        const t = now / 1000;
        coreModel.setParameterValueByIndex(mouth, Math.max(0, Math.sin(t * 14) * 0.5 + Math.sin(t * 9.3) * 0.5));
      };
      document.addEventListener("yuzu:say", onSay);
      m.internalModel.on("beforeModelUpdate", talk);
      undo.push(() => document.removeEventListener("yuzu:say", onSay));

      // Clicks on her: her stage lets clicks through, so her column takes them, and the area hit goes out: her
      // Face first, then the model's own Head or Body. The canvas's own coordinates are her world's (autoDensity).
      // Her face has no touch area of its own, so it's the box around her face parts' drawables, as they move.
      const { parts, drawables } = coreModel.getModel();
      const faceParts = FACE_PARTS.map((id) => parts.ids.indexOf(id));
      const face = Array.from(drawables.parentPartIndices, (part, i) => (faceParts.includes(part) ? i : -1)).filter((i) => i >= 0);
      const onFace = (x: number, y: number) => {
        const p = m.toModelPosition(new PIXI.Point(x, y));
        let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
        for (const i of face) {
          const b = m.internalModel.getDrawableBounds(i);
          [left, top, right, bottom] = [Math.min(left, b.x), Math.min(top, b.y), Math.max(right, b.x + b.width), Math.max(bottom, b.y + b.height)];
        }
        return p.x >= left && p.x <= right && p.y >= top && p.y <= bottom;
      };
      const hitAt = (e: MouseEvent) => {
        const r = canvas.getBoundingClientRect();
        const [x, y] = [e.clientX - r.left, e.clientY - r.top];
        if (x < 0 || y < 0 || x >= r.width || y >= r.height) return undefined;
        const area = m.hitTest(x, y).find((name) => name === "Head" || name === "Body");
        return area && onFace(x, y) ? "Face" : area;
      };
      const onTap = (e: MouseEvent) => {
        const area = hitAt(e);
        if (area) document.dispatchEvent(new CustomEvent("yuzu:hit", { detail: { area } }));
      };
      // Her touch areas are boxes, which on the small phone bust cover the empty corners beside her too, so
      // a phone tap also needs her own pixel under it, as seen through the bust's fade: drawn now and read
      // straight back (WebGL keeps no frame).
      const gl = (a.renderer as unknown as { gl: WebGL2RenderingContext }).gl;
      const opaqueAt = (e: MouseEvent) => {
        const r = canvas.getBoundingClientRect();
        const k = canvas.width / r.width;
        const px = new Uint8Array(4);
        a.render();
        gl.readPixels(Math.floor((e.clientX - r.left) * k), Math.floor((r.bottom - e.clientY) * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return seenAlpha(px[3] / 255, (e.clientY - r.top) / r.height) > 0.5;
      };
      // Phones: her bust floats over the cards and lets taps through (quests.css), so a tap is tested here
      // first: on her, it's hers and the card under her never gets it; anywhere else, it goes on to the card.
      const onPhoneTap = (e: MouseEvent) => {
        // A dossier over her: every tap there is the dossier's.
        if (document.documentElement.hasAttribute("data-dossier-open") || (e.target as Element).closest?.("dialog")) return;
        if (!hitAt(e) || !opaqueAt(e)) return;
        e.preventDefault();
        e.stopPropagation();
        onTap(e);
      };
      if (phone) document.addEventListener("click", onPhoneTap, true);
      else host!.addEventListener("click", onTap);
      undo.push(() => {
        document.removeEventListener("click", onPhoneTap, true);
        host!.removeEventListener("click", onTap);
      });

      // Pause: off screen, a hidden tab, or a dossier open (unless she's in it).
      let onScreen = true;
      let inDossier = false;
      const run = () => {
        const dossierOpen = document.documentElement.hasAttribute("data-dossier-open");
        const go = !document.hidden && (inDossier || (onScreen && !dossierOpen));
        if (go) a.ticker.start();
        else a.ticker.stop();
        // Unseen, the bubble shows its line whole (guide-lines.ts), so her mouth and voice stop too.
        if (!go) {
          talkUntil = 0;
          hush();
        }
      };
      // The 1px inset: a section whose edge only touches the fold counts as off screen.
      const seen = new IntersectionObserver(
        ([entry]) => {
          onScreen = entry.isIntersecting;
          run();
        },
        { rootMargin: "-1px 0px" },
      );
      seen.observe(section!);
      const dossier = new MutationObserver(run);
      dossier.observe(document.documentElement, { attributes: true, attributeFilter: ["data-dossier-open"] });
      document.addEventListener("visibilitychange", run);
      undo.push(() => {
        seen.disconnect();
        dossier.disconnect();
        document.removeEventListener("visibilitychange", run);
      });

      // Her bust in a dossier, when there's room beside the envelope: once most of its opening has played, her
      // canvas (the same one) moves into a box beside the envelope, framed head to chest, and she is summoned
      // there as in the section's wait. Then she says that quest's dossierLine in a small bubble. Inside the
      // dialog, a click on her never closes it. On close she is dismissed and summoned back to her stage.
      let enter = 0;
      let bust: HTMLElement | undefined;
      const moveTo = (to: HTMLElement, share: number) => {
        to.append(canvas);
        box = to;
        shown = share;
        a.resizeTo = to;
        fit();
        section!.toggleAttribute("data-guide-away", to !== stage); // her section bubble hides while she's away
      };

      // The section's summoning (quests.css), replayed wherever she goes: her outline (her still through the
      // trace filter) draws up from the bottom in Zest blue, then she fades in over it. Leaving is the same
      // backwards. Each step's promise rejects when `settle` cancels it, which ends the sequence there.
      let steps: Animation[] = [];
      const step = (el: Element, frames: Keyframe[], o: KeyframeAnimationOptions) => {
        const x = el.animate(frames, { fill: "both", ...o });
        steps.push(x);
        x.finished.catch(() => {}); // a cancelled step nobody awaits is not an error
        return x.finished;
      };
      const settle = () => {
        for (const x of steps.splice(0)) x.cancel();
      };
      const showOutline = (outline: HTMLElement, on: boolean) => {
        outline.style.visibility = on ? "visible" : "hidden";
        outline.style.filter = on ? "url(#qs-trace)" : "";
      };
      /** `bottom`: where the outline's shown part ends, as a share of the still's height (the wipe starts there). */
      const summon = async (outline: HTMLElement, bottom = "100%") => {
        showOutline(outline, true);
        void step(canvas, [{ opacity: 0 }, { opacity: 0 }], { duration: DRAW_MS });
        await step(outline, [{ clipPath: `inset(${bottom} 0 0 0)` }, { clipPath: "inset(0)" }], { duration: DRAW_MS, easing: DRAW_EASE });
        void step(outline, [{ opacity: 1 }, { opacity: 0 }], { duration: SWAP_MS, easing: "ease-out" });
        await step(canvas, [{ opacity: 0 }, { opacity: 1 }], { duration: SWAP_MS, easing: "ease-out" });
        showOutline(outline, false);
        settle();
      };
      const dismiss = async (outline: HTMLElement, bottom: string) => {
        showOutline(outline, true);
        void step(outline, [{ opacity: 0 }, { opacity: 1 }], { duration: SWAP_MS, easing: "ease-out" });
        await step(canvas, [{ opacity: 1 }, { opacity: 0 }], { duration: SWAP_MS, easing: "ease-in" });
        await step(outline, [{ clipPath: "inset(0)" }, { clipPath: `inset(${bottom} 0 0 0)` }], { duration: UNDRAW_MS, easing: UNDRAW_EASE });
      };

      const goHome = () => {
        if (!bust) return;
        settle();
        moveTo(stage, home);
        bust.remove();
        bust = undefined;
        inDossier = false;
        run();
      };
      /** Back to her stage: when the put-away starts, she is dismissed here and summoned back in the section as
          the dossier closes; when the dossier is simply gone, at once. */
      const leave = (fly: boolean) => {
        clearTimeout(enter);
        if (!bust || !fly) return goHome();
        if (bust.hasAttribute("data-leaving")) return;
        bust.setAttribute("data-leaving", "");
        settle(); // closed mid-summoning: leave from wherever it got to
        bust.querySelector(".ds-bubble")?.animate([{ opacity: 0, scale: 0.9 }], { duration: 140, easing: "ease-in", fill: "forwards" });
        const outline = bust.querySelector<HTMLElement>(".ds-outline");
        (outline ? dismiss(outline, BUST_BOTTOM) : step(canvas, [{ opacity: 1 }, { opacity: 0 }], { duration: SWAP_MS })).then(() => {
          goHome();
          summon(still!).catch(() => showOutline(still!, false));
        }, () => {});
      };
      const onToggle = (e: Event) => {
        if ((e as ToggleEvent).newState !== "open") return leave(false);
        const dialog = e.currentTarget as HTMLDialogElement;
        const quest = section!.querySelector(`[commandfor="${dialog.id}"]`)?.closest<HTMLElement>("li")?.dataset;
        const line = quest?.dossierLine;
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        if (phone || !line || !bustRoom(innerWidth, dialog.getBoundingClientRect().width, rem)) return;
        clearTimeout(enter);
        enter = window.setTimeout(() => {
          if (!dialog.open) return;
          bust = document.createElement("div");
          bust.className = "ds-guide";
          bust.innerHTML = '<p class="ds-bubble"></p><div class="ds-bust"></div><div class="ds-stage"></div>';
          // Her outline is her still; a fallen-back portrait is framed differently, so then she only fades in.
          const outline = still!.hasAttribute("data-fallen") ? null : Object.assign(new Image(), { src: still!.currentSrc, alt: "", className: "ds-outline" });
          // As wide as the room left of the envelope allows (in the dossier's own pixels, under its zoom).
          const zoom = Number(dialog.style.zoom) || 1;
          const room = dialog.getBoundingClientRect().left / zoom - 2.25 * rem;
          bust.style.width = `${Math.max(13 * rem, Math.min(BUST_MAX_REM * rem, room))}px`;
          dialog.append(bust);
          bust.addEventListener("click", onTap);
          const el = bust.querySelector<HTMLElement>(".ds-bust")!;
          if (outline) el.append(outline);
          settle(); // a summoning back in the section, still playing
          showOutline(still!, false);
          moveTo(bust.querySelector<HTMLElement>(".ds-stage")!, BUST);
          inDossier = true;
          run();
          (outline ? summon(outline, BUST_BOTTOM) : step(canvas, [{ opacity: 0 }, { opacity: 1 }], { duration: SWAP_MS })).then(
            () => {
              settle();
              bust?.querySelector(".ds-bubble")?.animate([{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], {
                duration: 260,
                easing: "cubic-bezier(0.16, 1, 0.3, 1)",
              });
              announce("open", line, undefined, quest?.dossierVoice);
            },
            () => {},
          );
        }, BUST_DELAY_MS);
      };
      // Closing starts with the papers going back in (dossier.ts): she leaves then, and never arrives late.
      const onClosing = (e: Event) => {
        if (e.type === "cancel" || (e as CommandEvent).command === "close") leave(true);
      };
      const dialogs = [...document.querySelectorAll<HTMLDialogElement>("dialog.dossier")];
      for (const d of dialogs) {
        d.addEventListener("toggle", onToggle);
        d.addEventListener("cancel", onClosing);
        d.addEventListener("command", onClosing);
      }
      undo.push(() => {
        for (const d of dialogs) {
          d.removeEventListener("toggle", onToggle);
          d.removeEventListener("cancel", onClosing);
          d.removeEventListener("command", onClosing);
        }
        clearTimeout(enter);
        settle();
        showOutline(still!, false);
        bust?.remove();
        section!.removeAttribute("data-guide-away");
      });
    } catch (err) {
      // Already unloaded (a Motion change, a resize): whatever failed late is nothing to the page now.
      if (cancelled) return;
      // The assets site down, CORS refused, or WebGL missing: she stays a still, and the page goes on.
      console.warn("Yuzu stays a still:", err);
      undoAll();
      reveal();
    }
  }

  // Loads early, so she is usually ready before the visitor reaches the section: once the section is within a
  // screen of view and the page has settled (the gate intro done, then SETTLE_MS for the hero), when the
  // browser is idle. Loading with the page itself cost the hero its smoothness (measured at 4x CPU slowdown).
  let near: IntersectionObserver | undefined;
  let cancelIdle: (() => void) | undefined;
  let later = 0;
  let isNear = false;
  let settled = false;
  const tryLoad = () => {
    if (isNear && settled) cancelIdle = whenIdle(() => void load(), 1500);
  };
  const onGateDone = () => {
    later = window.setTimeout(() => ((settled = true), tryLoad()), SETTLE_MS);
  };
  // Holds the wait's sequences (quests.css) until the guest can see them.
  let view: IntersectionObserver | undefined;
  const watch = () => {
    section.dataset.guide = "loading";
    view = new IntersectionObserver(([entry]) => section.toggleAttribute("data-guide-view", entry.isIntersecting), {
      rootMargin: "-1px 0px",
    });
    view.observe(section);
    isNear = settled = false;
    near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near?.disconnect();
        isNear = true;
        tryLoad();
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(section);
    if (document.documentElement.dataset.intro === "on") document.addEventListener("zest:gate-done", onGateDone, { once: true });
    else onGateDone();
  };
  const unwatch = () => {
    near?.disconnect();
    view?.disconnect();
    section.removeAttribute("data-guide-view");
    clearTimeout(later);
    cancelIdle?.();
    document.removeEventListener("zest:gate-done", onGateDone);
    stop?.();
    stop = undefined;
    reveal();
  };
  if (wasLive) watch();

  // Motion switched mid-page, or the window crossed the desktop width: unload, then load her once if still at Full.
  const onChange = () => {
    const now = live();
    if (now === wasLive) return;
    wasLive = now;
    unwatch();
    if (now) watch();
  };
  const desktop = matchMedia(DESKTOP);
  document.addEventListener("zest:settings", onChange);
  desktop.addEventListener("change", onChange);

  teardown = () => {
    unwatch();
    still.removeEventListener("error", fallBack);
    document.removeEventListener("zest:settings", onChange);
    desktop.removeEventListener("change", onChange);
  };
}
