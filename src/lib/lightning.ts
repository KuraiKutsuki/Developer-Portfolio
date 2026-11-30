// Seeded line art for the Zest popup housing: jagged lightning, wandering energy lines, crossing scratch lines, cracked edges and runes.
// Seeded so a window's art is stable for its render; every window gets its own seed.

export type Rand = () => number;

/** mulberry32: a tiny, fast seeded PRNG returning numbers in [0, 1). */
export function rng(seed: number): Rand {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** A jagged path from (x0, y0) to (x1, y1) in `steps` segments, each inner point pushed up to `jitter` sideways. */
export function bolt(rand: Rand, x0: number, y0: number, x1: number, y1: number, steps: number, jitter: number): string {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  let d = `M${r1(x0)} ${r1(y0)}`;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const o = (rand() * 2 - 1) * jitter;
    d += `L${r1(x0 + dx * t + nx * o)} ${r1(y0 + dy * t + ny * o)}`;
  }
  return `${d}L${r1(x1)} ${r1(y1)}`;
}

export type Pt = [number, number];

/** Natural lightning from a to b (from the gate intro): split every segment at a midpoint nudged up to
    `spread / 2` sideways, halving the nudge (× 0.55) each pass. Returns 2^passes + 1 points. */
export function strikePath(rand: Rand, a: Pt, b: Pt, spread: number, passes: number): Pt[] {
  let pts: Pt[] = [a, b];
  for (let p = 0; p < passes; p++, spread *= 0.55) {
    const next: Pt[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      const o = (rand() - 0.5) * spread;
      next.push([(x0 + x1) / 2 - ((y1 - y0) / len) * o, (y0 + y1) / 2 + ((x1 - x0) / len) * o], pts[i]);
    }
    pts = next;
  }
  return pts;
}

export const toPath = (pts: Pt[]): string => "M" + pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join("L");

/** A wandering line from (x, y): `steps` segments of `minLen` to `maxLen`, each turning up to `turn` radians from the last. */
export function wander(rand: Rand, x: number, y: number, steps: number, minLen: number, maxLen: number, turn: number): string {
  let angle = rand() * Math.PI * 2;
  let d = `M${r1(x)} ${r1(y)}`;
  for (let i = 0; i < steps; i++) {
    angle += (rand() * 2 - 1) * turn;
    const len = minLen + rand() * (maxLen - minLen);
    x += Math.cos(angle) * len;
    y += Math.sin(angle) * len;
    d += `L${r1(x)} ${r1(y)}`;
  }
  return d;
}

/** A rune-like glyph: a vertical stave plus one to three branch strokes, inside a 6 × 10 cell centered on 0,0. */
export function rune(rand: Rand): string {
  let d = "M0 -5L0 5";
  const strokes = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < strokes; i++) {
    const y = [-5, -2.5, 0, 2.5][Math.floor(rand() * 4)];
    const side = rand() < 0.5 ? -3 : 3;
    const y2 = Math.max(-5, Math.min(5, y + (rand() < 0.5 ? 2.5 : -2.5)));
    d += `M0 ${y}L${side} ${y2}`;
  }
  return d;
}

/** An uneven page edge from top (y 0) to bottom (y 100), each x pushed up to `depth` in from `edge`
    (negative depth for a right edge), with a point every `minStep` to `minStep + spread`. Units are
    percent of the box. */
export function raggedEdge(rand: Rand, edge: number, depth: number, minStep = 3, spread = 4): [number, number][] {
  const pts: [number, number][] = [];
  for (let y = 0; y < 97; y += minStep + rand() * spread) pts.push([r1(edge + rand() * depth), r1(y)]);
  pts.push([r1(edge + rand() * depth), 100]);
  return pts;
}

/** A cracked glass edge: `count` near-parallel lines stepping in from `edge` (dir -1 for a right edge),
    each slightly bent, broken into pieces, with its own width and opacity. `pts` is the whole line,
    `segs` the unbroken pieces. Units are percent of the box. */
export function shards(rand: Rand, edge: number, dir: 1 | -1, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const pts = raggedEdge(rand, edge + dir * i * 0.7, dir * 0.6, 6, 10);
    const segs: [number, number][][] = [];
    let piece: [number, number][] = [];
    for (const p of pts) {
      // Now and then, skip a point to leave a break in the line.
      if (piece.length > 1 && rand() < 0.18) {
        segs.push(piece);
        piece = [];
        continue;
      }
      piece.push(p);
    }
    if (piece.length > 1) segs.push(piece);
    if (!segs.length) segs.push(pts);
    return { pts, segs, width: r1(0.6 + rand() * 2.2), alpha: r1(0.3 + rand() * 0.6) };
  });
}

