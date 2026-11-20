import {
  MAX_PAGE,
  PAGE_SIZE,
  buildMeta,
  buildPage,
  normalisePage,
  pageQuery,
  paginateArray,
} from '../../src/common/pagination/pagination';

describe('pagination (GEN-05)', () => {
  it('fixes the limit at 10 and computes totalPages', () => {
    expect(buildMeta(0, 1)).toEqual({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
    expect(buildMeta(25, 2)).toEqual({ page: 2, limit: 10, total: 25, totalPages: 3 });
    expect(buildMeta(10, 1).totalPages).toBe(1);
  });

  it('normalises a missing, zero, negative or excessive page', () => {
    expect(normalisePage(undefined)).toBe(1);
    expect(normalisePage(null)).toBe(1);
    expect(normalisePage(0)).toBe(1);
    expect(normalisePage(-4)).toBe(1);
    expect(normalisePage(3)).toBe(3);
    expect(normalisePage(MAX_PAGE + 50)).toBe(MAX_PAGE);
  });

  it('computes skip/limit windows and wraps aggregation results with buildPage', () => {
    expect(pageQuery()).toEqual({ page: 1, limit: 10, skip: 0 });
    expect(pageQuery({ page: 3 })).toEqual({ page: 3, limit: 10, skip: 20 });
    expect(buildPage(['a', 'b'], 12, 2)).toEqual({
      data: ['a', 'b'],
      meta: { page: 2, limit: 10, total: 12, totalPages: 2 },
    });
  });

  it('slices an in-memory list with the same meta', () => {
    const items = Array.from({ length: 23 }, (_, index) => index);
    const first = paginateArray(items, 1);
    const third = paginateArray(items, 3);

    expect(first.data).toHaveLength(10);
    expect(third.data).toEqual([20, 21, 22]);
    expect(third.meta).toEqual({ page: 3, limit: 10, total: 23, totalPages: 3 });
  });
});
