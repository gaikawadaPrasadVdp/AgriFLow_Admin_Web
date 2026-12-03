import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from '@/app/login/page';
import DashboardRedirectPage from '@/app/dashboard/page';
import authService from '@/services/authService';
import { apiClient } from '@/lib/api/client';

const mockReplace = vi.fn();
const mockLogin = vi.fn();

let mockAuthState: {
  user: any;
  loading: boolean;
  login: typeof mockLogin;
} = {
  user: null,
  loading: false,
  login: mockLogin,
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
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

vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

describe('Login & Dashboard Redirect Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState = {
      user: null,
      loading: false,
      login: mockLogin,
    };
  });

  it('does not flag requirePasswordChange even when backend returns first_login: true', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      user: {
        id: 'sa-1',
        name: 'Test Admin',
        phone: '9000000001',
        role: 'super_admin',
        status: 'active',
        first_login: true,
      },
    });

    const res = await authService.login('9000000001', 'SuperAdminPass123');
    expect(res.requirePasswordChange).toBe(false);
    expect(res.user.role).toBe('super_admin');
    postSpy.mockRestore();
  });

  it('redirects super_admin straight to /admin/dashboard after login without Change Password screen', async () => {
    mockLogin.mockResolvedValueOnce({
      user: {
        id: 'sa-1',
        name: 'Test Super Admin',
        phone: '9000000001',
        role: 'super_admin',
        first_login: true,
      },
      requirePasswordChange: false,
    });

    render(<LoginPage />);

    fireEvent.change(screen.getByPlaceholderText('Enter 10-digit mobile number'), {
      target: { value: '9000000001' },
    });
    fireEvent.change(screen.getByPlaceholderText('password_placeholder'), {
      target: { value: 'SuperAdminPass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('9000000001', 'SuperAdminPass123', false);
      expect(mockReplace).toHaveBeenCalledWith('/admin/dashboard');
    });
    expect(screen.queryByText('Change Password Required')).not.toBeInTheDocument();
  });

  it('redirects manager straight to /manager/dashboard after login', async () => {
    mockLogin.mockResolvedValueOnce({
      user: {
        id: 'm-1',
        name: 'Regional Manager',
        phone: '9000000002',
        role: 'manager',
        first_login: true,
      },
      requirePasswordChange: false,
    });

    render(<LoginPage />);

    fireEvent.change(screen.getByPlaceholderText('Enter 10-digit mobile number'), {
      target: { value: '9000000002' },
    });
    fireEvent.change(screen.getByPlaceholderText('password_placeholder'), {
      target: { value: 'ManagerPass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/manager/dashboard');
    });
    expect(screen.queryByText('Change Password Required')).not.toBeInTheDocument();
  });

  it('redirects already-authenticated /login visitors and /dashboard visitors by role', () => {
    mockAuthState.user = { id: 'sa-1', role: 'super_admin' };
    const { unmount } = render(<LoginPage />);
    expect(mockReplace).toHaveBeenCalledWith('/admin/dashboard');
    unmount();

    mockReplace.mockClear();
    mockAuthState.user = { id: 'm-1', role: 'manager' };
    const { unmount: unmountDash } = render(<DashboardRedirectPage />);
    expect(mockReplace).toHaveBeenCalledWith('/manager/dashboard');
    unmountDash();

    mockReplace.mockClear();
    mockAuthState.user = null;
    render(<DashboardRedirectPage />);
    expect(mockReplace).toHaveBeenCalledWith('/login');
  });
});
