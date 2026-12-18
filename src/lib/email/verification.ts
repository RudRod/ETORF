import 'server-only';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendEmail } from './gmail';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://etorf.vercel.app';
const TOKEN_TTL_HOURS = 24;

// =====================================================================
// Génération et envoi
// =====================================================================

/**
 * Génère un token de vérification, le stocke haché en base,
 * et envoie l'email de vérification.
 */
export async function sendVerificationEmail(
  accountId: string,
  email: string,
  fullName?: string
): Promise<{ sent: boolean; error?: string }> {
  const supabase = createAdminClient() as any;

  try {
    // 1. Générer le token (32 bytes = 64 chars hex)
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const expiresAt = new Date(Date.now() + TOKEN_TTL_HOURS * 3600 * 1000);

    // 2. Stocker en base
    const { error: dbErr } = await supabase
      .from('email_verifications')
      .insert({
        account_id: accountId,
        token_hash: tokenHash,
        email,
        expires_at: expiresAt.toISOString(),
      });

    if (dbErr) {
      console.error('Erreur stockage token vérification:', dbErr);
      return { sent: false, error: dbErr.message };
    }

    // 3. Construire l'URL de vérification
    const verifyUrl = `${APP_URL}/api/auth/verify-email?token=${rawToken}`;

    // 4. Envoyer l'email
    await sendEmail({
      to: email,
      subject: '✅ Vérifiez votre adresse email — ETORF',
      html: `
        <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
          <h1 style="color:#0E7C66;">ETORF</h1>
          <p>Bonjour${fullName ? ' ' + fullName : ''},</p>
          <p>Merci de votre inscription sur ETORF. Cliquez sur le bouton ci-dessous pour vérifier votre adresse email :</p>
          <div style="text-align:center;margin:30px 0;">
            <a href="${verifyUrl}" style="display:inline-block;background:#0E7C66;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:16px;">
              Vérifier mon email
            </a>
          </div>
          <p style="color:#6B7280;font-size:13px;">
            Ou copiez ce lien dans votre navigateur :<br/>
            <span style="font-family:monospace;word-break:break-all;">${verifyUrl}</span>
          </p>
          <p style="color:#9CA3AF;font-size:12px;margin-top:30px;">
            Ce lien expire dans ${TOKEN_TTL_HOURS} heures.<br/>
            Si vous n'êtes pas à l'origine de cette inscription, ignorez cet email.
          </p>
          <p style="color:#9CA3AF;font-size:12px;margin-top:20px;">
            © 2026 ETORF, filiale de Nour Enterprises BJ
          </p>
        </div>
      `,
    });

    return { sent: true };
  } catch (err: any) {
    console.error('Erreur envoi email vérification:', err);
    return { sent: false, error: err.message };
  }
}

// =====================================================================
// Vérification du token
// =====================================================================

/**
 * Vérifie un token et marque le compte comme vérifié.
 * Retourne { verified: boolean, account?: {...}, error?: string }
 */
export async function verifyEmailToken(rawToken: string): Promise<{
  verified: boolean;
  account?: { id: string; email: string; full_name: string | null };
  error?: string;
}> {
  const supabase = createAdminClient() as any;

  try {
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    // 1. Chercher le token
    const { data: verification, error: verErr } = await supabase
      .from('email_verifications')
      .select('id, account_id, email, expires_at, verified_at, used_at')
      .eq('token_hash', tokenHash)
      .single();

    if (verErr || !verification) {
      return { verified: false, error: 'Lien de vérification invalide' };
    }

    if (verification.verified_at || verification.used_at) {
      return { verified: false, error: 'Ce lien a déjà été utilisé' };
    }

    if (new Date(verification.expires_at) < new Date()) {
      return { verified: false, error: 'Lien expiré. Demandez un nouveau lien.' };
    }

    // 2. Marquer comme vérifié
    const now = new Date().toISOString();

    await supabase
      .from('email_verifications')
      .update({ verified_at: now, used_at: now })
      .eq('id', verification.id);

    // 3. Mettre à jour l'account
    await supabase
      .from('accounts')
      .update({ email_verified_at: now })
      .eq('id', verification.account_id);

    // 4. Récupérer les infos du compte
    const { data: account } = await supabase
      .from('accounts')
      .select('id, email, full_name')
      .eq('id', verification.account_id)
      .single();

    return {
      verified: true,
      account: account || undefined,
    };
  } catch (err: any) {
    console.error('Erreur vérification email:', err);
    return { verified: false, error: err.message };
  }
}

// =====================================================================
// Renvoi d'email de vérification
// =====================================================================

export async function resendVerificationEmail(
  email: string
): Promise<{ sent: boolean; error?: string }> {
  const supabase = createAdminClient() as any;

  try {
    const { data: account } = await supabase
      .from('accounts')
      .select('id, email, full_name, email_verified_at')
      .eq('email', email)
      .single();

    if (!account) {
      // On ne dit pas si l'email existe ou non (anti-énumération)
      return { sent: true };
    }

    if (account.email_verified_at) {
      return { sent: false, error: 'Cet email est déjà vérifié' };
    }

    // Supprimer les anciens tokens non utilisés
    await supabase
      .from('email_verifications')
      .delete()
      .eq('account_id', account.id)
      .is('verified_at', null);

    // Envoyer un nouveau
    return await sendVerificationEmail(account.id, account.email, account.full_name);
  } catch (err: any) {
    console.error('Erreur renvoi email vérification:', err);
    return { sent: false, error: err.message };
  }
}
