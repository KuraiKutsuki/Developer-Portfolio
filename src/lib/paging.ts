// Paging for the Quests section: which cards a page shows, and what the live region says.

/** The [start, end) card indices of a page; the page wraps past the last one. */
export function pageRange(total: number, page: number, size = 3): [start: number, end: number] {
  const start = (page % pageCount(total, size)) * size;
  return [start, Math.min(start + size, total)];
}

export const pageCount = (total: number, size = 3): number => Math.max(1, Math.ceil(total / size));

export const pagingStatus = (start: number, end: number, total: number): string =>
  `Showing quests ${start + 1} to ${end} of ${total}`;
