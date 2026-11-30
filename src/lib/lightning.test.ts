import { describe, expect, it } from "vitest";
import { bolt, burst, gateBolts, raggedEdge, rng, rune, scratches, shards, strikePath, toPath, wander } from "./lightning";

const points = (d: string) => d.match(/-?[\d.]+ -?[\d.]+/g)!;

describe("rng", () => {
  it("repeats for the same seed and stays in [0, 1)", () => {
    const a = rng(7), b = rng(7);
    const xs = Array.from({ length: 50 }, a);
    expect(xs).toEqual(Array.from({ length: 50 }, b));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(rng(8)()).not.toBe(rng(7)());
  });
});

describe("bolt", () => {
  it("runs from start to end in the given number of segments", () => {
    const d = bolt(rng(1), 10, 5, 590, 5, 40, 2);
    const pts = points(d);
    expect(d.startsWith("M10 5")).toBe(true);
    expect(pts.at(-1)).toBe("590 5");
    expect(pts).toHaveLength(41);
  });

  it("keeps every point within the jitter of the straight line", () => {
    const ys = points(bolt(rng(3), 0, 7, 600, 7, 60, 2.5)).map((p) => Number(p.split(" ")[1]));
    expect(Math.max(...ys.map((y) => Math.abs(y - 7)))).toBeLessThanOrEqual(2.5);
  });
});

describe("strikePath", () => {
  it("keeps both ends and splits every segment once per pass", () => {
    const pts = strikePath(rng(3), [0, 0], [100, 40], 50, 4);
    expect(pts).toHaveLength(2 ** 4 + 1);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts.at(-1)).toEqual([100, 40]);
  });

  it("stays within the summed nudges of the straight line", () => {
    // Nudges are at most spread/2, halving by 0.55 each pass: the sum is under spread/2 / (1 - 0.55).
    const pts = strikePath(rng(9), [0, 0], [200, 0], 40, 6);
    expect(pts.every(([, y]) => Math.abs(y) <= 20 / 0.45)).toBe(true);
    expect(points(toPath(pts))).toHaveLength(pts.length);
  });

  it("draws the same bolt for the same seed", () => {
    const a = strikePath(rng(3), [0, 0], [100, 40], 50, 4);
    expect(strikePath(rng(3), [0, 0], [100, 40], 50, 4)).toEqual(a);
    expect(strikePath(rng(4), [0, 0], [100, 40], 50, 4)).not.toEqual(a);
  });
});

describe("wander", () => {
  it("starts at the given point and draws the given number of segments", () => {
    const d = wander(rng(1), 10, 5, 8, 4, 12, 0.7);
    expect(d.startsWith("M10 5")).toBe(true);
    expect(points(d)).toHaveLength(9);
  });

  it("keeps every segment between minLen and maxLen", () => {
    const pts = points(wander(rng(3), 200, 120, 12, 8, 30, 0.75)).map((p) => p.split(" ").map(Number));
    for (let i = 1; i < pts.length; i++) {
      const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      // Points are rounded to 0.1, so allow a little slack.
      expect(len).toBeGreaterThanOrEqual(8 - 0.15);
      expect(len).toBeLessThanOrEqual(30 + 0.15);
    }
  });
});

describe("rune", () => {
  it("draws a stave plus one to three strokes, all inside a 6 × 10 cell centered on 0,0", () => {
    for (let seed = 0; seed < 20; seed++) {
      const d = rune(rng(seed));
      const strokes = d.match(/M/g)!.length;
      expect(strokes).toBeGreaterThanOrEqual(2);
      expect(strokes).toBeLessThanOrEqual(4);
      for (const p of points(d)) {
        const [x, y] = p.split(" ").map(Number);
        expect(Math.abs(x)).toBeLessThanOrEqual(3);
        expect(Math.abs(y)).toBeLessThanOrEqual(5);
      }
    }
  });
});

describe("raggedEdge", () => {
  it("runs top to bottom (0 to 100) with every x within the given depth of the edge", () => {
    const left = raggedEdge(rng(4), 0, 2);
    const right = raggedEdge(rng(4), 100, -2);
    expect(left[0][1]).toBe(0);
    expect(left.at(-1)![1]).toBe(100);
    expect(left.every(([x]) => x >= 0 && x <= 2)).toBe(true);
    expect(right.every(([x]) => x >= 98 && x <= 100)).toBe(true);
    expect(left.every(([, y], i) => i === 0 || y > left[i - 1][1])).toBe(true);
  });
});

describe("shards", () => {
  it("draws broken parallel lines of varied width near the edge, each with at least one piece", () => {
    for (let seed = 0; seed < 10; seed++) {
      const lines = shards(rng(seed), 100, -1, 4);
      expect(lines).toHaveLength(4);
      for (const { pts, segs, width, alpha } of lines) {
        expect(pts[0][1]).toBe(0);
        expect(pts.at(-1)![1]).toBe(100);
        expect(segs.length).toBeGreaterThanOrEqual(1);
        expect(segs.every((s) => s.length >= 2)).toBe(true);
        expect(segs.flat().every(([x]) => x <= 100 && x >= 100 - 3)).toBe(true);
        expect(width).toBeGreaterThan(0);
        expect(alpha).toBeGreaterThan(0);
        expect(alpha).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("scratches", () => {
  it("draws the requested number of straight lines inside the box", () => {
    const d = scratches(rng(2), 400, 240, 30);
    expect(d.match(/M/g)).toHaveLength(30);
    for (const p of points(d)) {
      const [x, y] = p.split(" ").map(Number);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(400);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(240);
    }
  });
});

describe("burst", () => {
  it("draws closed rays and sparks that stay inside the 200-unit box", () => {
    const { rays, sparks } = burst(rng(5), 40);
    expect(rays).toHaveLength(40);
    for (const { d, opacity } of rays) {
      expect(d).toMatch(/^M.*Z$/);
      for (const p of points(d)) for (const n of p.split(" ").map(Number)) expect(Math.abs(n)).toBeLessThanOrEqual(100);
      expect(opacity).toBeGreaterThan(0);
      expect(opacity).toBeLessThanOrEqual(0.9);
    }
    for (const { x, y } of sparks) expect(Math.hypot(x, y)).toBeLessThanOrEqual(100);
  });
});

describe("gateBolts", () => {
  it("alternates red and blue, staggers them in order inside the span, and stays near the gate", () => {
    const bolts = gateBolts(rng(5), 10);
    expect(bolts).toHaveLength(10);
    expect(bolts.map((b) => b.tone)).toEqual(Array.from({ length: 10 }, (_, i) => (i % 2 ? "blue" : "red")));
    const at = bolts.map((b) => b.at);
    expect(at.every((t, i) => t > 0 && t < 1 && (i === 0 || t > at[i - 1]))).toBe(true);
    // Escaping bolts reach well past the rim (radius 50); nothing flies off past twice its radius.
    const radii = bolts.flatMap((b) => points(b.d).map((p) => Math.hypot(...(p.split(" ").map(Number) as [number, number]))));
    expect(Math.max(...radii)).toBeGreaterThan(62);
    expect(Math.max(...radii)).toBeLessThan(100);
    expect(gateBolts(rng(5), 10)).toEqual(bolts);
  });
});
