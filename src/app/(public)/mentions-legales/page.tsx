import Link from 'next/link';
import { getServerLocale } from '@/lib/i18n/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default async function MentionsLegalesPage() {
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
          {isEn ? 'Legal Notice' : 'Mentions légales'}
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
            <Link href="/confidentialite" className="hover:text-etorf-primary">
              {isEn ? 'Privacy' : 'Confidentialité'}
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
          Éditeur de la plateforme
        </h2>
        <div className="bg-etorf-neutral-50 rounded-lg p-4 space-y-1 text-sm">
          <p>
            <strong>ETORF</strong> — Easy Traceability of Online Received Funds
          </p>
          <p>Filiale de <strong>Nour Enterprises BJ</strong></p>
          <p>Plateforme en cours d'enregistrement officiel au Bénin</p>
          <p>Contact : support@etorf.app</p>
        </div>
        <p className="text-xs text-etorf-neutral-500 mt-3">
          Les informations légales complètes (numéro d'enregistrement, siège
          social, RCCM) seront publiées dès l'obtention du statut officiel.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Directeur de la publication
        </h2>
        <p>
          Le directeur de la publication est le représentant légal de Nour
          Enterprises BJ.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Hébergement
        </h2>
        <div className="bg-etorf-neutral-50 rounded-lg p-4 space-y-2 text-sm">
          <p>
            <strong>Application :</strong> Vercel Inc.
            <br />
            440 N Barranca Ave #4133
            <br />
            Covina, CA 91723
            <br />
            États-Unis
          </p>
          <p>
            <strong>Base de données :</strong> Supabase Inc.
            <br />
            970 Toa Payoh North #07-04
            <br />
            Singapour 318992
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Propriété intellectuelle
        </h2>
        <p>
          L'ensemble des éléments constituant la plateforme ETORF (marque,
          logo, textes, code source, graphismes, structure de base de données)
          est la propriété exclusive de Nour Enterprises BJ, sauf mention
          contraire.
        </p>
        <p>
          Toute reproduction, représentation, modification, publication ou
          adaptation totale ou partielle de ces éléments est interdite sans
          autorisation écrite préalable.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Liens vers des sites tiers
        </h2>
        <p>
          La plateforme peut contenir des liens vers des sites tiers. Nour
          Enterprises BJ n'exerce aucun contrôle sur ces sites et décline
          toute responsabilité quant à leur contenu.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Activité réglementée
        </h2>
        <p>
          <strong>ETORF n'encaisse aucun fonds.</strong> La plateforme agit
          exclusivement comme outil de traçabilité et de suivi des paiements
          mobiles reçus. Les paiements sont effectués directement entre les
          parties via les opérateurs Mobile Money.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Signalement de contenu illicite
        </h2>
        <p>
          Pour signaler un contenu ou un comportement contraire aux présentes
          mentions ou aux CGU, contactez-nous à l'adresse suivante :{' '}
          <strong>support@etorf.app</strong>
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Droit applicable et juridiction
        </h2>
        <p>
          La plateforme ETORF est soumise au droit béninois. Tout litige
          relatif à l'utilisation de la plateforme relève de la compétence
          exclusive des tribunaux du Bénin.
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
          Platform publisher
        </h2>
        <div className="bg-etorf-neutral-50 rounded-lg p-4 space-y-1 text-sm">
          <p>
            <strong>ETORF</strong> — Easy Traceability of Online Received Funds
          </p>
          <p>Subsidiary of <strong>Nour Enterprises BJ</strong></p>
          <p>Platform pending official registration in Benin</p>
          <p>Contact: support@etorf.app</p>
        </div>
        <p className="text-xs text-etorf-neutral-500 mt-3">
          Full legal information (registration number, registered office,
          RCCM) will be published once the official status is obtained.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Publication director
        </h2>
        <p>
          The publication director is the legal representative of Nour
          Enterprises BJ.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Hosting
        </h2>
        <div className="bg-etorf-neutral-50 rounded-lg p-4 space-y-2 text-sm">
          <p>
            <strong>Application:</strong> Vercel Inc.
            <br />
            440 N Barranca Ave #4133
            <br />
            Covina, CA 91723
            <br />
            United States
          </p>
          <p>
            <strong>Database:</strong> Supabase Inc.
            <br />
            970 Toa Payoh North #07-04
            <br />
            Singapore 318992
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Intellectual property
        </h2>
        <p>
          All elements making up the ETORF platform (trademark, logo, texts,
          source code, graphics, database structure) are the exclusive
          property of Nour Enterprises BJ, unless otherwise stated.
        </p>
        <p>
          Any total or partial reproduction, representation, modification,
          publication or adaptation of these elements is prohibited without
          prior written authorisation.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Links to third-party sites
        </h2>
        <p>
          The platform may contain links to third-party sites. Nour
          Enterprises BJ has no control over these sites and disclaims all
          responsibility for their content.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Regulated activity
        </h2>
        <p>
          <strong>ETORF never holds funds.</strong> The platform acts solely
          as a traceability and tracking tool for received mobile payments.
          Payments are made directly between parties through Mobile Money
          operators.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Reporting illegal content
        </h2>
        <p>
          To report content or behaviour contrary to this notice or the ToS,
          contact us at: <strong>support@etorf.app</strong>
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          Applicable law and jurisdiction
        </h2>
        <p>
          The ETORF platform is governed by Beninese law. Any dispute relating
          to the use of the platform falls under the exclusive jurisdiction of
          the courts of Benin.
        </p>
      </section>
    </div>
  );
}
