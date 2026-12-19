import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC = ['/login', '/v/', '/api/health', '/api/logo', '/_next', '/favicon'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some(p => pathname.startsWith(p)) || pathname.startsWith('/api/photos/')) return NextResponse.next();
  if (!req.cookies.get('sms_session')) {
    const url = req.nextUrl.clone(); url.pathname = '/login'; url.search = '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
