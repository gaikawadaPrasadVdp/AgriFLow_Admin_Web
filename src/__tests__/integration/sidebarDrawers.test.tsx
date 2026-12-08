import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockReplace = vi.fn();
let mockPathname = '/admin/dashboard';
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

const getUnreadCountMock = vi.fn().mockResolvedValue(4);
vi.mock('@/services/notificationService', () => ({
  default: {
    getUnreadCount: () => getUnreadCountMock(),
  },
}));

import SuperAdminDashboardLayout from '@/app/admin/dashboard/layout';
import ManagerDashboardLayout from '@/app/manager/dashboard/layout';

describe('Admin and Manager Sidebar Drawers', () => {
  beforeEach(() => {
    mockReplace.mockReset();
    getUnreadCountMock.mockClear();
  });

  it('renders exact Admin sidebar groups, labels, order, and excludes extra items', () => {
    mockPathname = '/admin/dashboard/op/seed-purchases/order-123';
    mockAuthState = {
      user: { id: 'sa-1', name: 'Super Admin', role: 'super_admin' },
      loading: false,
      logout: vi.fn(),
      setUser: vi.fn(),
    };

    render(
      <SuperAdminDashboardLayout>
        <div>Admin Content</div>
      </SuperAdminDashboardLayout>
    );

    const aside = screen.getByLabelText('Admin sidebar navigation');
    const navLinks = within(aside).getAllByRole('link');
    const linkLabels = navLinks.map((el) => el.textContent?.trim());

    expect(linkLabels).toEqual([
      'Dashboard',
      'Seed Purchase',
      'Seeds Inventory',
      'Warehouse',
      'Booking Slot',
      'Billing & Invoices',
      'Farm Visits',
      'Grain Sales',
      'Market Rates',
      'Reports & Analytics',
      'Event Logs',
      'Managers',
      'Farmers',
      'Credits',
      'My Account',
      'Settings',
    ]);

    expect(within(aside).getByText('Overview')).toBeInTheDocument();
    expect(within(aside).getByText('Operations')).toBeInTheDocument();
    expect(within(aside).getByText('Administration')).toBeInTheDocument();
    expect(within(aside).getByText('Account')).toBeInTheDocument();
    expect(within(aside).getByRole('button', { name: /Log out/i })).toBeInTheDocument();

    // Removed items
    expect(within(aside).queryByText('Cache Management')).not.toBeInTheDocument();
    expect(within(aside).queryByText('Bank Requests')).not.toBeInTheDocument();
    expect(within(aside).queryByText('Crops & Cycles')).not.toBeInTheDocument();
    expect(within(aside).queryByText('Notifications')).not.toBeInTheDocument();
    expect(within(aside).queryByText('Help & Support')).not.toBeInTheDocument();

    // Nested route active-link highlighting
    const seedPurchaseLink = within(aside).getByRole('link', { name: 'Seed Purchase' });
    expect(seedPurchaseLink).toHaveClass('active');

    // Header notification bell preserved
    expect(screen.getByTestId('notification-center')).toBeInTheDocument();
  });

  it('renders exact Manager sidebar groups, labels, order, real unread badge, and excludes Admin items', async () => {
    mockPathname = '/manager/dashboard/visits/v-42';
    mockAuthState = {
      user: { id: 'm-1', name: 'Regional Mgr', role: 'manager', assigned_region: 'Telangana' },
      loading: false,
      logout: vi.fn(),
      setUser: vi.fn(),
    };

    render(
      <ManagerDashboardLayout>
        <div>Manager Content</div>
      </ManagerDashboardLayout>
    );

    const aside = screen.getByLabelText('Manager sidebar navigation');
    const navLinks = within(aside).getAllByRole('link');
    const linkLabels = navLinks.map((el) => el.textContent?.replace(/\d+$/, '').trim());

    expect(linkLabels).toEqual([
      'Dashboard',
      'Seed Purchase',
      'Seeds Inventory',
      'Warehouse',
      'Booking Slot',
      'Farm Visits',
      'Grain Sales',
      'Market Rates',
      'Farmers',
      'Notifications',
      'My Account',
      'Settings',
      'Help & Support',
    ]);

    expect(within(aside).getByText('Overview')).toBeInTheDocument();
    expect(within(aside).getByText('Operations')).toBeInTheDocument();
    expect(within(aside).queryByText('Administration')).not.toBeInTheDocument();
    expect(within(aside).getByText('Account')).toBeInTheDocument();
    expect(within(aside).getByRole('button', { name: /Log out/i })).toBeInTheDocument();

    // Real unread count badge
    await waitFor(() => {
      expect(within(aside).getByText('4')).toBeInTheDocument();
    });

    // Removed items
    expect(within(aside).queryByText('Billing & Invoices')).not.toBeInTheDocument();
    expect(within(aside).queryByText('Reports & Analytics')).not.toBeInTheDocument();
    expect(within(aside).queryByText('Event Logs')).not.toBeInTheDocument();
    expect(within(aside).queryByText('Managers')).not.toBeInTheDocument();
    expect(within(aside).queryByText('Credits')).not.toBeInTheDocument();
    expect(within(aside).queryByText('Bank Requests')).not.toBeInTheDocument();

    // Nested route active-link highlighting
    const farmVisitsLink = within(aside).getByRole('link', { name: 'Farm Visits' });
    expect(farmVisitsLink).toHaveClass('active');
  });

  it('redirects Manager opening Admin-only URLs under /manager/dashboard to /unauthorized', () => {
    mockAuthState = {
      user: { id: 'm-1', name: 'Regional Mgr', role: 'manager' },
      loading: false,
      logout: vi.fn(),
      setUser: vi.fn(),
    };

    for (const restrictedPath of [
      '/manager/dashboard/billing',
      '/manager/dashboard/reports',
      '/manager/dashboard/event-logs',
      '/manager/dashboard/credits',
      '/manager/dashboard/cache',
      '/manager/dashboard/bank-requests',
    ]) {
      mockReplace.mockReset();
      mockPathname = restrictedPath;
      const { unmount } = render(
        <ManagerDashboardLayout>
          <div>Restricted Content</div>
        </ManagerDashboardLayout>
      );
      expect(mockReplace).toHaveBeenCalledWith('/unauthorized');
      expect(screen.queryByText('Restricted Content')).not.toBeInTheDocument();
      unmount();
    }
  });
});
