import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const response = NextResponse.next();

  // CORS pour les APIs publiques embarquables
  const publicApiPaths = [
    '/api/embed',
    '/api/pay',
    '/api/payment-requests',
    '/api/t/',         // page publique de transaction
    '/api/r/',         // page publique de reçu
    '/api/payout/campaigns',
    '/api/payout/recipients',
  ];

  const isPublicApi = publicApiPaths.some((p) =>
    request.nextUrl.pathname.startsWith(p)
  );

  if (isPublicApi) {
    const origin = request.headers.get('origin') || '*';
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PATCH, DELETE');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.headers.set('Access-Control-Allow-Credentials', 'true');
  }

  if (request.method === 'OPTIONS') {
    return new NextResponse(null, { status: 204, headers: response.headers });
  }

  return response;
}

export const config = {
  matcher: [
    '/api/embed/:path*',
    '/api/pay/:path*',
    '/api/payment-requests/:path*',
    '/api/t/:path*',
    '/api/r/:path*',
    '/api/payout/campaigns/:path*',
    '/api/payout/recipients/:path*',
  ],
};
