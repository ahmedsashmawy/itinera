/**
 * TODO(P1): replace with P1's Pagination primitive (`PLAN.md` 2.1). The shape
 * is fixed by `PLAN.md` 7 and `api-conventions.md` 5: `?page=` from 1, page
 * size always 10 (GEN-05), `{ data, meta: { page, limit, total, totalPages } }`.
 */
export const PAGE_SIZE = 10;

export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export function normalizePage(page: unknown): number {
  const n = Number(page ?? 1);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

export function pageSkip(page: number): number {
  return (page - 1) * PAGE_SIZE;
}

export function pageOf<T>(data: T[], page: number, total: number): Page<T> {
  return { data, meta: { page, limit: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) } };
}

/** For lists that are computed in memory (search ranking), not queried page by page. */
export function slicePage<T>(all: readonly T[], page: number): Page<T> {
  return pageOf(all.slice(pageSkip(page), pageSkip(page) + PAGE_SIZE), page, all.length);
}
