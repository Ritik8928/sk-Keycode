import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const SERVICE_TARGETS: Record<string, string> = {
  auth: process.env.AUTH_SERVICE_INTERNAL_URL || 'http://127.0.0.1:4001',
  notes: process.env.NOTES_SERVICE_INTERNAL_URL || 'http://127.0.0.1:4002',
  editor: process.env.EDITOR_SERVICE_INTERNAL_URL || 'http://127.0.0.1:4003',
  progress: process.env.PROGRESS_SERVICE_INTERNAL_URL || 'http://127.0.0.1:4004',
  practice: process.env.PRACTICE_SERVICE_INTERNAL_URL || 'http://127.0.0.1:4005',
  contact: process.env.CONTACT_SERVICE_INTERNAL_URL || 'http://127.0.0.1:4006',
  chatbot: process.env.CHATBOT_SERVICE_INTERNAL_URL || 'http://127.0.0.1:4007',
  admission: process.env.ADMISSION_SERVICE_INTERNAL_URL || 'http://127.0.0.1:4008',
};

async function proxyRequest(
  req: NextRequest,
  context: { params: { service: string; path: string[] } }
) {
  const { service, path } = context.params;
  const baseUrl = SERVICE_TARGETS[service];
  if (!baseUrl) {
    return Response.json({ error: `Unknown backend service: ${service}` }, { status: 404 });
  }

  const targetPath = (path || []).join('/');
  const targetUrl = `${baseUrl}/${targetPath}${req.nextUrl.search}`;

  const forwardHeaders = new Headers();
  const contentType = req.headers.get('content-type');
  const authorization = req.headers.get('authorization');
  const accept = req.headers.get('accept');
  const cookie = req.headers.get('cookie');
  const xForwardedProto = req.headers.get('x-forwarded-proto');
  if (contentType) forwardHeaders.set('content-type', contentType);
  if (authorization) forwardHeaders.set('authorization', authorization);
  if (accept) forwardHeaders.set('accept', accept);
  if (cookie) forwardHeaders.set('cookie', cookie);
  if (xForwardedProto) forwardHeaders.set('x-forwarded-proto', xForwardedProto);

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const body = hasBody ? await req.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body: hasBody && body && body.byteLength > 0 ? body : undefined,
      cache: 'no-store',
      redirect: 'manual',
    });

    const responseHeaders = new Headers();
    const upstreamType = upstream.headers.get('content-type');
    const cacheControl = upstream.headers.get('cache-control');
    const location = upstream.headers.get('location');
    const accelBuffering = upstream.headers.get('x-accel-buffering');
    if (upstreamType) responseHeaders.set('content-type', upstreamType);
    if (cacheControl) responseHeaders.set('cache-control', cacheControl);
    if (location) responseHeaders.set('location', location);
    if (accelBuffering) responseHeaders.set('x-accel-buffering', accelBuffering);

    // Preserve HttpOnly session Set-Cookie headers across the same-origin proxy
    const headersWithGetSetCookie = upstream.headers as Headers & {
      getSetCookie?: () => string[];
    };
    const setCookies = headersWithGetSetCookie.getSetCookie
      ? headersWithGetSetCookie.getSetCookie()
      : [];
    if (setCookies.length > 0) {
      for (const sc of setCookies) {
        responseHeaders.append('set-cookie', sc);
      }
    } else {
      const singleSetCookie = upstream.headers.get('set-cookie');
      if (singleSetCookie) responseHeaders.append('set-cookie', singleSetCookie);
    }

    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err) {
    return Response.json(
      {
        error: `Could not reach ${service}-service on ${baseUrl}`,
        detail: err instanceof Error ? err.message : 'Service unavailable',
      },
      { status: 502 }
    );
  }
}

export async function GET(req: NextRequest, context: { params: { service: string; path: string[] } }) {
  return proxyRequest(req, context);
}

export async function POST(req: NextRequest, context: { params: { service: string; path: string[] } }) {
  return proxyRequest(req, context);
}

export async function PUT(req: NextRequest, context: { params: { service: string; path: string[] } }) {
  return proxyRequest(req, context);
}

export async function PATCH(req: NextRequest, context: { params: { service: string; path: string[] } }) {
  return proxyRequest(req, context);
}

export async function DELETE(req: NextRequest, context: { params: { service: string; path: string[] } }) {
  return proxyRequest(req, context);
}
