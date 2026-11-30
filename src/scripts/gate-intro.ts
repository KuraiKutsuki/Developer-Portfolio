// The Zest gate intro (GateIntro.astro): a popup asks the guest to enter the Player's records.
// - Yes: the window shuts off like an old TV, the red gate (a WebGL shader) opens and the view zooms
//   into its blue core, about 3s in all.
// - No: the screen darkens, the window glitches with lightning, a red warning holds 0.8s, then the
//   window switches back on with only Yes.
// - Skip and Esc end it at once. It plays once ever ("zest-intro-seen").
// Motion level: the OS reduced-motion setting wins (Off: fades only, no glitch); phones pick it with
// the popup's switch (default Reduced: a lighter gate); desktop is Full.
// The gate → hero contract: html[data-intro] leaves "on" before zest:gate-done is dispatched, and
// zest:gate-done fires exactly once per page, with detail.skipped true for Skip, Esc and an intro
// that was not shown (so hero-motion.ts plays its short entrance), and detail.motion false when the
// guest's motion level is Off (the card then rests in place). zest:gate-open tells hero-motion the
// gate is running, so its fallback for a gate script that never loads stands down.
import { createTimeline, type Timeline } from "animejs";
import { GATE_FRAGMENT } from "./gate-shader";

const SEEN_KEY = "zest-intro-seen"; // GateIntro.astro's inline script reads it too
const MOTION_KEY = "zest-intro-motion";
const FADE_MS = 400; // the overlay's fade out, gate-intro.css

type Motion = "full" | "reduced" | "off";

// localStorage can throw (some privacy modes); then nothing is remembered.
const load = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const signalHero = (type: string, detail?: { skipped: boolean; motion?: false }) => document.dispatchEvent(new CustomEvent(type, { detail }));

let controller: AbortController | undefined;
let undo: (() => void) | undefined;

