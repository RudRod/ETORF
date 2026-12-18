import Link from 'next/link';
import { getServerLocale } from '@/lib/i18n/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default async function CguPage() {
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
          {isEn ? 'Terms of Service' : "Conditions Générales d'Utilisation"}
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
            <Link href="/mentions-legales" className="hover:text-etorf-primary">
              {isEn ? 'Legal notice' : 'Mentions légales'}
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
          1. Objet
        </h2>
        <p>
          Les présentes Conditions Générales d'Utilisation (« CGU ») régissent
          l'accès et l'utilisation de la plateforme ETORF (« Easy Traceability
          of Online Received Funds »), éditée par Nour Enterprises BJ.
        </p>
        <p>
          ETORF est un outil de <strong>traçabilité et de suivi automatique</strong>{' '}
          des paiements mobiles reçus. <strong>ETORF n'encaisse aucun fonds</strong>
          : les paiements sont effectués directement sur le compte Mobile Money
          du receveur. ETORF vérifie, trace et valide chaque paiement, puis
          délivre un reçu certifié par code QR.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          2. Acceptation
        </h2>
        <p>
          L'utilisation d'ETORF implique l'acceptation pleine et entière des
          présentes CGU. Si vous n'acceptez pas ces conditions, vous ne devez
          pas utiliser la plateforme.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          3. Conditions d'accès
        </h2>
        <p>Pour utiliser ETORF, vous devez :</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>Disposer d'un numéro Mobile Money dédié aux paiements de votre projet</li>
          <li>Disposer d'un smartphone Android avec puce de réception (ou utiliser l'app web)</li>
          <li>Autoriser l'accès aux SMS à l'app et désactiver l'optimisation de batterie</li>
          <li>Avoir un accès internet régulier pour synchroniser et confirmer les paiements</li>
          <li>Fournir une pièce d'identité valide (et celle du propriétaire du site si ce n'est pas vous), validée en 1 à 5 jours</li>
          <li>Préciser, pour chaque offre, si la livraison a lieu avant ou après paiement</li>
          <li>Exercer une activité licite (plafond de 500 000 FCFA par jour tant que le RCCM n'est pas présenté)</li>
          <li>Garder une licence active (rappel 15 jours avant l'échéance, 3 jours de grâce)</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          4. Compte utilisateur
        </h2>
        <p>
          Vous êtes responsable de la confidentialité de vos identifiants.
          Toute action effectuée depuis votre compte est réputée être la vôtre.
          ETORF se réserve le droit de suspendre un compte en cas de
          comportement frauduleux ou de violation des présentes CGU.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          5. Tarifs et licences
        </h2>
        <p>
          L'utilisation d'ETORF est soumise à une <strong>clé d'ouverture</strong>{' '}
          et à une <strong>licence</strong> (mensuelle ou annuelle selon le type
          de projet). Tous les frais sont prépayés via ETORF lui-même.
        </p>
        <p>
          Les paliers de tarification (+25 % à +100 %) s'appliquent selon le
          volume validé sur 30 jours glissants, après validation du RCCM.
        </p>
        <p>
          La création de compte est gratuite. Les clés et licences sont
          prépayées. Aucun frais caché.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          6. Traçabilité et reçus
        </h2>
        <p>
          Pour chaque paiement validé, ETORF génère un <strong>reçu certifié
          avec code QR</strong>, envoyé aux parties de la transaction. Le reçu
          est vérifiable en ligne à l'adresse indiquée sur celui-ci.
        </p>
        <p>
          Un <strong>lien statique de transaction</strong> est maintenu
          jusqu'à la conclusion finale de la transaction, même en cas de
          litige.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          7. Livraison des offres
        </h2>
        <p>
          Pour chaque offre, le développeur, la marketplace ou le freelance
          doit préciser si la livraison a lieu <strong>avant</strong> ou{' '}
          <strong>après</strong> paiement.
        </p>
        <p>
          Lorsque la livraison nécessite une activation manuelle par le
          receveur, une <strong>double confirmation</strong> est requise :
          le client confirme la réception, le receveur confirme la livraison.
          La transaction est conclue lorsque les deux parties ont confirmé,
          ou automatiquement après un délai de 12 heures sans litige.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          8. Litiges
        </h2>
        <p>
          <strong>ETORF ne rembourse pas.</strong> En cas de litige, un agent
          IA analyse les preuves et prépare le dossier. Un administrateur
          humain prend la décision finale pour toute action qui engage une
          partie (suspension, plainte, résolution défavorable).
        </p>
        <p>
          Chaque litige est tracé et documenté. Les pièces d'identité sont
          accessibles uniquement à l'administration ETORF.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          9. Responsabilité
        </h2>
        <p>
          ETORF agit en tant qu'<strong>outil de traçabilité</strong> et
          n'est pas partie aux transactions entre clients et receveurs.
          ETORF ne peut être tenu responsable des manquements d'un receveur
          ou d'un client.
        </p>
        <p>
          ETORF met en œuvre tous les moyens raisonnables pour assurer la
          disponibilité et la sécurité du service, sans garantie de résultat.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          10. Données personnelles
        </h2>
        <p>
          Les données personnelles sont traitées conformément à notre{' '}
          <Link href="/confidentialite" className="text-etorf-primary hover:underline">
            Politique de Confidentialité
          </Link>
          . Vous disposez d'un droit d'accès, de rectification, d'export et
          de suppression de vos données.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          11. Modification des CGU
        </h2>
        <p>
          ETORF se réserve le droit de modifier les présentes CGU à tout
          moment. Les utilisateurs seront informés par email ou notification
          en cas de modification substantielle.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          12. Droit applicable
        </h2>
        <p>
          Les présentes CGU sont régies par le droit béninois. Tout litige
          sera soumis aux tribunaux compétents du Bénin.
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
          1. Purpose
        </h2>
        <p>
          These Terms of Service ("ToS") govern access to and use of the ETORF
          platform ("Easy Traceability of Online Received Funds"), published by
          Nour Enterprises BJ.
        </p>
        <p>
          ETORF is a <strong>traceability and automatic tracking</strong> tool
          for received mobile payments. <strong>ETORF never holds funds</strong>:
          payments are made directly to the receiver's Mobile Money account.
          ETORF verifies, traces and validates each payment, then issues a
          certified QR receipt.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          2. Acceptance
        </h2>
        <p>
          Using ETORF implies full acceptance of these ToS. If you do not
          agree to these terms, you must not use the platform.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          3. Access conditions
        </h2>
        <p>To use ETORF, you must:</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>Have a mobile money number dedicated to your project's payments</li>
          <li>Have an Android smartphone with a SIM that receives funds (or use the web app)</li>
          <li>Allow the app to read SMS and turn off battery optimisation</li>
          <li>Have regular internet access to sync and confirm payments</li>
          <li>Provide a valid ID (and the site owner's if it isn't you), reviewed within 1 to 5 days</li>
          <li>State, for each offer, whether delivery happens before or after payment</li>
          <li>Run a lawful activity (500,000 FCFA daily cap until your RCCM is submitted)</li>
          <li>Keep an active licence (reminder 15 days before expiry, 3 days of grace)</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          4. User account
        </h2>
        <p>
          You are responsible for keeping your credentials confidential. Any
          action taken from your account is deemed to be yours. ETORF reserves
          the right to suspend an account in case of fraudulent behaviour or
          violation of these ToS.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          5. Pricing and licences
        </h2>
        <p>
          Using ETORF requires an <strong>opening key</strong> and a{' '}
          <strong>licence</strong> (monthly or yearly depending on the project
          type). All fees are prepaid through ETORF itself.
        </p>
        <p>
          Pricing tiers (+25% to +100%) apply based on the 30-day rolling
          validated volume, after RCCM validation.
        </p>
        <p>
          Account creation is free. Keys and licences are prepaid. No hidden
          fees.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          6. Traceability and receipts
        </h2>
        <p>
          For each validated payment, ETORF generates a{' '}
          <strong>certified QR receipt</strong>, sent to the parties of the
          transaction. The receipt is verifiable online at the address shown on
          it.
        </p>
        <p>
          A <strong>static transaction link</strong> is maintained until the
          final conclusion of the transaction, even in case of dispute.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          7. Offer delivery
        </h2>
        <p>
          For each offer, the developer, marketplace or freelancer must state
          whether delivery happens <strong>before</strong> or{' '}
          <strong>after</strong> payment.
        </p>
        <p>
          When delivery requires manual activation by the receiver, a{' '}
          <strong>double confirmation</strong> is required: the client confirms
          receipt, the receiver confirms delivery. The transaction is concluded
          when both parties have confirmed, or automatically after 12 hours
          without dispute.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          8. Disputes
        </h2>
        <p>
          <strong>ETORF does not refund.</strong> In a dispute, an AI agent
          reviews the evidence and prepares the case. A human administrator
          makes the final decision for any action affecting a party
          (suspension, complaint, unfavourable resolution).
        </p>
        <p>
          Each dispute is traced and documented. ID documents are accessible
          only to ETORF administration.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          9. Liability
        </h2>
        <p>
          ETORF acts as a <strong>traceability tool</strong> and is not a party
          to transactions between clients and receivers. ETORF cannot be held
          liable for failures by a receiver or a client.
        </p>
        <p>
          ETORF implements all reasonable means to ensure service availability
          and security, without guarantee of result.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          10. Personal data
        </h2>
        <p>
          Personal data is processed in accordance with our{' '}
          <Link href="/confidentialite" className="text-etorf-primary hover:underline">
            Privacy Policy
          </Link>
          . You have the right to access, rectify, export and delete your data.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          11. Changes to the ToS
        </h2>
        <p>
          ETORF reserves the right to modify these ToS at any time. Users will
          be notified by email or notification in case of substantial change.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-etorf-neutral-900 mb-3">
          12. Applicable law
        </h2>
        <p>
          These ToS are governed by Beninese law. Any dispute will be submitted
          to the competent courts of Benin.
        </p>
      </section>
    </div>
  );
        }
