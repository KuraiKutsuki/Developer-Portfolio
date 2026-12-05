export type Rank = "E" | "D" | "C" | "B" | "A" | "S";

export const RANKS = ["E", "D", "C", "B", "A", "S"] as const satisfies readonly Rank[];

export interface QuestRecord {
  rank: Rank;
  status: "cleared" | "in-progress";
  skills: string[];
}

/** Each cleared project adds one level to every skill it lists. Skills merge by trimmed, lowercased name. */
export function skillLevels(qs: QuestRecord[]): { name: string; level: number }[] {
  const skills = new Map<string, { name: string; level: number }>();
  for (const q of qs) {
    if (q.status !== "cleared") continue;
    const seen = new Set<string>();
    for (const raw of q.skills) {
      const name = raw.trim();
      const key = name.toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const skill = skills.get(key);
      if (skill) skill.level++;
      else skills.set(key, { name, level: 1 });
    }
  }
  return [...skills.values()].sort(
    (a, b) => b.level - a.level || a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  );
}