export function initGateIntro(): void {
  controller?.abort();
  undo?.();
  undo = undefined;
  const root = document.documentElement;
  const zg = document.getElementById("zg");
  const win = zg?.querySelector<HTMLElement>(".zg-window");
  const yes = zg?.querySelector<HTMLButtonElement>(".zg-yes");
  const no = zg?.querySelector<HTMLButtonElement>(".zg-no");
  const skip = zg?.querySelector<HTMLButtonElement>(".zg-skip");
  const errorBox = zg?.querySelector<HTMLElement>(".zg-error");
  const errorTpl = zg?.querySelector<HTMLTemplateElement>(".zg-error-tpl");
  const canvas = zg?.querySelector<HTMLCanvasElement>(".zg-gate");
  const bolts = zg?.querySelector<HTMLElement>(".zg-gbolts");
  if (root.dataset.intro !== "on" || !zg || !win || !yes || !no || !skip || !errorBox || !errorTpl || !canvas || !bolts) {
    if (root.dataset.intro === "on") root.dataset.intro = "done";
    return void signalHero("zest:gate-done", { skipped: true });
  }

  controller = new AbortController();
  const { signal } = controller;
  zg.dataset.ready = ""; // the inline script's failsafe stands down
  // After the hero-motion init that runs in the same astro:page-load, so its listener is there.
  setTimeout(() => signal.aborted || signalHero("zest:gate-open"));

  // A modal: everything behind it is out of reach until it ends.
  const behind = [...document.querySelectorAll<HTMLElement>("body > :not(main, script), main > :not(.zg, script)")];
  behind.forEach((el) => (el.inert = true));

  const osReduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isPhone = matchMedia("(pointer: coarse) and (max-width: 820px)").matches;
  // gate-intro.css holds the window closed from the first paint until its switch-on. zest-motion's
  // init runs in this same astro:page-load, after this one; if it never marked the window (its
  // module failed), show the window plainly rather than leave the guest a blank gate.
  setTimeout(() => osReduced || win.dataset.motion === "ready" || (win.dataset.entered = ""));
  let motion: Motion = osReduced ? "off" : isPhone ? ((load(MOTION_KEY) as Motion | null) ?? "reduced") : "full";
  if (isPhone) {
    zg.dataset.mobile = "";
    for (const r of zg.querySelectorAll<HTMLInputElement>('input[name="zg-motion"]')) {
      r.checked = r.value === motion;
      r.addEventListener(
        "change",
        () => {
          motion = r.value as Motion;
          save(MOTION_KEY, motion);
        },
        { signal },
      );
    }
  }

  /** Replays the window's TV switch-on from zest-window.css. */
  const switchOn = () => {
    if (win.dataset.motion !== "ready") return;
    delete win.dataset.entered;
    void win.offsetWidth;
    win.dataset.entered = "";
  };

  // ---------- The gate: one WebGL fragment shader ----------
  // Compiled while the popup waits (compiling on click stalled the TV shutdown by 100+ ms).
  const gate = { open: 0, zoom: 1, flash: 0 };
  let raf = 0;
  let tl: Timeline | undefined;
  let done = false;
  let prepared = false;
  let runGate: (scale: number, sparks: number, calm: boolean) => boolean = () => false;
  let release = () => {};
  const stopGate = () => {
    cancelAnimationFrame(raf);
    tl?.pause();
    canvas.width = canvas.height = 1; // frees the full-screen drawing buffer
  };
  // The bolts' box spans the gate's rim, as the shader sizes it (0.42 of the short side on tall
  // screens, 0.48 on wide ones), so their viewBox radius 50 sits on the rim.
  const sizeBolts = () => {
    const k = Math.min(Math.max((innerWidth / innerHeight - 1.1) / 0.5, 0), 1);
    const px = `${Math.round(2 * (0.42 + 0.06 * k * k * (3 - 2 * k)) * Math.min(innerWidth, innerHeight))}px`;
    bolts.style.width = bolts.style.height = px;
  };
  const prepareGate = () => {
    if (prepared || done) return;
    prepared = true;
    // The bolts are drawn now, invisibly, while the popup waits, not on their first strike.
    if (motion !== "off") {
      sizeBolts();
      zg.dataset.bolts = "";
    }
    const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) return; // no WebGL: Yes goes straight to the hero
    release = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
    const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, GATE_FRAGMENT]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return console.error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const [uR, uT, uOpen, uZoom, uFlash, uSparks, uCalm] = ["r", "t", "open", "zoom", "flash", "sparks", "calm"].map((n) => gl.getUniformLocation(prog, n));
    // One draw at size 1×1 makes the driver finish compiling now, not on the first real frame.
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    runGate = (scale, sparks, calm) => {
      const dpr = Math.min(devicePixelRatio, 2) * scale;
      canvas.width = Math.round(innerWidth * dpr);
      canvas.height = Math.round(innerHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uR, canvas.width, canvas.height);
      gl.uniform1f(uSparks, sparks);
      gl.uniform1f(uCalm, calm ? 1 : 0);
      sizeBolts();
      const t0 = performance.now();
      const frame = (now: number) => {
        gl.uniform1f(uT, (now - t0) / 1000);
        gl.uniform1f(uOpen, gate.open);
        gl.uniform1f(uZoom, gate.zoom);
        // The bolts zoom into the core with the gate; past 3x they have all struck, and their layer
        // goes before it grows huge.
        if (gate.zoom < 3) bolts.style.scale = String(gate.zoom);
        else bolts.style.display = "none";
        gl.uniform1f(uFlash, gate.flash);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      return true;
    };
  };
  if ("requestIdleCallback" in window) requestIdleCallback(prepareGate, { timeout: 1500 });
  else setTimeout(prepareGate, 200);

  const finish = (skipped: boolean) => {
    if (done) return;
    done = true;
    save(SEEN_KEY, "1");
    tl?.pause();
    bolts.style.display = "none"; // their pre-drawn layers cost frames in the hero's entrance
    behind.forEach((el) => (el.inert = false));
    // The overlay fades out over the hero as its entrance starts, so the card comes out of the flash.
    zg.dataset.leaving = "";
    root.dataset.intro = "done";
    // Focus was in the overlay, which is leaving: hand it to the page, so Tab starts at its top.
    const main = document.getElementById("main");
    if (main) {
      main.tabIndex = -1;
      main.focus({ preventScroll: true });
    }
    signalHero("zest:gate-done", motion === "off" ? { skipped: true, motion: false } : { skipped });
    setTimeout(() => {
      delete zg.dataset.leaving;
      stopGate();
    }, FADE_MS);
  };
  // A navigation away mid-intro: stop the gate; the next page's init starts clean.
  undo = () => {
    done = true; // also stops the Yes and No sequences still waiting
    stopGate();
    // So ClientRouter re-inits never pile up WebGL contexts. Not at the gate's end: losing a context
    // blocks the main thread (~340ms measured), right in the hero's entrance.
    release();
    behind.forEach((el) => (el.inert = false));
  };

  // ---------- No: darken, glitch, a red warning, then reboot with only Yes ----------
  let refusing = false;
  no.addEventListener(
    "click",
    async () => {
      if (refusing || done || yes.disabled) return;
      refusing = true;
      zg.dataset.dim = "";
      if (motion !== "off") {
        win.dataset.glitch = "";
        zg.dataset.glitching = "";
      }
      await wait(150);
      if (done) return;
      zg.dataset.state = "error";
      errorBox.replaceChildren(errorTpl.content.cloneNode(true));
      await wait(800);
      if (done) return;
      delete win.dataset.glitch;
      delete zg.dataset.glitching;
      if (motion !== "off") {
        win.dataset.closing = "";
        await wait(500);
        if (done) return;
        delete win.dataset.closing;
      }
      errorBox.replaceChildren();
      delete zg.dataset.state;
      delete zg.dataset.dim;
      no.remove();
      switchOn();
      yes.focus();
      refusing = false;
    },
    { signal },
  );

  // ---------- Yes: TV off, the gate opens, zoom into the core ----------
  yes.addEventListener(
    "click",
    async (e) => {
      if (refusing || done) return;
      // No is out of reach from here on (a keyboard Tab would land on it while the window closes).
      // Disabling the focused Yes would drop focus to <body> under the modal: Skip keeps it, with
      // its ring only for a keyboard press (detail 0), so a click adds no box over the gate.
      skip.focus({ preventScroll: true, focusVisible: e.detail === 0 });
      yes.disabled = no.disabled = true;
      if (motion === "off") return finish(false);
      win.dataset.closing = "";
      // A Yes before the idle compile ran: compile now, once the close has started on the compositor.
      if (!prepared) setTimeout(prepareGate, 50);
      await wait(480);
      if (done) return;
      const short = motion === "reduced";
      if (!runGate(short ? 0.5 : 1, short ? 18 : 48, short)) return finish(false);
      zg.dataset.gate = motion; // "full" or "reduced": gate-intro.css strikes the bolts for each
      tl = createTimeline({ onComplete: () => finish(false) })
        .add(gate, { open: [0, 1], duration: short ? 600 : 900, ease: "out(3)" })
        .add(gate, { zoom: [1, 16], duration: short ? 700 : 1100, ease: "in(3)" }, short ? "+=150" : "+=450")
        .add(gate, { flash: [0, 1], duration: 250, ease: "in(2)" }, "-=250");
    },
    { signal },
  );

  skip.addEventListener("click", () => finish(true), { signal });
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && root.dataset.intro === "on") finish(true);
    },
    { signal },
  );

  yes.focus();
}
