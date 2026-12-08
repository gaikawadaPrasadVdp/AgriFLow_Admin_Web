import { randomUUID } from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export const ACCESS_TOKEN_COOKIE = 'agriflow_access_token';
export const REFRESH_TOKEN_COOKIE = 'agriflow_refresh_token';
export const CSRF_TOKEN_COOKIE = 'agriflow_csrf_token';

const ALLOWED_PORTAL_ROLES = new Set(['manager', 'super_admin']);

export function getBackendBaseUrl(): string {
  return (
    process.env.BACKEND_API_URL || 'https://agriflow-backend-760e.onrender.com'
  ).replace(/\/+$/, '');
}

export function isAllowedPortalRole(role?: string | null): boolean {
  return Boolean(role && ALLOWED_PORTAL_ROLES.has(role));
}

export function setAuthCookies(
  response: NextResponse,
  tokens: {
    accessToken: string;
    refreshToken?: string | null;
    expiresIn?: number | null;
  }
): void {
  const isProd = process.env.NODE_ENV === 'production';
  const accessMaxAge =
    typeof tokens.expiresIn === 'number' && tokens.expiresIn > 0
      ? tokens.expiresIn
      : 60 * 15;

  response.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: isProd,
    maxAge: accessMaxAge,
  });

  if (tokens.refreshToken) {
    response.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: isProd,
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  response.cookies.set(CSRF_TOKEN_COOKIE, randomUUID(), {
    httpOnly: false,
    sameSite: 'lax',
    path: '/',
    secure: isProd,
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function clearAuthCookies(response: NextResponse): void {
  const isProd = process.env.NODE_ENV === 'production';
  for (const name of [ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, CSRF_TOKEN_COOKIE]) {
    response.cookies.set(name, '', {
      httpOnly: name !== CSRF_TOKEN_COOKIE,
      sameSite: 'lax',
      path: '/',
      secure: isProd,
      maxAge: 0,
    });
  }
}

export function getStoredTokens(): {
  accessToken: string | null;
  refreshToken: string | null;
} {
  const cookieStore = cookies();
  return {
    accessToken: cookieStore.get(ACCESS_TOKEN_COOKIE)?.value || null,
    refreshToken: cookieStore.get(REFRESH_TOKEN_COOKIE)?.value || null,
  };
}
