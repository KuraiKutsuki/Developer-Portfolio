import { describe, it, expect } from "vitest";
import { skillLevels, type QuestRecord } from "./leveling";

const q = (rank: QuestRecord["rank"], status: QuestRecord["status"], skills: string[] = []): QuestRecord => ({ rank, status, skills });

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
