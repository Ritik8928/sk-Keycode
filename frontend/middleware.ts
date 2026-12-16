import { NextRequest, NextResponse } from 'next/server';

const PROTECTED_EXACT_OR_SUB = ['/portfolio'];
const PROTECTED_SUBPATH_ONLY = ['/notes/'];

function base64UrlDecode(str: string): ArrayBuffer {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

async function verifySessionCookie(token: string): Promise<boolean> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [headerB64, payloadB64, sigB64] = parts;
    const payloadStr = new TextDecoder().decode(base64UrlDecode(payloadB64));
    const payload = JSON.parse(payloadStr) as { exp?: number; userId?: string; id?: string };
    if (!payload.userId && !payload.id) return false;
    if (payload.exp && Date.now() >= payload.exp * 1000) return false;

    const secret = process.env.SESSION_SECRET || process.env.JWT_SECRET;
    if (secret && typeof crypto !== 'undefined' && crypto.subtle) {
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify']
      );
      const valid = await crypto.subtle.verify(
        'HMAC',
        key,
        base64UrlDecode(sigB64),
        new TextEncoder().encode(`${headerB64}.${payloadB64}`)
      );
      return valid;
    }
    return true;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    return NextResponse.redirect(new URL('/', req.url));
  }
  const isProtected =
    PROTECTED_EXACT_OR_SUB.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    PROTECTED_SUBPATH_ONLY.some((prefix) => pathname.startsWith(prefix) && pathname.length > prefix.length);
  if (!isProtected) {
    return NextResponse.next();
  }

  const token = req.cookies.get('sk_session')?.value;
  const ok = token ? await verifySessionCookie(token) : false;

  if (!ok) {
    const loginUrl = new URL('/auth/login', req.url);
    loginUrl.searchParams.set('redirect', pathname);
    const res = NextResponse.redirect(loginUrl);
    res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.headers.set('x-middleware-cache', 'no-cache');
    return res;
  }

  const nextRes = NextResponse.next();
  nextRes.headers.set('Cache-Control', 'no-store');
  return nextRes;
}

export const config = {
  matcher: [
    '/notes/:path+',
    '/dashboard',
    '/dashboard/:path*',
    '/portfolio',
    '/portfolio/:path*',
  ],
};
