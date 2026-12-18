import Link from 'next/link';
import { getServerLocale } from '@/lib/i18n/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default async function ConfidentialitePage() {
  const locale = await getServerLocale();
  const isEn = locale === 'en';

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-etorf-neutral-200 bg-white/95 backdrop-blur">
        <div className="container-page py-3 flex items-center justify-between">
          <Link href="/" className="text-2xl font-bold text-etorf-primary">
            ETORF
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher currentLocale={locale} />
            <Link href="/" className="btn-ghost text-sm">
              {isEn ? '← Home' : '← Accueil'}
            </Link>
          </div>
        </div>
      </header>

      <main className="container-page py-12 max-w-4xl">
        <h1 className="text-3xl font-bold text-etorf-neutral-900 mb-2">
          {isEn ? 'Privacy Policy' : 'Politique de Confidentialité'}
        </h1>
        <p className="text-sm text-etorf-neutral-500 mb-8">
          {isEn
            ? 'Last updated: December 2026'
            : 'Dernière mise à jour : décembre 2026'}
        </p>

        {isEn ? <EnglishContent /> : <FrenchContent />}

        <div className="mt-12 pt-8 border-t border-etorf-neutral-200 text-sm text-etorf-neutral-500">
          <p>
            © 2026 ETORF, {isEn ? 'subsidiary of' : 'filiale de'} Nour Enterprises BJ
          </p>
          <div className="flex gap-4 mt-3">
            <Link href="/cgu" className="hover:text-etorf-primary">
              {isEn ? 'Terms of Service' : 'CGU'}
            </Link>
            <Link href="/mentions-legales" className="hover:text-etorf-primary">
              {isEn ? 'Legal notice' : 'Mentions légales'}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

// =====================================================================
// Version française
// =====================================================================

