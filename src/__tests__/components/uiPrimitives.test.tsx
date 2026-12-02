import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BreadcrumbBar } from '@/components/shared/BreadcrumbBar';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { Tooltip } from '@/components/ui/Tooltip';
import { WorkflowStepper } from '@/components/ui/WorkflowStepper';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('19 UI/UX Primitives', () => {
  it('renders ConfirmDialog with Poka-Yoke alertdialog semantics, feedforward items, and Escape close', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmDialog
        isOpen
        title="Confirm Ledger Payment"
        description="Mark pending payout completed?"
        confirmLabel="Mark Paid (₹4,900)"
        variant="primary"
        previewItems={[
          { label: 'Farmer', value: 'Audit Test Farmer' },
          { label: 'Amount', value: '₹4,900' },
        ]}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Audit Test Farmer')).toBeInTheDocument();
    expect(screen.getByText('₹4,900')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mark Paid (₹4,900)' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('displays Tooltip only after ~300ms hover delay and aligns top-end cleanly', () => {
    vi.useFakeTimers();
    render(
      <Tooltip content="Live market rates" delayMs={300} position="top-end">
        <button type="button">Rates</button>
      </Tooltip>
    );

    const btn = screen.getByRole('button', { name: 'Rates' });
    fireEvent.mouseEnter(btn);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(310);
    });
    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent('Live market rates');
    expect(tip.className).toContain('right-0');

    fireEvent.mouseLeave(btn);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('renders WorkflowStepper stages accurately for active, completed, and rejected lifecycles', () => {
    const steps = [
      { key: 'pending', label: 'Submitted' },
      { key: 'received', label: 'Received' },
      { key: 'approved', label: 'Approved' },
      { key: 'paid', label: 'Paid' },
    ];

    const { rerender } = render(<WorkflowStepper steps={steps} currentKey="approved" />);
    expect(screen.getByLabelText('Workflow progress')).toBeInTheDocument();
    expect(screen.getByText('Submitted')).toBeInTheDocument();
    expect(screen.getByText('Paid').className).toContain('text-gray-400');

    rerender(<WorkflowStepper steps={steps} currentKey="rejected" />);
    expect(screen.getByText('Submitted').className).toContain('text-red-600');
  });

  it('handles PaginationBar page navigation, rows-per-page changes, and 300ms delayed spinner', () => {
    vi.useFakeTimers();
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();

    render(
      <PaginationBar
        page={2}
        pageSize={20}
        total={95}
        totalPages={5}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        isFetching
      />
    );

    expect(screen.getByText('21–40')).toBeInTheDocument();
    expect(screen.queryByText('Updating…')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(310);
    });
    expect(screen.getByText('Updating…')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Next page'));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.change(screen.getByLabelText('Rows per page'), { target: { value: '50' } });
    expect(onPageSizeChange).toHaveBeenCalledWith(50);
    vi.useRealTimers();
  });

  it('renders BreadcrumbBar role trail cleanly for Admin and Manager routes', () => {
    const { rerender } = render(
      <BreadcrumbBar pathname="/admin/dashboard/op/grain-sales" roleLabel="Super Admin" rootHref="/admin/dashboard" />
    );
    expect(screen.getByText('Super Admin')).toBeInTheDocument();
    expect(screen.getByText('Operations')).toBeInTheDocument();
    expect(screen.getByText('Grain Sales')).toHaveAttribute('aria-current', 'page');

    rerender(
      <BreadcrumbBar pathname="/manager/dashboard/booking-slots" roleLabel="Manager" rootHref="/manager/dashboard" />
    );
    expect(screen.getByText('Manager')).toBeInTheDocument();
    expect(screen.getByText('Booking Slots')).toHaveAttribute('aria-current', 'page');
  });
});
