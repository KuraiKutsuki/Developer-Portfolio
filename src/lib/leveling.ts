// shortcut: placeholder XP numbers from the spec, replace when the leveling rules are decided (Open design questions)

export type Rank = "E" | "D" | "C" | "B" | "A" | "S";

export const RANKS = ["E", "D", "C", "B", "A", "S"] as const satisfies readonly Rank[];

export const RANK_XP: Record<Rank, number> = { E: 50, D: 100, C: 200, B: 400, A: 700, S: 1000 };

export interface QuestRecord {
  rank: Rank;
  status: "cleared" | "in-progress";
  skills: string[];
}

export interface LevelProgress {
  level: number;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number;
}

export const xpForQuest = (q: QuestRecord): number => (q.status === "cleared" ? RANK_XP[q.rank] : 0);

export const totalXp = (qs: QuestRecord[]): number => qs.reduce((sum, q) => sum + xpForQuest(q), 0);

export const xpRequiredForLevel = (n: number): number => (n <= 1 ? 0 : Math.round(100 * n ** 1.5));

export function levelFromXp(xp: number): number {
  let n = 1;
  while (xpRequiredForLevel(n + 1) <= xp) n++;
  return n;
}

export function levelProgress(xp: number): LevelProgress {
  const level = levelFromXp(xp);
  const currentLevelXp = xpRequiredForLevel(level);
  const nextLevelXp = xpRequiredForLevel(level + 1);
  return { level, xp, currentLevelXp, nextLevelXp, progress: (xp - currentLevelXp) / (nextLevelXp - currentLevelXp) };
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