/** `count` straight lines at random angles, each clipped to a w × h box, as one path. */
export function scratches(rand: Rand, w: number, h: number, count: number): string {
  let d = "";
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const angle = rand() * Math.PI;
    const half = (0.15 + rand() * 0.45) * Math.max(w, h);
    const ex = (s: number) => Math.min(w, Math.max(0, x + Math.cos(angle) * half * s));
    const ey = (s: number) => Math.min(h, Math.max(0, y + Math.sin(angle) * half * s));
    d += `M${r1(ex(-1))} ${r1(ey(-1))}L${r1(ex(1))} ${r1(ey(1))}`;
  }
  return d;
}

/** An energy burst around (0, 0) in a 200-unit box: `count` tapering rays (a narrow wedge from near
    the core to its tip), longer toward the sides like a lens burst, and sparks scattered along them.
    Each ray carries its own opacity, so the burst reads uneven without a gradient. */
export function burst(rand: Rand, count: number) {
  const rays = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.15;
    const side = Math.abs(Math.cos(a)) ** 4; // 1 toward the sides, 0 straight up or down
    const len = 34 + rand() * 30 + side * 34; // never past 98, so it stays in the box
    const half = 0.9 + rand() * 2.6; // half the width at the base
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const base = 5;
    const d = `M${r1(c * base - s * half)} ${r1(s * base + c * half)}L${r1(c * len)} ${r1(s * len)}L${r1(c * base + s * half)} ${r1(s * base - c * half)}Z`;
    return { d, opacity: Math.round((0.5 + rand() * 0.4) * 100) / 100 };
  });
  const sparks = Array.from({ length: Math.round(count * 0.8) }, () => {
    const a = rand() * Math.PI * 2;
    const r = 18 + rand() * 66;
    return { x: r1(Math.cos(a) * r), y: r1(Math.sin(a) * r * 0.7), r: r1(0.3 + rand() * 0.7) };
  });
  return { rays, sparks };
}

/** Lightning for the gate intro's vortex, in a 100-unit box centered on the gate (its rim at radius
    50): `count` bolts alternating dark red and blue, in turn breaking out from inside the swirl past
    the rim, crackling along the rim (an arc of short strikes), or striking across the swirl toward
    the core; each with one fork. `at` (0-1) staggers them over the gate's span in order. */
export function gateBolts(rand: Rand, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const a = rand() * Math.PI * 2;
    const at = (i + 0.15 + rand() * 0.5) / count;
    const pt = (ang: number, r: number): Pt => [Math.cos(ang) * r, Math.sin(ang) * r];
    let main: Pt[];
    if (i % 3 === 0) {
      // Escaping: from inside the swirl out past the rim.
      main = strikePath(rand, pt(a, 28 + rand() * 10), pt(a + (rand() - 0.5) * 0.6, 64 + rand() * 20), 22, 5);
    } else if (i % 3 === 1) {
      // Around: a crackle hugging the rim, from one angle to the next.
      const sweep = (0.5 + rand() * 0.6) * (rand() < 0.5 ? -1 : 1);
      const [r0, r1] = [44 + rand() * 12, 44 + rand() * 12];
      const mid = pt(a + sweep / 2, (r0 + r1) / 2 + 4 + rand() * 6);
      main = [...strikePath(rand, pt(a, r0), mid, 9, 4), ...strikePath(rand, mid, pt(a + sweep, r1), 9, 4).slice(1)];
    } else {
      // Across: from just outside the rim in toward the core's edge.
      main = strikePath(rand, pt(a, 52 + rand() * 6), pt(a + (rand() - 0.5) * 0.9, 22 + rand() * 6), 16, 5);
    }
    const [fx, fy] = main[Math.floor(main.length * (0.35 + rand() * 0.3))];
    const fa = Math.atan2(fy, fx) + (rand() < 0.5 ? -1 : 1) * (0.4 + rand() * 0.5);
    const fork = strikePath(rand, [fx, fy], [fx + Math.cos(fa) * 12, fy + Math.sin(fa) * 12], 6, 3);
    return { d: toPath(main) + toPath(fork), tone: i % 2 ? ("blue" as const) : ("red" as const), at: Math.round(at * 1000) / 1000 };
  });
}
