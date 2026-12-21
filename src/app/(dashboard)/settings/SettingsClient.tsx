'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Account = {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  role: string;
  status: string;
  created_at: string;
  email_verified_at: string | null;
};

type Receiver = {
  id: string;
  kind: string;
  display_name: string;
  public_key: string;
  status: string;
};

export default function SettingsClient({
  account,
  receivers,
}: {
  account: Account;
  receivers: Receiver[];
}) {
  const router = useRouter();

  // Section 1 : profil
  const [fullName, setFullName] = useState(account.full_name || '');
  const [phone, setPhone] = useState(account.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Section 2 : mot de passe
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  // ===================================================================
  // Save profile
  // ===================================================================
  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileErr(null);

    try {
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: fullName, phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      setProfileMsg('Profil mis à jour ✓');
      router.refresh();
    } catch (err: any) {
      setProfileErr(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  // ===================================================================
  // Change password
  // ===================================================================
  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    setPwdErr(null);

    if (newPwd.length < 8) {
      setPwdErr('Le mot de passe doit faire au moins 8 caractères');
      return;
    }

    if (newPwd !== confirmPwd) {
      setPwdErr('Les mots de passe ne correspondent pas');
      return;
    }

    setSavingPwd(true);

    try {
      const res = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_password: currentPwd, new_password: newPwd }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      setPwdMsg('Mot de passe modifié ✓');
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setShowPasswordForm(false);
    } catch (err: any) {
      setPwdErr(err.message);
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ============ PROFIL ============ */}
      <div className="card p-6">
        <h2 className="font-semibold text-etorf-neutral-900 mb-4">
          👤 Profil
        </h2>

        {profileMsg && <div className="alert-success mb-4 text-sm">{profileMsg}</div>}
        {profileErr && <div className="alert-danger mb-4 text-sm">{profileErr}</div>}

        <form onSubmit={saveProfile} className="space-y-4">
          <div>
            <label className="label">Nom complet</label>
            <input
              type="text"
              className="input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jean Dupont"
            />
          </div>

          <div>
            <label className="label">Téléphone</label>
            <input
              type="tel"
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+229XXXXXXXX"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-etorf-neutral-500">Email</p>
              <p className="font-medium">{account.email}</p>
            </div>
            <div>
              <p className="text-etorf-neutral-500">Rôle</p>
              <p className="font-medium capitalize">{account.role}</p>
            </div>
            <div>
              <p className="text-etorf-neutral-500">Statut</p>
              <p className="font-medium capitalize">{account.status}</p>
            </div>
            <div>
              <p className="text-etorf-neutral-500">Membre depuis</p>
              <p className="font-medium">
                {new Date(account.created_at).toLocaleDateString('fr-FR')}
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="btn-primary"
          >
            {savingProfile ? 'Enregistrement...' : 'Enregistrer les modifications'}
          </button>
        </form>
      </div>

      {/* ============ MOT DE PASSE ============ */}
      <div className="card p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-semibold text-etorf-neutral-900">
            🔒 Mot de passe
          </h2>
          {!showPasswordForm && (
            <button
              onClick={() => setShowPasswordForm(true)}
              className="btn-secondary text-sm"
            >
              Changer le mot de passe
            </button>
          )}
        </div>

        {pwdMsg && <div className="alert-success mb-4 text-sm">{pwdMsg}</div>}
        {pwdErr && <div className="alert-danger mb-4 text-sm">{pwdErr}</div>}

        {showPasswordForm && (
          <form onSubmit={changePassword} className="space-y-4">
            <div>
              <label className="label">Mot de passe actuel</label>
              <input
                type="password"
                className="input"
                required
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
              />
            </div>

            <div>
              <label className="label">Nouveau mot de passe (8 caractères min)</label>
              <input
                type="password"
                className="input"
                required
                minLength={8}
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
              />
            </div>

            <div>
              <label className="label">Confirmer le nouveau mot de passe</label>
              <input
                type="password"
                className="input"
                required
                minLength={8}
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordForm(false);
                  setCurrentPwd('');
                  setNewPwd('');
                  setConfirmPwd('');
                  setPwdErr(null);
                }}
                disabled={savingPwd}
                className="btn-ghost"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingPwd}
                className="btn-primary"
              >
                {savingPwd ? 'Enregistrement...' : 'Confirmer'}
              </button>
            </div>
          </form>
        )}

        {!showPasswordForm && (
          <p className="text-sm text-etorf-neutral-500">
            Modifiez votre mot de passe pour sécuriser votre compte.
          </p>
        )}
      </div>

      {/* ============ CLÉS API ============ */}
      {receivers.length > 0 && (
        <div className="card p-6">
          <h2 className="font-semibold text-etorf-neutral-900 mb-4">
            🔑 Clés API
          </h2>

          <div className="alert-info text-sm mb-4">
            <strong>ℹ️ À propos des clés</strong>
            <p className="mt-1">
              La <strong>clé publique</strong> est visible par tous — utilisez-la dans le script embarquable.
              La <strong>clé secrète</strong> n'est affichée qu'une seule fois à la création du projet.
              Si vous l'avez perdue, contactez l'administration ETORF.
            </p>
          </div>

          <div className="space-y-4">
            {receivers.map((r) => (
              <div
                key={r.id}
                className="border border-etorf-neutral-200 rounded-lg p-4"
              >
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="font-medium text-etorf-neutral-900">
                      {r.display_name}
                    </p>
                    <p className="text-xs text-etorf-neutral-500 capitalize">
                      {r.kind} · {r.status}
                    </p>
                  </div>
                </div>
                <div className="mt-2">
                  <p className="text-xs text-etorf-neutral-500 mb-1">
                    Clé publique :
                  </p>
                  <code className="block bg-etorf-neutral-100 rounded p-2 text-xs font-mono break-all">
                    {r.public_key}
                  </code>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
