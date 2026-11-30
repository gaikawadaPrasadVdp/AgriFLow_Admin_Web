'use client';

import { useCallback, useState } from 'react';
import type { PaginationMeta } from '@/lib/api/client';

export function usePagination(initialPageSize = 20) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);

  const setPageSize = useCallback((nextSize: number) => {
    setPageSizeState(nextSize);
    setPage(1);
  }, []);

  const resetPage = useCallback(() => {
    setPage(1);
  }, []);

  return { page, pageSize, setPage, setPageSize, resetPage };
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
