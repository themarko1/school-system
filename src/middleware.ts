import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC = ['/login', '/v/', '/api/', '/icon.svg', '/manifest.webmanifest', '/favicon'];
const dev = process.env.NODE_ENV === 'development';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const https = (req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol).startsWith('https');
  const secure = (r: NextResponse) => { if (https) r.headers.set('Strict-Transport-Security', 'max-age=31536000'); return r; };
  // API routes check access themselves and set their own content policy.
  if (!req.cookies.get('sms_session') && !PUBLIC.some(p => pathname.startsWith(p))) {
    const url = req.nextUrl.clone(); url.pathname = '/login'; url.search = '';
    return secure(NextResponse.redirect(url));
  }
  if (pathname.startsWith('/api/')) return secure(NextResponse.next());
  // Only scripts carrying this request's one-time code may run, which blocks injected scripts.
  const nonce = btoa(crypto.randomUUID());
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
    `connect-src 'self' data: blob:${dev ? ' ws:' : ''}`, "media-src 'self' blob:", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
  const headers = new Headers(req.headers); headers.set('x-nonce', nonce); headers.set('Content-Security-Policy', csp);
  const res = NextResponse.next({ request: { headers } }); res.headers.set('Content-Security-Policy', csp);
  return secure(res);
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
