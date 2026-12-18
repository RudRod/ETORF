'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showResend, setShowResend] = useState(false);
  const [resendEmail, setResendEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  // Lecture des query params pour afficher les messages de vérification email
  useEffect(() => {
    const verified = searchParams.get('verified');
    const verifyError = searchParams.get('verify_error');

    if (verified === '1') {
      setSuccessMsg('✅ Votre email a été vérifié ! Vous pouvez maintenant vous connecter.');
    } else if (verifyError) {
      const messages: Record<string, string> = {
        missing_token: 'Lien de vérification incomplet.',
        invalid: 'Lien de vérification invalide ou déjà utilisé.',
        expired: 'Lien expiré. Demandez un nouveau lien ci-dessous.',
        server_error: 'Erreur serveur. Réessayez plus tard.',
      };
      setError(messages[verifyError] || 'Erreur de vérification.');
      setShowResend(true);
    }
  }, [searchParams]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Email ou mot de passe incorrect');
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!resendEmail) {
      setError('Entrez votre email pour recevoir un nouveau lien');
      return;
    }
    setResendLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resendEmail }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Erreur lors de l\'envoi');
      }

      setSuccessMsg('📧 Un nouveau lien de vérification a été envoyé à votre email.');
      setShowResend(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-etorf-neutral-50 px-4 py-12">
      <div className="max-w-md w-full card p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-etorf-primary">Connexion</h1>
          <p className="text-sm text-etorf-neutral-500 mt-2">
            Accédez à votre espace ETORF
          </p>
        </div>

        {successMsg && (
          <div className="alert-success mb-6 text-sm">{successMsg}</div>
        )}

        {error && (
          <div className="alert-danger mb-6 text-sm">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              name="email"
              required
              className="input"
              placeholder="vous@exemple.com"
              value={formData.email}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="label">Mot de passe</label>
            <input
              type="password"
              name="password"
              required
              className="input"
              placeholder="••••••••"
              value={formData.password}
              onChange={handleChange}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full mt-6"
          >
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>

        {/* Formulaire de renvoi de vérification */}
        {showResend && (
          <div className="mt-6 pt-6 border-t border-etorf-neutral-200">
            <p className="text-sm text-etorf-neutral-600 mb-3">
              Renvoyer un lien de vérification :
            </p>
            <div className="space-y-2">
              <input
                type="email"
                className="input text-sm"
                placeholder="Votre email"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
              />
              <button
                onClick={handleResend}
                disabled={resendLoading}
                className="btn-secondary w-full text-sm"
              >
                {resendLoading ? 'Envoi...' : '📧 Renvoyer le lien'}
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 text-center text-sm text-etorf-neutral-500">
          Pas encore de compte ?{' '}
          <Link href="/register" className="font-medium text-etorf-primary hover:underline">
            S'inscrire
          </Link>
        </div>
      </div>
    </div>
  );
}
