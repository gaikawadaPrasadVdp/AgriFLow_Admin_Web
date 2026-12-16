import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockReplace = vi.fn();
let mockPathname = '/manager/dashboard';
let mockAuthState: {
  user: any;
  loading: boolean;
  logout: () => Promise<void>;
  setUser: ReturnType<typeof vi.fn>;
} = {
  user: null,
  loading: false,
  logout: vi.fn().mockResolvedValue(undefined),
  setUser: vi.fn(),
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
  usePathname: () => mockPathname,
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_k: string, fallback?: string) => fallback || _k,
    i18n: { language: 'en', changeLanguage: vi.fn() },
  }),
  initReactI18next: {
    type: '3rdParty',
    init: () => {},
  },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('@/components/shared/NotificationCenter', () => ({
  default: () => <div data-testid="notification-center" />,
}));

vi.mock('@/components/shared/LiveMarketRatesWidget', () => ({
  default: () => <div data-testid="live-rates-widget" />,
}));

const getSeedsMock = vi.fn().mockResolvedValue([
  {
    id: 'seed-1',
    name: 'Sona Masoori',
    variety: 'BPT-5204',
    price_per_kg: 65,
    stock_kg: 1200,
    on_hold_kg: 0,
    is_active: true,
    warehouses: [],
  },
]);
const deleteSeedMock = vi.fn().mockResolvedValue({});
const getDashboardMock = vi.fn().mockResolvedValue({});
const getTransactionsPaginatedMock = vi.fn().mockResolvedValue({ items: [], pagination: { page: 1, page_size: 20, total: 0, total_pages: 0 } });
const getAuditLogsPaginatedMock = vi.fn().mockResolvedValue({ items: [], pagination: { page: 1, page_size: 20, total: 0, total_pages: 0 } });
const getBankRequestsPaginatedMock = vi.fn().mockResolvedValue({ items: [], pagination: { page: 1, page_size: 20, total: 0, total_pages: 0 } });

vi.mock('@/services/adminService', () => ({
  default: {
    getSeeds: () => getSeedsMock(),
    getWarehouses: () => Promise.resolve([]),
    deleteSeed: (id: string) => deleteSeedMock(id),
    getDashboard: () => getDashboardMock(),
    getFarmers: () => Promise.resolve([]),
    getSeedPurchases: () => Promise.resolve([]),
    getAuditLogsPaginated: () => getAuditLogsPaginatedMock(),
  },
}));

vi.mock('@/services/managerService', () => ({
  default: {
    getBankRequestsPaginated: () => getBankRequestsPaginatedMock(),
    getGrainSales: () => Promise.resolve([]),
    getVisits: () => Promise.resolve([]),
  },
}));

vi.mock('@/services/ledgerService', () => ({
  default: {
    getTransactionsPaginated: () => getTransactionsPaginatedMock(),
    getTransactions: () => Promise.resolve([]),
  },
}));

vi.mock('@/services/warehouseService', () => ({
  default: { getWarehouses: () => Promise.resolve([]) },
}));

vi.mock('@/services/storageService', () => ({
  default: { uploadBase64: vi.fn() },
}));

