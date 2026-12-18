import { NextRequest, NextResponse } from 'next/server';
import { verifyEmailToken } from '@/lib/email/verification';

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get('token');

    if (!token) {
      return NextResponse.redirect(
        new URL('/login?verify_error=missing_token', req.url)
      );
    }

    const result = await verifyEmailToken(token);

    if (!result.verified) {
      const errCode = encodeURIComponent(result.error || 'invalid');
      return NextResponse.redirect(
        new URL(`/login?verify_error=${errCode}`, req.url)
      );
    }

    // Succès → rediriger vers la page de login avec un flag
    return NextResponse.redirect(
      new URL('/login?verified=1', req.url)
    );
  } catch (error: any) {
    console.error('Erreur API Verify Email:', error);
    return NextResponse.redirect(
      new URL('/login?verify_error=server_error', req.url)
    );
  }
}
