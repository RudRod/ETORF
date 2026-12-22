'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'developer',
    _honey: '', // Honeypot anti-bot (doit rester vide)
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Erreur lors de l'inscription");
      }

      setSuccess(true);
      setTimeout(() => router.push('/login'), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-etorf-neutral-50 px-4">
        <div className="max-w-md w-full text-center card p-8">
          <div className="text-green-500 text-5xl mb-4">✓</div>
          <h2 className="text-2xl font-bold text-etorf-neutral-900 mb-2">Compte créé !</h2>
          <p className="text-etorf-neutral-600 mb-6">
            Un email de vérification vous a été envoyé. Vérifiez votre boîte de réception
            puis connectez-vous.
          </p>
          <Link href="/login" className="btn-primary w-full">
            Aller à la connexion
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-etorf-neutral-50 px-4 py-12">
      <div className="max-w-md w-full card p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-etorf-primary">Créer un compte</h1>
          <p className="text-sm text-etorf-neutral-500 mt-2">
            Rejoignez ETORF en tant que professionnel
          </p>
        </div>

        {error && <div className="alert-danger mb-6">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Nom complet</label>
            <input
              type="text"
              name="full_name"
              required
              className="input"
              placeholder="Jean Dupont"
              value={formData.full_name}
              onChange={handleChange}
            />
          </div>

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
              placeholder="Minimum 8 caractères"
              value={formData.password}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="label">Je suis un...</label>
            <select
              name="role"
              className="input"
              value={formData.role}
              onChange={handleChange}
            >
              <option value="developer">Développeur (site ou app)</option>
              <option value="marketplace">Marketplace</option>
              <option value="freelance">Freelance (réseaux sociaux)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full mt-6"
          >
            {loading ? 'Création en cours...' : 'Créer mon compte'}
          </button>

          {/* Honeypot anti-bot — caché en CSS */}
          <div
            style={{
              position: 'absolute',
              left: '-9999px',
              width: '1px',
              height: '1px',
              overflow: 'hidden',
            }}
            aria-hidden="true"
          >
            <label htmlFor="_honey">Ne pas remplir ce champ</label>
            <input
              type="text"
              id="_honey"
              name="_honey"
              tabIndex={-1}
              autoComplete="off"
              value={formData._honey}
              onChange={handleChange}
            />
          </div>
        </form>

        <div className="mt-6 text-center text-sm text-etorf-neutral-500">
          Déjà un compte ?{' '}
          <Link href="/login" className="font-medium text-etorf-primary hover:underline">
            Se connecter
          </Link>
        </div>
      </div>
    </div>
  );
}