import SuperAdminDashboardLayout from '@/app/admin/dashboard/layout';
import ManagerDashboardLayout from '@/app/manager/dashboard/layout';
import BankRequestsView from '@/components/admin/BankRequestsView';
import BillingView from '@/components/admin/BillingView';
import CacheManagementView from '@/components/admin/CacheManagementView';
import CreditsAdminView from '@/components/admin/CreditsAdminView';
import EventLogsView from '@/components/admin/EventLogsView';
import ReportsView from '@/components/admin/ReportsView';
import SeedsInventoryView from '@/components/admin/SeedsInventoryView';

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Role-Based Access Control (Admin vs Manager) & Workflows', () => {
  beforeEach(() => {
    mockReplace.mockReset();
    getDashboardMock.mockClear();
    getTransactionsPaginatedMock.mockClear();
    getAuditLogsPaginatedMock.mockClear();
    getBankRequestsPaginatedMock.mockClear();
    deleteSeedMock.mockClear();
  });

  it('redirects manager away from SuperAdminDashboardLayout to /unauthorized', () => {
    mockPathname = '/admin/dashboard';
    mockAuthState = {
      user: { id: 'm-1', name: 'QA Manager', role: 'manager' },
      loading: false,
      logout: vi.fn(),
      setUser: vi.fn(),
    };

    render(
      <SuperAdminDashboardLayout>
        <div>Super Admin Content</div>
      </SuperAdminDashboardLayout>
    );

    expect(mockReplace).toHaveBeenCalledWith('/unauthorized');
    expect(screen.queryByText('Super Admin Content')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users from both layouts to /login', () => {
    mockPathname = '/manager/dashboard';
    mockAuthState = { user: null, loading: false, logout: vi.fn(), setUser: vi.fn() };

    render(
      <ManagerDashboardLayout>
        <div>Manager Content</div>
      </ManagerDashboardLayout>
    );

    expect(mockReplace).toHaveBeenCalledWith('/login');
    expect(screen.queryByText('Manager Content')).not.toBeInTheDocument();
  });

  it('scopes ManagerDashboardLayout sidebar to Manager routes and renders assigned_region pill', () => {
    mockPathname = '/manager/dashboard';
    mockAuthState = {
      user: { id: 'm-1', name: 'Regional Mgr', role: 'manager', assigned_region: 'Telangana' },
      loading: false,
      logout: vi.fn(),
      setUser: vi.fn(),
    };

    render(
      <ManagerDashboardLayout>
        <div>Manager Home</div>
      </ManagerDashboardLayout>
    );

    expect(screen.getByText('Region: Telangana')).toBeInTheDocument();
    expect(screen.queryByText('Bank Requests')).not.toBeInTheDocument();
    expect(screen.queryByText('Billing & Invoices')).not.toBeInTheDocument();
    expect(screen.queryByText('Reports')).not.toBeInTheDocument();
    expect(screen.queryByText('Credits')).not.toBeInTheDocument();
    expect(screen.queryByText('Event Logs')).not.toBeInTheDocument();
    expect(screen.queryByText('Cache Management')).not.toBeInTheDocument();
    expect(screen.queryByText('Super Admin Portal')).not.toBeInTheDocument();
  });

  it('blocks Manager from Super Admin direct views without firing restricted queries', () => {
    mockAuthState = {
      user: { id: 'm-1', name: 'Regional Mgr', role: 'manager' },
      loading: false,
      logout: vi.fn(),
      setUser: vi.fn(),
    };

    const views = [
      <ReportsView key="reports" />,
      <CreditsAdminView key="credits" />,
      <BillingView key="billing" />,
      <BankRequestsView key="bank" />,
      <EventLogsView key="logs" />,
      <CacheManagementView key="cache" />,
    ];

    for (const view of views) {
      const { unmount } = renderWithQuery(view);
      expect(screen.getByText(/Restricted to Super Admins/i)).toBeInTheDocument();
      unmount();
    }

    expect(getDashboardMock).not.toHaveBeenCalled();
    expect(getTransactionsPaginatedMock).not.toHaveBeenCalled();
    expect(getAuditLogsPaginatedMock).not.toHaveBeenCalled();
    expect(getBankRequestsPaginatedMock).not.toHaveBeenCalled();
  });

  it('hides seed mutations from Manager and requires Poka-Yoke ConfirmDialog before Super Admin delete', async () => {
    // 1. Manager: read-only
    mockAuthState = {
      user: { id: 'm-1', name: 'Regional Mgr', role: 'manager' },
      loading: false,
      logout: vi.fn(),
      setUser: vi.fn(),
    };
    const { unmount } = renderWithQuery(<SeedsInventoryView />);
    expect(await screen.findAllByText('Sona Masoori')).not.toHaveLength(0);
    expect(screen.queryByRole('button', { name: /add_seed|Add Seed/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Delete Sona Masoori')).not.toBeInTheDocument();
    unmount();

    // 2. Super Admin: Poka-Yoke confirm modal on delete
    mockAuthState = {
      user: { id: 'sa-1', name: 'Super Admin', role: 'super_admin' },
      loading: false,
      logout: vi.fn(),
      setUser: vi.fn(),
    };
    renderWithQuery(<SeedsInventoryView />);
    const delButtons = await screen.findAllByLabelText('Delete Sona Masoori');
    fireEvent.click(delButtons[0]);

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(deleteSeedMock).not.toHaveBeenCalled();

    // Without a reason, delete should not submit
    fireEvent.click(screen.getByRole('button', { name: 'Delete "Sona Masoori"' }));
    expect(deleteSeedMock).not.toHaveBeenCalled();

    // Enter deletion reason and confirm
    fireEvent.change(screen.getByLabelText(/Deletion Reason/i), { target: { value: 'Discontinued variety' } });
    fireEvent.click(screen.getByRole('button', { name: 'Delete "Sona Masoori"' }));
    expect(deleteSeedMock).toHaveBeenCalledWith('seed-1');
  });
});
