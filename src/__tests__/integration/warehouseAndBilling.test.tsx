import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUser = {
  id: 'admin-1',
  name: 'Super Admin',
  role: 'super_admin',
  status: 'active',
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_k: string, fallback?: string) => fallback || _k,
    i18n: { language: 'en', changeLanguage: vi.fn() },
  }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
}));

const updateWarehouseMock = vi.fn().mockResolvedValue({});
const deleteWarehouseMock = vi.fn().mockResolvedValue({});
const deleteSlotMock = vi.fn().mockResolvedValue({});

vi.mock('@/services/warehouseService', () => ({
  default: {
    getWarehouses: vi.fn().mockResolvedValue([
      {
        id: 'wh-1',
        name: 'Central Depot',
        address: 'Guntur Main Road',
        total_capacity_kg: 10000,
        current_load_kg: 2500,
        is_active: true,
        inventory: [],
      },
    ]),
    getWarehouseSlotsList: vi.fn().mockResolvedValue([
      {
        id: 'slot-1',
        slot_date: '2026-12-15',
        start_time: '09:00',
        end_time: '11:00',
        capacity_kg: 1000,
        booked_kg: 200,
        status: 'available',
      },
    ]),
    createWarehouse: vi.fn().mockResolvedValue({}),
    updateWarehouse: (...args: any[]) => updateWarehouseMock(...args),
    deleteWarehouse: (...args: any[]) => deleteWarehouseMock(...args),
    deleteSlot: (...args: any[]) => deleteSlotMock(...args),
    addInventory: vi.fn().mockResolvedValue({}),
    createSlot: vi.fn().mockResolvedValue({}),
  },
}));

const createTransactionMock = vi.fn().mockResolvedValue({ id: 'tx-new' });
const processPaymentMock = vi.fn().mockResolvedValue({});
const getTransactionsPaginatedMock = vi.fn().mockResolvedValue({
  items: [
    {
      id: 'tx-1',
      invoice_number: 'INV-20261203-0001',
      farmer_id: 'farmer-1',
      farmer_name: 'Ramesh Rao',
      amount: 1850,
      direction: 'debit',
      reference_type: 'billing',
      status: 'pending',
      created_at: '2026-12-03T10:00:00Z',
    },
  ],
  pagination: { page: 1, page_size: 20, total: 1, total_pages: 1 },
});

vi.mock('@/services/ledgerService', () => ({
  default: {
    getTransactionsPaginated: (...args: any[]) => getTransactionsPaginatedMock(...args),
    createTransaction: (...args: any[]) => createTransactionMock(...args),
    processPayment: (...args: any[]) => processPaymentMock(...args),
  },
}));

vi.mock('@/services/adminService', () => ({
  default: {
    getFarmers: vi.fn().mockResolvedValue([
      { id: 'farmer-1', name: 'Ramesh Rao', phone: '9876543210' },
    ]),
  },
}));

import WarehouseView from '@/components/admin/WarehouseView';
import BillingView from '@/components/admin/BillingView';

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('WarehouseView CRUD & BillingView Log Transaction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens Edit Warehouse modal, validates, and calls updateWarehouse', async () => {
    renderWithQuery(<WarehouseView />);
    const editBtn = await screen.findByLabelText('Edit Central Depot');
    fireEvent.click(editBtn);

    expect(screen.getByText('Edit Warehouse')).toBeInTheDocument();
    const nameInput = screen.getByDisplayValue('Central Depot');
    fireEvent.change(nameInput, { target: { value: 'Central Depot Updated' } });

    const form = document.getElementById('warehouse-form') as HTMLFormElement;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(updateWarehouseMock).toHaveBeenCalledWith(
        'wh-1',
        expect.objectContaining({
          name: 'Central Depot Updated',
          address: 'Guntur Main Road',
          total_capacity_kg: 10000,
          is_active: true,
        })
      );
    });
  });

  it('confirms and deletes a warehouse via ConfirmDialog', async () => {
    renderWithQuery(<WarehouseView />);
    const deleteBtn = await screen.findByLabelText('Delete Central Depot');
    fireEvent.click(deleteBtn);

    expect(screen.getByText('Delete Warehouse')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(deleteWarehouseMock).toHaveBeenCalledWith('wh-1');
    });
  });

  it('validates and submits Log Transaction in BillingView', async () => {
    renderWithQuery(<BillingView />);
    const logBtn = await screen.findByRole('button', { name: /Log Transaction/i });
    fireEvent.click(logBtn);

    // Submit empty form -> shows inline FieldError for farmer & amount
    const form = document.getElementById('log-tx-form') as HTMLFormElement;
    fireEvent.submit(form);

    expect(await screen.findByText('Please select a farmer')).toBeInTheDocument();
    expect(screen.getByText('Amount is required')).toBeInTheDocument();
    expect(createTransactionMock).not.toHaveBeenCalled();

    // Fill valid fields
    const farmerSelect = await screen.findByRole('option', { name: 'Ramesh Rao (9876543210)' });
    fireEvent.change(farmerSelect.parentElement as HTMLSelectElement, {
      target: { value: 'farmer-1' },
    });
    const amountInput = screen.getByPlaceholderText('e.g. 2500');
    fireEvent.change(amountInput, { target: { value: '2500' } });

    fireEvent.submit(form);

    await waitFor(() => {
      expect(createTransactionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          farmer_id: 'farmer-1',
          amount: 2500,
          direction: 'credit',
          reference_type: 'billing',
          status: 'pending',
        })
      );
    });
  });

  it('filters transactions by date range and settles pending payment with UPI details', async () => {
    renderWithQuery(<BillingView />);

    await screen.findAllByText('INV-20261203-0001');

    // Date filter updates API query params
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-03' } });

    await waitFor(() => {
      expect(getTransactionsPaginatedMock).toHaveBeenCalledWith(
        expect.objectContaining({
          from_date: '2026-12-01',
          to_date: '2026-12-03',
        })
      );
    });

    // Open Settle Payment modal
    const markPaidBtns = screen.getAllByRole('button', { name: 'Mark Paid' });
    fireEvent.click(markPaidBtns[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Switch method to UPI -> submit empty -> shows UPI & UTR validation errors
    const methodSelect = screen.getByDisplayValue('Cash');
    fireEvent.change(methodSelect, { target: { value: 'upi' } });
    const settleForm = document.getElementById('settle-payment-form') as HTMLFormElement;
    fireEvent.submit(settleForm);

    expect(await screen.findByText('Enter the UPI ID or sender number.')).toBeInTheDocument();
    expect(screen.getByText('Enter the payment reference number.')).toBeInTheDocument();
    expect(processPaymentMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText('e.g. farmer@okaxis or 9876543210'), {
      target: { value: 'ramesh@okaxis' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. UTR412398761234'), {
      target: { value: 'UTR9988776655' },
    });
    fireEvent.change(screen.getByPlaceholderText('Optional settlement note...'), {
      target: { value: 'Settled via desk UPI' },
    });

    fireEvent.submit(settleForm);

    await waitFor(() => {
      expect(processPaymentMock).toHaveBeenCalledWith(
        'tx-1',
        expect.objectContaining({
          payment_method: 'upi',
          upi_id: 'ramesh@okaxis',
          reference_number: 'UTR9988776655',
          description: 'Settled via desk UPI',
        })
      );
    });
  });
});
