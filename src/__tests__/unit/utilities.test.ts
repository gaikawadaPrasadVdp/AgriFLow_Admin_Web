import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import { paginateArray, sortArray, usePagination } from '@/hooks/usePagination';
import { ApiError, formatApiErrorMessage } from '@/lib/api/errors';
import { formatQtl, formatQuintals, kgToQuintals, quintalsToKg } from '@/utils/units';
import validators, { sanitizeMobileInput } from '@/utils/validators';

describe('sanitizeMobileInput & validators (Postel + strict validation)', () => {
  it('normalizes +91, 91 prefix, leading 0, hyphens, and spaces cleanly to 10 digits', () => {
    expect(sanitizeMobileInput('+91 90000-00001')).toBe('9000000001');
    expect(sanitizeMobileInput('09000000001')).toBe('9000000001');
    expect(sanitizeMobileInput('919000000001')).toBe('9000000001');
    expect(sanitizeMobileInput('9187654321')).toBe('9187654321');
    // Allows intermediate 11th digit while typing 91+10 digits
    expect(sanitizeMobileInput('91900000000')).toBe('91900000000');
    expect(sanitizeMobileInput('98765432101')).toBe('9876543210');
  });

  it('validates phone, name, email, calendar dates, bank, IFSC, UPI, and passwords strictly', () => {
    expect(validators.phone('9000000001')).toBeNull();
    expect(validators.phone('0123456789')).toContain('cannot start with 0');
    expect(validators.phone('91900000000')).toContain('10 digits');

    expect(validators.name('Ramesh Kumar')).toBeNull();
    expect(validators.name('R')).toContain('at least 2');
    expect(validators.name('123Bad')).toContain('only contain letters');

    expect(validators.email('')).toBeNull();
    expect(validators.email('bad-email')).toBe('Invalid email address');
    expect(validators.email('mgr@agriflow.in')).toBeNull();

    expect(validators.date('2026-02-28')).toBeNull();
    expect(validators.date('2026-02-31')).toBe('Invalid calendar date');

    expect(validators.password('SuperAdmin123')).toBeNull();
    expect(validators.password('onlyletters')).toContain('one letter and one number');

    expect(validators.bankAccountNumber('12345678901')).toBeNull();
    expect(validators.bankAccountNumber('1234')).toContain('9-18 digits');
    expect(validators.ifscCode('SBIN0001234')).toBeNull();
    expect(validators.ifscCode('BAD')).toContain('Invalid IFSC');
    expect(validators.upiId('farmer@upi')).toBeNull();
    expect(validators.upiId('invalid')).toContain('Invalid UPI');
  });
});

describe('units conversion utilities', () => {
  it('converts quintals <-> kg accurately and handles empty/invalid values', () => {
    expect(quintalsToKg(2.5)).toBe(250);
    expect(quintalsToKg('')).toBe(0);
    expect(kgToQuintals(250, 2)).toBe(2.5);
    expect(kgToQuintals(null)).toBe(0);
    expect(formatQuintals(1000)).toBe('10 Quintals');
    expect(formatQtl(150, 1)).toBe('1.5 Qtl');
  });
});

describe('API error formatting', () => {
  it('formats Pydantic validation error details cleanly', () => {
    const err = new ApiError(422, 'Validation failed', null, [
      { loc: ['body', 'phone'], msg: 'must be 10 digits', type: 'value_error' },
      { loc: ['body', 'name'], msg: 'too short', type: 'value_error' },
    ]);
    expect(formatApiErrorMessage(err)).toBe('phone: must be 10 digits, name: too short');
    expect(formatApiErrorMessage(new Error('Network down'))).toBe('Network down');
    expect(formatApiErrorMessage('unknown')).toContain('unexpected error');
  });
});

describe('usePagination, sortArray, paginateArray & useDelayedLoading', () => {
  it('manages page resets on sort/pageSize changes and sorts/paginates deterministically', () => {
    const { result } = renderHook(() => usePagination(10, 'created_at', 'desc'));
    act(() => result.current.setPage(3));
    expect(result.current.page).toBe(3);

    act(() => result.current.toggleSort('name'));
    expect(result.current.sort).toBe('name');
    expect(result.current.order).toBe('asc');
    expect(result.current.page).toBe(1);

    act(() => result.current.setPage(2));
    act(() => result.current.setPageSize(20));
    expect(result.current.pageSize).toBe(20);
    expect(result.current.page).toBe(1);

    const rows = [
      { id: 1, name: 'Wheat', qty: 10 },
      { id: 2, name: 'Paddy', qty: 50 },
      { id: 3, name: 'Maize', qty: 25 },
    ];
    expect(sortArray(rows, 'qty', 'desc').map((r) => r.id)).toEqual([2, 3, 1]);
    expect(sortArray(rows, 'name', 'asc').map((r) => r.name)).toEqual(['Maize', 'Paddy', 'Wheat']);

    const paged = paginateArray(rows, 2, 2);
    expect(paged.items.map((r) => r.id)).toEqual([3]);
    expect(paged.pagination).toEqual({ page: 2, page_size: 2, total: 3, total_pages: 2 });
  });

  it('delays spinner visibility for 300ms and clears immediately when loading completes', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(
      ({ loading }) => useDelayedLoading(loading, 300),
      { initialProps: { loading: true } }
    );
    expect(result.current).toBe(false);

    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(result.current).toBe(false);

    act(() => {
      vi.advanceTimersByTime(60);
    });
    expect(result.current).toBe(true);

    rerender({ loading: false });
    expect(result.current).toBe(false);
    vi.useRealTimers();
  });
});
