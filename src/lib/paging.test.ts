import { describe, expect, it } from "vitest";
import { pageCount, pageRange, pagingStatus } from "./paging";

describe("pageRange", () => {
  it("cuts pages of three", () => {
    expect(pageRange(6, 0)).toEqual([0, 3]);
    expect(pageRange(6, 1)).toEqual([3, 6]);
  });

  it("wraps past the last page", () => {
    expect(pageRange(6, 2)).toEqual([0, 3]);
  });

  it("ends a short last page at the total", () => {
    expect(pageRange(7, 2)).toEqual([6, 7]);
  });
});

describe("pageCount", () => {
  it("rounds up", () => {
    expect(pageCount(6)).toBe(2);
    expect(pageCount(7)).toBe(3);
    expect(pageCount(3)).toBe(1);
  });
});

describe("pagingStatus", () => {
  it("reads one-based", () => {
    expect(pagingStatus(3, 6, 6)).toBe("Showing quests 4 to 6 of 6");
  });
});
