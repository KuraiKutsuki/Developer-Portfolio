/** A CSS cubic-bezier(x1, y1, x2, y2). */
export type Bezier = [x1: number, y1: number, x2: number, y2: number];

const coord = (t: number, a: number, b: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;

/** The share of an eased animation's time at which it reaches `progress` (curves whose progress only rises). */
export function timeAtProgress([x1, y1, x2, y2]: Bezier, progress: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (coord(mid, y1, y2) < progress) lo = mid;
    else hi = mid;
  }
  return coord((lo + hi) / 2, x1, x2);
}
