import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const SENSITIVE_PATHS = [
  '/api/auth/',
  '/api/admin/',
  '/api/account/',
];

const SUSPICIOUS_UA_PATTERNS = [
  /^$/,
  /^curl\//i,
  /^wget\//i,
  /^python-requests/i,
  /^go-http-client/i,
  /^java\//i,
];

function isSuspiciousUserAgent(ua: string | null): boolean {
  if (!ua) return true;
  return SUSPICIOUS_UA_PATTERNS.some((pattern) => pattern.test(ua));
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const method = request.method;
  const response = NextResponse.next();

  // 1. CORS pour les APIs publiques embarquables
  const publicApiPaths = [
    '/api/embed',
    '/api/pay',
    '/api/payment-requests',
    '/api/t/',
    '/api/r/',
    '/api/payout/campaigns',
    '/api/payout/recipients',
    '/api/currency',
  ];

  const isPublicApi = publicApiPaths.some((p) => pathname.startsWith(p));

  if (isPublicApi) {
    const origin = request.headers.get('origin') || '*';
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PATCH, DELETE');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-ETORF-Public-Key, X-ETORF-Secret-Key');
    response.headers.set('Access-Control-Allow-Credentials', 'true');
  }

  if (method === 'OPTIONS') {
    return new NextResponse(null, { status: 204, headers: response.headers });
  }

  // 2. CSRF check sur méthodes mutantes
  const requiresCsrf = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  if (requiresCsrf) {
    const origin = request.headers.get('origin');
    const referer = request.headers.get('referer');

    if (origin || referer) {
      const allowedOrigins = [
        process.env.NEXT_PUBLIC_APP_URL || 'https://etorf.vercel.app',
        'https://etorf.vercel.app',
      ];
      if (process.env.NODE_ENV === 'development') {
        allowedOrigins.push('http://localhost:3000', 'http://127.0.0.1:3000');
      }

      const checkUrl = origin || referer || '';
      try {
        const url = new URL(checkUrl);
        const originBase = `${url.protocol}//${url.host}`;
        if (!allowedOrigins.includes(originBase)) {
          return new NextResponse(
            JSON.stringify({
              success: false,
              error: 'Requête bloquée : origine non autorisée (CSRF)',
            }),
            {
              status: 403,
              headers: { 'Content-Type': 'application/json' },
            }
          );
        }
      } catch {
        return new NextResponse(
          JSON.stringify({
            success: false,
            error: 'Requête bloquée : origine invalide',
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
    }
  }

  // 3. User-Agent check sur routes sensibles
  const isSensitive = SENSITIVE_PATHS.some((p) => pathname.startsWith(p));
  if (isSensitive) {
    const ua = request.headers.get('user-agent');
    if (process.env.NODE_ENV === 'production' && isSuspiciousUserAgent(ua)) {
      return new NextResponse(
        JSON.stringify({
          success: false,
          error: 'Accès refusé',
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  }

  // 4. X-Robots-Tag sur routes sensibles
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/dashboard/') ||
    pathname.startsWith('/t/') ||
    pathname.startsWith('/pay/') ||
    pathname.startsWith('/r/') ||
    pathname.startsWith('/c/') ||
    pathname === '/download'
  ) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|logo_etorf|manifest.json|sw.js|robots.txt).*)',
  ],
};
