import { NextResponse } from 'next/server';
import {
  clearAuthCookies,
  getBackendBaseUrl,
  getStoredTokens,
  isAllowedPortalRole,
  setAuthCookies,
} from '@/lib/server/backendProxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  const { refreshToken } = getStoredTokens();

  if (!refreshToken) {
    const res = NextResponse.json(
      { success: false, error: { message: 'Session expired. Please sign in again.' } },
      { status: 401 }
    );
    clearAuthCookies(res);
    return res;
  }

  try {
    const backendUrl = getBackendBaseUrl();
    const upstreamRes = await fetch(`${backendUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: 'no-store',
    });

    const data = await upstreamRes.json().catch(() => null);

    if (!upstreamRes.ok) {
      const res = NextResponse.json(
        data || { success: false, error: { message: 'Session refresh failed.' } },
        { status: upstreamRes.status === 401 ? 401 : 401 }
      );
      clearAuthCookies(res);
      return res;
    }

    const payload = (data && typeof data === 'object' && 'data' in data ? data.data : data) || {};
    const accessToken = payload.access_token as string | undefined;
    const nextRefreshToken = (payload.refresh_token as string | undefined) || refreshToken;
    const expiresIn = payload.expires_in as number | undefined;
    const user = payload.user as { role?: string } | undefined;

    if (!accessToken || (user?.role && !isAllowedPortalRole(user.role))) {
      const res = NextResponse.json(
        { success: false, error: { message: 'Session is no longer valid.' } },
        { status: 401 }
      );
      clearAuthCookies(res);
      return res;
    }

    const response = NextResponse.json({
      success: true,
      data: {
        user: user || null,
        expires_in: expiresIn,
        token_type: payload.token_type || 'bearer',
      },
    });

    setAuthCookies(response, {
      accessToken,
      refreshToken: nextRefreshToken,
      expiresIn: expiresIn ?? null,
    });

    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: { message: 'Failed to reach authentication service.' } },
      { status: 502 }
    );
  }
}
