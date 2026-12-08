import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let mockCookieValues: Record<string, string> = {};

vi.mock('next/headers', () => ({
  cookies: () => ({
    get: (name: string) =>
      mockCookieValues[name] ? { name, value: mockCookieValues[name] } : undefined,
  }),
}));

import { POST as loginPost } from '@/app/api/v1/auth/login/route';
import { POST as refreshPost } from '@/app/api/v1/auth/refresh/route';
import { POST as logoutPost } from '@/app/api/v1/auth/logout/route';
import { GET as proxyGet } from '@/app/api/v1/[...path]/route';
import warehouseService from '@/services/warehouseService';

describe('Next.js FastAPI Auth Bridge & Compatibility', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockCookieValues = {};
  });

  it('stores bearer tokens in HttpOnly cookies on login and omits tokens from JSON body', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            access_token: 'jwt-access-123',
            refresh_token: 'jwt-refresh-456',
            token_type: 'bearer',
            expires_in: 900,
            user: {
              id: 'sa-1',
              name: 'Super Admin',
              phone: '9000000001',
              role: 'super_admin',
              status: 'active',
              first_login: false,
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const req = new NextRequest('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9000000001', password: 'secret' }),
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await loginPost(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.data.user.role).toBe('super_admin');
    expect(json.data.access_token).toBeUndefined();
    expect(json.data.refresh_token).toBeUndefined();
    expect(res.cookies.get('agriflow_access_token')?.value).toBe('jwt-access-123');
    expect(res.cookies.get('agriflow_access_token')?.httpOnly).toBe(true);
    expect(res.cookies.get('agriflow_refresh_token')?.value).toBe('jwt-refresh-456');
    expect(res.cookies.get('agriflow_refresh_token')?.httpOnly).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('rejects farmer role on login with 403 and revokes upstream token', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              access_token: 'farmer-jwt',
              refresh_token: 'farmer-refresh',
              expires_in: 900,
              user: { id: 'f-1', role: 'farmer', status: 'active' },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 }));

    const req = new NextRequest('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '9000000009', password: 'secret' }),
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await loginPost(req);
    expect(res.status).toBe(403);
    expect(res.cookies.get('agriflow_access_token')?.value).toBe('');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('refreshes session using HttpOnly refresh cookie and attaches Bearer header on proxy requests', async () => {
    mockCookieValues = {
      agriflow_refresh_token: 'refresh-old',
      agriflow_access_token: 'access-current',
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              access_token: 'access-new',
              refresh_token: 'refresh-new',
              expires_in: 900,
              user: { id: 'm-1', role: 'manager', status: 'active' },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: true, data: { id: 'm-1', role: 'manager' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const refreshRes = await refreshPost();
    const refreshJson = await refreshRes.json();
    expect(refreshRes.status).toBe(200);
    expect(refreshJson.data.access_token).toBeUndefined();
    expect(refreshRes.cookies.get('agriflow_access_token')?.value).toBe('access-new');
    expect(refreshRes.cookies.get('agriflow_refresh_token')?.value).toBe('refresh-new');

    const meReq = new NextRequest('http://localhost:3000/api/v1/users/me', { method: 'GET' });
    const meRes = await proxyGet(meReq, { params: { path: ['users', 'me'] } });
    expect(meRes.status).toBe(200);
    const [, meInit] = fetchSpy.mock.calls[1];
    expect((meInit?.headers as Headers).get('Authorization')).toBe('Bearer access-current');
  });

  it('clears cookies on logout and forwards Bearer token to FastAPI', async () => {
    mockCookieValues = { agriflow_access_token: 'access-to-revoke' };
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'ok' }), { status: 200 }));

    const req = new NextRequest('http://localhost:3000/api/v1/auth/logout', { method: 'POST' });
    const res = await logoutPost(req);
    expect(res.status).toBe(200);
    expect(res.cookies.get('agriflow_access_token')?.value).toBe('');
    expect(res.cookies.get('agriflow_refresh_token')?.value).toBe('');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/v1\/auth\/logout$/),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer access-to-revoke' }),
      })
    );
  });

  it('loads warehouse stock from GET /warehouses/{id}/inventory', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: [{ id: 'inv-1', warehouse_id: 'wh-1', grain_type: 'Rice', quantity_kg: '1250.5' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const inv = await warehouseService.getWarehouseInventory('wh-1');
    expect(inv).toEqual([
      { id: 'inv-1', warehouse_id: 'wh-1', grain_type: 'Rice', quantity_kg: 1250.5 },
    ]);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/warehouses/wh-1/inventory'),
      expect.any(Object)
    );
  });
});
