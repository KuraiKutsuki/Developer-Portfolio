import { describe, expect, it } from "vitest";
import { timeAtProgress } from "./easing";

describe("timeAtProgress", () => {
  it("is the progress itself for a linear curve", () => {
    expect(timeAtProgress([0, 0, 1, 1], 0.5)).toBeCloseTo(0.5, 3);
  });

  it("is early for an ease-out and late for an ease-in", () => {
    expect(timeAtProgress([0.16, 1, 0.3, 1], 0.5)).toBeLessThan(0.2);
    expect(timeAtProgress([0.55, 0, 1, 0.45], 0.5)).toBeGreaterThan(0.6);
  });
});
