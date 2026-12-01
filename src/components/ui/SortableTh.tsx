'use client';

import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

export interface SortableThProps {
  label: string;
  column: string;
  currentSort: string;
  currentOrder: 'asc' | 'desc';
  onSort: (column: string) => void;
  className?: string;
  alignRight?: boolean;
}

export function SortableTh({
  label,
  column,
  currentSort,
  currentOrder,
  onSort,
  className = '',
  alignRight = false,
}: SortableThProps) {
  const isActive = currentSort === column;
  const ariaSort = isActive ? (currentOrder === 'asc' ? 'ascending' : 'descending') : 'none';

  return (
    <th aria-sort={ariaSort} className={className}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wider hover:text-primary-700 transition-colors select-none ${
          isActive ? 'text-primary-700' : ''
        } ${alignRight ? 'ml-auto' : ''}`}
      >
        <span>{label}</span>
        {isActive ? (
          currentOrder === 'asc' ? (
            <ArrowUp size={13} className="text-primary-600 shrink-0" />
          ) : (
            <ArrowDown size={13} className="text-primary-600 shrink-0" />
          )
        ) : (
          <ArrowUpDown size={12} className="text-gray-400 shrink-0 opacity-70" />
        )}
      </button>
    </th>
  );
}
