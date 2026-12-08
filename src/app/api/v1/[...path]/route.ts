import { NextRequest, NextResponse } from 'next/server';
import { getBackendBaseUrl, getStoredTokens } from '@/lib/server/backendProxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'cookie',
  'accept-encoding',
]);

async function proxyRequest(
  request: NextRequest,
  context: { params: { path: string[] } }
) {
  const pathSegments = context.params?.path || [];
  const targetPath = pathSegments.join('/');
  const search = request.nextUrl.search || '';
  const upstreamUrl = `${getBackendBaseUrl()}/api/v1/${targetPath}${search}`;

  const { accessToken } = getStoredTokens();
  const headers = new Headers();

  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body = hasBody ? await request.arrayBuffer() : undefined;

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      method,
      headers,
      body: hasBody && body && body.byteLength > 0 ? body : undefined,
      cache: 'no-store',
    });

    if (upstreamRes.status === 204) {
      return new NextResponse(null, { status: 204 });
    }

    const contentType = upstreamRes.headers.get('content-type') || '';
    const responseHeaders = new Headers();
    if (contentType) {
      responseHeaders.set('Content-Type', contentType);
    }

    if (contentType.includes('text/event-stream')) {
      responseHeaders.set('Cache-Control', 'no-cache, no-transform');
      responseHeaders.set('Connection', 'keep-alive');
      responseHeaders.set('X-Accel-Buffering', 'no');
      return new NextResponse(upstreamRes.body, {
        status: upstreamRes.status,
        headers: responseHeaders,
      });
    }

    const responseBuffer = await upstreamRes.arrayBuffer();
    return new NextResponse(responseBuffer, {
      status: upstreamRes.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: { message: 'Backend service unavailable.' } },
      { status: 502 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: { path: string[] } }
) {
  return proxyRequest(request, context);
}
