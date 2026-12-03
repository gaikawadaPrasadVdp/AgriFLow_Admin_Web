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

vi.mock('@/services/ledgerService', () => ({
  default: {
    getTransactionsPaginated: vi.fn().mockResolvedValue({
      items: [],
      pagination: { page: 1, page_size: 20, total: 0, total_pages: 0 },
    }),
    createTransaction: (...args: any[]) => createTransactionMock(...args),
    processPayment: vi.fn().mockResolvedValue({}),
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
});
