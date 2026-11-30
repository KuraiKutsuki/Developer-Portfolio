import { describe, it, expect } from "vitest";
import { xpForQuest, totalXp, xpRequiredForLevel, levelFromXp, levelProgress, skillLevels, type QuestRecord } from "./leveling";

const q = (rank: QuestRecord["rank"], status: QuestRecord["status"], skills: string[] = []): QuestRecord => ({ rank, status, skills });
const placeholderSet = [q("A", "cleared"), q("B", "cleared"), q("C", "cleared"), q("S", "in-progress")];

describe("xp", () => {
  it("gives rank XP only to cleared quests", () => {
    expect(xpForQuest(q("A", "cleared"))).toBe(700);
    expect(xpForQuest(q("S", "in-progress"))).toBe(0);
  });
  it("sums cleared quests", () => {
    expect(totalXp(placeholderSet)).toBe(1300);
    expect(totalXp([])).toBe(0);
  });
});

describe("levels", () => {
  it("uses round(100 * n^1.5), with level 1 at 0 XP", () => {
    expect(xpRequiredForLevel(1)).toBe(0);
    expect(xpRequiredForLevel(2)).toBe(283);
    expect(xpRequiredForLevel(5)).toBe(1118);
    expect(xpRequiredForLevel(7)).toBe(1852);
  });
  it("finds the level for an XP total, inclusive at thresholds", () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(282)).toBe(1);
    expect(levelFromXp(283)).toBe(2);
    expect(levelFromXp(1300)).toBe(5);
    expect(levelFromXp(1470)).toBe(6);
  });
  it("reports progress to the next level", () => {
    const p = levelProgress(1300);
    expect(p).toMatchObject({ level: 5, xp: 1300, currentLevelXp: 1118, nextLevelXp: 1470 });
    expect(p.progress).toBeCloseTo(182 / 352, 5);
    expect(levelProgress(0)).toMatchObject({ level: 1, currentLevelXp: 0, nextLevelXp: 283, progress: 0 });
  });
});

describe("skills", () => {
  it("counts cleared projects per skill, merging case and in-project duplicates", () => {
    const qs = [
      q("A", "cleared", ["TypeScript", "CSS"]),
      q("B", "cleared", ["typescript", "Astro"]),
      q("S", "in-progress", ["Go"]),
      q("C", "cleared", ["CSS", "CSS "]),
    ];
    expect(skillLevels(qs)).toEqual([
      { name: "CSS", level: 2 },
      { name: "TypeScript", level: 2 },
      { name: "Astro", level: 1 },
    ]);
    expect(skillLevels([])).toEqual([]);
  });
});
