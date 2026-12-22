import 'server-only';

/**
 * Retourne un message d'erreur "safe" :
 * - En production : message générique (pas de détails techniques)
 * - En développement : message complet pour debug
 * Log complet toujours côté serveur
 */
export function safeErrorMessage(
  error: any,
  context: string
): string {
  // Log complet côté serveur
  console.error(`[${context}]`, error);

  // En production : message générique
  if (process.env.NODE_ENV === 'production') {
    // Certaines erreurs "métier" sont autorisées (ex : "Transaction introuvable")
    const businessErrors = [
      'introuvable',
      'non autorisé',
      'déjà',
      'expiré',
      'invalide',
      'incorrect',
      'requis',
    ];
    
    const msg = error?.message || '';
    if (businessErrors.some((b) => msg.toLowerCase().includes(b))) {
      return msg;
    }

    return 'Une erreur est survenue. Veuillez réessayer.';
  }

  // En développement : message complet
  return error?.message || 'Erreur interne';
}
