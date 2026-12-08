import { NextRequest, NextResponse } from 'next/server';
import {
  clearAuthCookies,
  getBackendBaseUrl,
  isAllowedPortalRole,
  setAuthCookies,
} from '@/lib/server/backendProxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const backendUrl = getBackendBaseUrl();

    const upstreamRes = await fetch(`${backendUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    const data = await upstreamRes.json().catch(() => null);

    if (!upstreamRes.ok) {
      return NextResponse.json(
        data || { success: false, error: { message: 'Login failed' } },
        { status: upstreamRes.status }
      );
    }

    const payload = (data && typeof data === 'object' && 'data' in data ? data.data : data) || {};
    const accessToken = payload.access_token as string | undefined;
    const refreshToken = payload.refresh_token as string | undefined;
    const expiresIn = payload.expires_in as number | undefined;
    const user = payload.user as { role?: string; status?: string } | undefined;

    if (!accessToken || !user) {
      return NextResponse.json(
        { success: false, error: { message: 'Invalid login response from backend.' } },
        { status: 502 }
      );
    }

    if (!isAllowedPortalRole(user.role)) {
      await fetch(`${backendUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      }).catch(() => {});

      const deniedRes = NextResponse.json(
        {
          success: false,
          error: {
            code: 'ROLE_DENIED',
            message: 'Access denied. Only Admins and Managers can sign in to this portal.',
          },
        },
        { status: 403 }
      );
      clearAuthCookies(deniedRes);
      return deniedRes;
    }

    if (user.status && user.status !== 'active') {
      await fetch(`${backendUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      }).catch(() => {});

      const inactiveRes = NextResponse.json(
        {
          success: false,
          error: {
            code: 'ACCOUNT_INACTIVE',
            message: `Account status is ${user.status}. Awaiting admin approval.`,
          },
        },
        { status: 403 }
      );
      clearAuthCookies(inactiveRes);
      return inactiveRes;
    }

    const response = NextResponse.json({
      success: true,
      data: {
        user,
        expires_in: expiresIn,
        token_type: payload.token_type || 'bearer',
      },
    });

    setAuthCookies(response, {
      accessToken,
      refreshToken: refreshToken || null,
      expiresIn: expiresIn ?? null,
    });

    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: { message: 'Authentication service unavailable.' } },
      { status: 502 }
    );
  }
}