function FrenchContent() {
  return (
    <div className="prose prose-sm max-w-none space-y-6 text-etorf-neutral-700">
      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          1. Préambule
        </h2>
        <p>
          La présente Politique de Confidentialité décrit comment ETORF
          (filiale de Nour Enterprises BJ) collecte, utilise, conserve et
          protège vos données personnelles lorsque vous utilisez la plateforme.
        </p>
        <p>
          ETORF s'engage à respecter la confidentialité de vos données
          conformément aux principes de protection des données en vigueur au
          Bénin et aux standards internationaux.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          2. Données collectées
        </h2>

        <h3 className="font-semibold text-etorf-neutral-900 mt-4 mb-2">
          2.1 Données d'identité et de compte
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>Nom complet, adresse email, numéro de téléphone</li>
          <li>Rôle (développeur, marketplace, freelance)</li>
          <li>Mot de passe (haché, jamais stocké en clair)</li>
          <li>Code de récupération (haché)</li>
        </ul>

        <h3 className="font-semibold text-etorf-neutral-900 mt-4 mb-2">
          2.2 Données KYC (pièces d'identité)
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>Pièce d'identité (carte, passeport) — stockée chiffrée dans un bucket privé</li>
          <li>URL du site ou du profil réseau social (justification d'activité)</li>
          <li>Numéro d'urgence pour joindre le receveur</li>
        </ul>

        <h3 className="font-semibold text-etorf-neutral-900 mt-4 mb-2">
          2.3 Données de transaction
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>Référence unique de paiement (6 ou 8 chiffres)</li>
          <li>Montant, devise, opérateur, date-heure</li>
          <li>ID de transaction Mobile Money</li>
          <li>Numéro du client (optionnel)</li>
          <li>Email du client (obligatoire pour livraisons manuelles)</li>
          <li>Statut de la transaction et historique</li>
        </ul>

        <h3 className="font-semibold text-etorf-neutral-900 mt-4 mb-2">
          2.4 Données SMS (mode automatique Android)
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>Contenu des SMS de <strong>réception de paiement</strong> uniquement</li>
          <li>Numéro expéditeur, montant, date-heure extraits</li>
          <li>
            <strong>Aucun SMS personnel n'est lu ni transmis.</strong> Seuls les
            SMS correspondant à des réceptions Mobile Money sont traités.
          </li>
        </ul>

        <h3 className="font-semibold text-etorf-neutral-900 mt-4 mb-2">
          2.5 Données techniques
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>Adresse IP, user-agent</li>
          <li>Identifiant de l'appareil Android (pour la synchronisation)</li>
          <li>Logs d'audit (actions sensibles)</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          3. Finalités du traitement
        </h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>Vérification d'identité (KYC) avant activation d'un projet</li>
          <li>Traçabilité et validation des paiements Mobile Money</li>
          <li>Génération de reçus certifiés par code QR</li>
          <li>Gestion des litiges et des suspensions</li>
          <li>Facturation des licences</li>
          <li>Communication transactionnelle (emails de notification)</li>
          <li>Amélioration du service (statistiques agrégées, anonymisées)</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          4. Durée de conservation
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border border-etorf-neutral-200">
            <thead className="bg-etorf-neutral-100">
              <tr>
                <th className="border px-3 py-2 text-left">Catégorie</th>
                <th className="border px-3 py-2 text-left">Durée</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border px-3 py-2">Données de compte</td>
                <td className="border px-3 py-2">Jusqu'à la fermeture du compte + 12 mois</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">Pièces d'identité KYC</td>
                <td className="border px-3 py-2">Durée du projet + 12 mois, puis suppression</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">Transactions et reçus</td>
                <td className="border px-3 py-2">Jusqu'à l'export du receveur (puis anonymisation)</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">SMS de réception</td>
                <td className="border px-3 py-2">Jusqu'à l'export, puis purge (anonymisation définitive)</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">Litiges</td>
                <td className="border px-3 py-2">5 ans (obligations légales)</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">Logs d'audit</td>
                <td className="border px-3 py-2">2 ans</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          5. Partage des données
        </h2>
        <p>
          Vos données ne sont jamais vendues. Elles peuvent être partagées avec :
        </p>
        <ul className="list-disc pl-6 space-y-1">
          <li>
            <strong>Supabase</strong> (base de données et stockage) — hébergé à Singapour
          </li>
          <li>
            <strong>Vercel</strong> (hébergement de l'application) — États-Unis
          </li>
          <li>
            <strong>Gmail SMTP</strong> (envoi d'emails transactionnels) — Google
          </li>
          <li>
            <strong>Groq / OpenAI</strong> (agent IA de litiges) — analyse
            anonymisée des dossiers (aucune pièce d'identité transmise)
          </li>
          <li>
            <strong>Autorités compétentes</strong> en cas de réquisition légale
          </li>
        </ul>
        <p className="mt-3">
          <strong>L'agent IA n'accède jamais aux pièces d'identité.</strong>{' '}
          Seuls les administrateurs humains ETORF y ont accès.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          6. Sécurité
        </h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>Chiffrement des pièces d'identité dans un bucket privé (Supabase Storage)</li>
          <li>Hachage des mots de passe (bcrypt)</li>
          <li>Row Level Security (RLS) activée sur toutes les tables sensibles</li>
          <li>HTTPS obligatoire pour toutes les communications</li>
          <li>Android Keystore (AES-256-GCM) pour la clé secrète du projet</li>
          <li>Vérification SHA-256 des mises à jour APK</li>
          <li>Journalisation des actions sensibles (audit_log)</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          7. Vos droits
        </h2>
        <p>Vous disposez des droits suivants :</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>
            <strong>Droit d'accès</strong> : consulter vos données via votre tableau de bord
          </li>
          <li>
            <strong>Droit de rectification</strong> : modifier vos informations personnelles
          </li>
          <li>
            <strong>Droit à l'export</strong> : télécharger toutes vos données
            (format CSV ou JSON) à tout moment
          </li>
          <li>
            <strong>Droit à la purge</strong> : anonymiser définitivement les
            SMS stockés après export
          </li>
          <li>
            <strong>Droit à l'effacement</strong> : demander la suppression de
            votre compte (sous réserve des obligations légales de conservation)
          </li>
        </ul>
        <p className="mt-3">
          Pour exercer vos droits, contactez-nous à{' '}
          <strong>support@etorf.app</strong>
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          8. Cookies et stockage local
        </h2>
        <p>ETORF utilise :</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>
            <strong>Cookies de session</strong> pour maintenir votre connexion
            (Supabase Auth)
          </li>
          <li>
            <strong>Cookie de langue</strong> pour mémoriser votre préférence
            FR/EN
          </li>
          <li>
            <strong>localStorage</strong> dans l'app Android pour l'état local
            (dernier SMS traité, file d'attente)
          </li>
        </ul>
        <p className="mt-3">
          Aucun cookie publicitaire ou de tracking tiers n'est utilisé.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          9. Modifications de la politique
        </h2>
        <p>
          Cette politique peut être mise à jour. En cas de modification
          substantielle, les utilisateurs seront informés par email ou
          notification dans l'application.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          10. Contact
        </h2>
        <p>
          Pour toute question relative à la protection de vos données :{' '}
          <strong>support@etorf.app</strong>
        </p>
      </section>
    </div>
  );
}

// =====================================================================
// Version anglaise
// =====================================================================

function EnglishContent() {
  return (
    <div className="prose prose-sm max-w-none space-y-6 text-etorf-neutral-700">
      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          1. Preamble
        </h2>
        <p>
          This Privacy Policy describes how ETORF (subsidiary of Nour
          Enterprises BJ) collects, uses, retains and protects your personal
          data when you use the platform.
        </p>
        <p>
          ETORF is committed to respecting the confidentiality of your data in
          accordance with data protection principles in force in Benin and
          international standards.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          2. Data collected
        </h2>

        <h3 className="font-semibold text-etorf-neutral-900 mt-4 mb-2">
          2.1 Identity and account data
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>Full name, email address, phone number</li>
          <li>Role (developer, marketplace, freelancer)</li>
          <li>Password (hashed, never stored in clear)</li>
          <li>Recovery code (hashed)</li>
        </ul>

        <h3 className="font-semibold text-etorf-neutral-900 mt-4 mb-2">
          2.2 KYC data (ID documents)
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>ID document (card, passport) — stored encrypted in a private bucket</li>
          <li>Site URL or social profile URL (justification of activity)</li>
          <li>Emergency phone number to reach the receiver</li>
        </ul>

        <h3 className="font-semibold text-etorf-neutral-900 mt-4 mb-2">
          2.3 Transaction data
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>Unique payment reference (6 or 8 digits)</li>
          <li>Amount, currency, operator, date-time</li>
          <li>Mobile Money transaction ID</li>
          <li>Client phone number (optional)</li>
          <li>Client email (required for manual deliveries)</li>
          <li>Transaction status and history</li>
        </ul>

        <h3 className="font-semibold text-etorf-neutral-900 mt-4 mb-2">
          2.4 SMS data (Android auto mode)
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>Content of <strong>payment receipt SMS</strong> only</li>
          <li>Sender number, amount, date-time extracted</li>
          <li>
            <strong>No personal SMS is read or transmitted.</strong> Only SMS
            corresponding to Mobile Money receipts are processed.
          </li>
        </ul>

        <h3 className="font-semibold text-etorf-neutral-900 mt-4 mb-2">
          2.5 Technical data
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>IP address, user-agent</li>
          <li>Android device identifier (for sync)</li>
          <li>Audit logs (sensitive actions)</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          3. Purposes of processing
        </h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>Identity verification (KYC) before activating a project</li>
          <li>Traceability and validation of Mobile Money payments</li>
          <li>Generation of certified QR receipts</li>
          <li>Dispute and suspension management</li>
          <li>Licence billing</li>
          <li>Transactional communications (notification emails)</li>
          <li>Service improvement (aggregated, anonymised statistics)</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          4. Retention periods
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border border-etorf-neutral-200">
            <thead className="bg-etorf-neutral-100">
              <tr>
                <th className="border px-3 py-2 text-left">Category</th>
                <th className="border px-3 py-2 text-left">Period</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border px-3 py-2">Account data</td>
                <td className="border px-3 py-2">Until account closure + 12 months</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">KYC ID documents</td>
                <td className="border px-3 py-2">Project duration + 12 months, then deletion</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">Transactions and receipts</td>
                <td className="border px-3 py-2">Until receiver's export (then anonymisation)</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">Receipt SMS</td>
                <td className="border px-3 py-2">Until export, then purge (permanent anonymisation)</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">Disputes</td>
                <td className="border px-3 py-2">5 years (legal obligations)</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">Audit logs</td>
                <td className="border px-3 py-2">2 years</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          5. Data sharing
        </h2>
        <p>Your data is never sold. It may be shared with:</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>
            <strong>Supabase</strong> (database and storage) — hosted in Singapore
          </li>
          <li>
            <strong>Vercel</strong> (application hosting) — United States
          </li>
          <li>
            <strong>Gmail SMTP</strong> (transactional email sending) — Google
          </li>
          <li>
            <strong>Groq / OpenAI</strong> (AI dispute agent) — anonymised case
            analysis (no ID documents transmitted)
          </li>
          <li>
            <strong>Competent authorities</strong> in case of legal requisition
          </li>
        </ul>
        <p className="mt-3">
          <strong>The AI agent never accesses ID documents.</strong> Only human
          ETORF administrators have access to them.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          6. Security
        </h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>Encryption of ID documents in a private bucket (Supabase Storage)</li>
          <li>Password hashing (bcrypt)</li>
          <li>Row Level Security (RLS) enabled on all sensitive tables</li>
          <li>HTTPS required for all communications</li>
          <li>Android Keystore (AES-256-GCM) for the project secret key</li>
          <li>SHA-256 verification of APK updates</li>
          <li>Logging of sensitive actions (audit_log)</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          7. Your rights
        </h2>
        <p>You have the following rights:</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>
            <strong>Right of access</strong>: view your data via your dashboard
          </li>
          <li>
            <strong>Right of rectification</strong>: modify your personal information
          </li>
          <li>
            <strong>Right to export</strong>: download all your data (CSV or
            JSON format) at any time
          </li>
          <li>
            <strong>Right to purge</strong>: permanently anonymise stored SMS
            after export
          </li>
          <li>
            <strong>Right to erasure</strong>: request deletion of your account
            (subject to legal retention obligations)
          </li>
        </ul>
        <p className="mt-3">
          To exercise your rights, contact us at{' '}
          <strong>support@etorf.app</strong>
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          8. Cookies and local storage
        </h2>
        <p>ETORF uses:</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>
            <strong>Session cookies</strong> to keep you logged in (Supabase Auth)
          </li>
          <li>
            <strong>Language cookie</strong> to remember your FR/EN preference
          </li>
          <li>
            <strong>localStorage</strong> in the Android app for local state
            (last processed SMS, queue)
          </li>
        </ul>
        <p className="mt-3">
          No advertising or third-party tracking cookies are used.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          9. Policy changes
        </h2>
        <p>
          This policy may be updated. In case of substantial change, users will
          be notified by email or in-app notification.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          10. Contact
        </h2>
        <p>
          For any question about the protection of your data:{' '}
          <strong>support@etorf.app</strong>
        </p>
      </section>
    </div>
  );
          }
