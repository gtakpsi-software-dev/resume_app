import { NextResponse } from 'next/server';

export function middleware(request) {
  if (!request.cookies.get('admin_session')?.value) {
    const url = new URL('/auth/login', request.url);
    url.searchParams.set('from', request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
