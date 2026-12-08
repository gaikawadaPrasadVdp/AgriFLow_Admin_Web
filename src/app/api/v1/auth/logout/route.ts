import { NextRequest, NextResponse } from 'next/server';
import {
  clearAuthCookies,
  getBackendBaseUrl,
  getStoredTokens,
} from '@/lib/server/backendProxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const { accessToken } = getStoredTokens();

  if (accessToken) {
    const backendUrl = getBackendBaseUrl();
    const rawBody = await request.text().catch(() => '');
    await fetch(`${backendUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: rawBody || JSON.stringify({}),
      cache: 'no-store',
    }).catch(() => {});
  }

  const response = NextResponse.json({
    success: true,
    message: 'Logged out successfully',
  });
  clearAuthCookies(response);
  return response;
}
