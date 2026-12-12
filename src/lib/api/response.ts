// =====================================================================
// ETORF — Utilitaires de réponse API standardisés
// =====================================================================

import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function apiSuccess(data: any, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function apiError(message: string, status = 400, details?: any) {
  return NextResponse.json(
    { success: false, error: message, details },
    { status }
  );
}

export function apiZodError(error: ZodError) {
  return NextResponse.json(
    {
      success: false,
      error: 'Données invalides',
      details: error.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    },
    { status: 422 }
  );
}
