import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient, { removeAuthToken, setAuthTokens } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import authService from '@/services/authService';

describe('apiClient & authService integration', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('attaches bearer token, unwraps paginated envelopes, and forwards query params', async () => {
    setAuthTokens('access-123', 'refresh-456', false);
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: [{ id: '1', name: 'Farmer One' }],
          pagination: { page: 2, page_size: 10, total: 11, total_pages: 2 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const res = await apiClient.getPaginated('/farmers', { page: 2, page_size: 10, search: '' });
    expect(res.data).toHaveLength(1);
    expect(res.pagination.total_pages).toBe(2);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/farmers?page=2&page_size=10');
    expect((init as RequestInit).headers).toMatchObject({ Authorization: 'Bearer access-123' });
  });

  it('refreshes expired access token on 401 and retries original request once', async () => {
    setAuthTokens('expired-token', 'valid-refresh', true);

    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'Token expired' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: { access_token: 'fresh-access-token', refresh_token: 'fresh-refresh' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { id: 'u-1', role: 'manager' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );

    const me = await apiClient.get<{ id: string; role: string }>('/users/me');
    expect(me).toEqual({ id: 'u-1', role: 'manager' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(localStorage.getItem('agro_token')).toBe('fresh-access-token');
  });

  it('surfaces FastAPI validation errors cleanly via ApiError', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: {
              errors: [{ loc: ['body', 'amount'], msg: 'Value error, must be > 0', type: 'value_error' }],
            },
          },
        }),
        { status: 422, headers: { 'content-type': 'application/json' } }
      )
    );

    await expect(apiClient.post('/transactions', { amount: -1 })).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      message: 'amount: must be > 0',
    } satisfies Partial<ApiError>);
  });

  it('blocks farmer accounts from signing into the Admin & Manager portal', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            access_token: 'farmer-jwt',
            refresh_token: 'farmer-rt',
            user: { id: 'f-1', name: 'Farmer', role: 'farmer', status: 'active' },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    await expect(authService.login('9000000009', 'Password123', true)).rejects.toThrow(
      'Access denied. Only Admins and Managers can sign in to this portal.'
    );
    expect(sessionStorage.getItem('agro_token')).toBeNull();
    expect(localStorage.getItem('agro_token')).toBeNull();
  });

  it('clears tokens and user cache cleanly on logout', async () => {
    setAuthTokens('tok', 'ref', true);
    sessionStorage.setItem('agro_user', '{"id":"1"}');
    localStorage.setItem('agro_user', '{"id":"1"}');

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await authService.logout();

    expect(sessionStorage.getItem('agro_token')).toBeNull();
    expect(localStorage.getItem('agro_token')).toBeNull();
    expect(sessionStorage.getItem('agro_user')).toBeNull();
    expect(localStorage.getItem('agro_user')).toBeNull();
    removeAuthToken();
  });
});
