import { RANKS, type Rank } from "./leveling";

// The order quests are listed in: E dropped (not listed, no XP), then rank S→D, newest first, then title.
export const questOrder = <T extends { data: { rank: Rank; date: Date; title: string } }>(entries: T[]): T[] =>
  entries
    .filter((q) => q.data.rank !== "E")
    .sort(
      (a, b) =>
        RANKS.indexOf(b.data.rank) - RANKS.indexOf(a.data.rank) ||
        b.data.date.getTime() - a.data.date.getTime() ||
        a.data.title.localeCompare(b.data.title),
    );
