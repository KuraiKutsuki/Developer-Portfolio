import { describe, it, expect } from "vitest";
import { questOrder } from "./quests";
import type { Rank } from "./leveling";

const e = (title: string, rank: Rank, date: string) => ({ data: { title, rank, date: new Date(date) } });
const titles = (xs: { data: { title: string } }[]) => xs.map((x) => x.data.title);

describe("questOrder", () => {
  it("drops E-ranked quests", () => {
    expect(titles(questOrder([e("a", "E", "2026-01-01"), e("b", "B", "2026-01-01")]))).toEqual(["b"]);
  });
  it("puts higher ranks first", () => {
    const out = questOrder([e("b", "B", "2026-12-01"), e("s", "S", "2020-01-01"), e("a", "A", "2026-06-01")]);
    expect(titles(out)).toEqual(["s", "a", "b"]);
  });
  it("puts newer quests first within a rank", () => {
    expect(titles(questOrder([e("old", "S", "2026-10-01"), e("new", "S", "2026-11-01")]))).toEqual(["new", "old"]);
  });
  it("sorts equal rank and date by title", () => {
    expect(titles(questOrder([e("Saro", "B", "2026-06-01"), e("Bayani", "B", "2026-06-01")]))).toEqual(["Bayani", "Saro"]);
  });
  it("does not change the input", () => {
    const input = [e("b", "B", "2026-01-01"), e("s", "S", "2026-01-01")];
    questOrder(input);
    expect(titles(input)).toEqual(["b", "s"]);
  });
});
