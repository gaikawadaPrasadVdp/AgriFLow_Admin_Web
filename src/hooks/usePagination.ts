'use client';

import { useCallback, useState } from 'react';
import type { PaginationMeta } from '@/lib/api/client';

export type SortOrder = 'asc' | 'desc';

export function usePagination(
  initialPageSize = 20,
  initialSort = 'created_at',
  initialOrder: SortOrder = 'desc'
) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);
  const [sort, setSort] = useState(initialSort);
  const [order, setOrder] = useState<SortOrder>(initialOrder);

  const setPageSize = useCallback((nextSize: number) => {
    setPageSizeState(nextSize);
    setPage(1);
  }, []);

  const resetPage = useCallback(() => {
    setPage(1);
  }, []);

  const toggleSort = useCallback(
    (column: string) => {
      if (sort === column) {
        setOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSort(column);
        setOrder('asc');
      }
      setPage(1);
    },
    [sort]
  );

  const setSortOrder = useCallback((nextSort: string, nextOrder: SortOrder) => {
    setSort(nextSort);
    setOrder(nextOrder);
    setPage(1);
  }, []);

  return {
    page,
    pageSize,
    sort,
    order,
    setPage,
    setPageSize,
    resetPage,
    toggleSort,
    setSortOrder,
  };
}

export function sortArray<T extends Record<string, any>>(
  items: T[],
  field: string,
  order: SortOrder
): T[] {
  if (!field) return items;
  const dir = order === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const va = a?.[field];
    const vb = b?.[field];
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    const na = Number(va);
    const nb = Number(vb);
    if (!Number.isNaN(na) && !Number.isNaN(nb) && typeof va !== 'boolean' && typeof vb !== 'boolean') {
      return (na - nb) * dir;
    }
    return String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: 'base' }) * dir;
  });
}

export function paginateArray<T>(
  items: T[],
  page: number,
  pageSize: number
): { items: T[]; pagination: PaginationMeta } {
  const total = items.length;
  const totalPages = total > 0 ? Math.ceil(total / Math.max(1, pageSize)) : 0;
  const safePage = totalPages > 0 ? Math.min(page, totalPages) : 1;
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    pagination: {
      page: safePage,
      page_size: pageSize,
      total,
      total_pages: totalPages,
    },
  };
}
