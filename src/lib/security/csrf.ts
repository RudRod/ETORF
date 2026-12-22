import 'server-only';
import { NextRequest } from 'next/server';

/**
 * Vérifie que l'Origin de la requête correspond bien à l'app ETORF.
 * Retourne true si OK, false si CSRF suspect.
 *
 * Exceptions :
 * - Pas d'Origin header (requêtes server-to-server, curl, Postman)
 * - Origin = localhost en dev
 */
export function isOriginValid(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  const referer = req.headers.get('referer');

  // Pas d'Origin → probablement un appel serveur (cron, API externe, curl)
  // On accepte si c'est un appel authentifié par clé API (pas de cookie)
  if (!origin && !referer) {
    return true; // Appels serveur autorisés
  }

  const allowedOrigins = [
    process.env.NEXT_PUBLIC_APP_URL || 'https://etorf.vercel.app',
    'https://etorf.vercel.app',
  ];

  // En développement, autoriser localhost
  if (process.env.NODE_ENV === 'development') {
    allowedOrigins.push('http://localhost:3000', 'http://127.0.0.1:3000');
  }

  const checkUrl = origin || referer || '';
  try {
    const url = new URL(checkUrl);
    const originBase = `${url.protocol}//${url.host}`;
    return allowedOrigins.includes(originBase);
  } catch {
    return false;
  }
}

/**
 * Vérifie que la méthode HTTP requiert une vérification CSRF
 */
export function methodRequiresCsrf(method: string): boolean {
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
}

/**
 * Retourne une réponse 403 CSRF invalide
 */
export function csrfErrorResponse(): Response {
  return new Response(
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
