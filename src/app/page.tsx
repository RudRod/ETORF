import Image from 'next/image';
import Link from 'next/link';
import { getServerLocale } from '@/lib/i18n/server';
import { getDictionary } from '@/lib/i18n/getDictionary';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default async function HomePage() {
  const locale = await getServerLocale();
  const dict = await getDictionary(locale);

  return (
    <div className="min-h-screen bg-white">
      {/* ============ HEADER ============ */}
      <header className="sticky top-0 z-50 border-b border-etorf-neutral-200 bg-white/95 backdrop-blur">
        <div className="container-page py-3 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="text-2xl font-bold text-etorf-primary tracking-tight">ETORF</span>
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-etorf-neutral-600">
            <a href="#purpose" className="hover:text-etorf-primary">{dict.nav.home}</a>
            <a href="#how" className="hover:text-etorf-primary">{dict.nav.how}</a>
            <a href="#profiles" className="hover:text-etorf-primary">{dict.nav.useCases}</a>
            <a href="#pricing" className="hover:text-etorf-primary">{dict.nav.pricing}</a>
            <a href="#faq" className="hover:text-etorf-primary">{dict.nav.faq}</a>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher currentLocale={locale} />
            <Link href="/login" className="btn-ghost text-sm hidden sm:inline-flex">
              {dict.nav.login}
            </Link>
            <Link href="/register" className="btn-primary text-sm">
              {dict.nav.register}
            </Link>
          </div>
        </div>
      </header>

      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden bg-gradient-to-b from-etorf-primary/5 via-white to-white">
        <div className="container-page py-16 md:py-24 text-center">
          <div className="relative w-56 h-28 mx-auto mb-6">
            <Image
              src="/logo_etorf.png"
              alt="ETORF"
              fill
              className="object-contain"
              priority
            />
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-etorf-neutral-500 mb-4">
            {dict.hero.tagline}
          </p>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-etorf-neutral-900 max-w-4xl mx-auto text-balance">
            {dict.hero.title}
          </h1>
          <p className="mt-6 text-lg text-etorf-neutral-600 max-w-2xl mx-auto text-pretty">
            {dict.hero.subtitle}
          </p>
          <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/register" className="btn-primary text-base px-6 py-3">
              {dict.hero.ctaPrimary}
            </Link>
            <a href="#how" className="btn-secondary text-base px-6 py-3">
              {dict.hero.ctaSecondary}
            </a>
          </div>
        </div>
      </section>

      {/* ============ À QUOI SERT ETORF ============ */}
      <section id="purpose" className="py-16 md:py-24 bg-etorf-neutral-50">
        <div className="container-page">
          <h2 className="text-2xl md:text-3xl font-bold text-etorf-neutral-900 text-center mb-12">
            {dict.purpose.title}
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            {dict.purpose.cards.map((card: any, i: number) => (
              <div key={i} className="card p-6">
                <div className="text-3xl mb-3">
                  {i === 0 ? '📡' : i === 1 ? '🔍' : '✅'}
                </div>
                <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2">
                  {card.title}
                </h3>
                <p className="text-etorf-neutral-600 text-sm leading-relaxed">
                  {card.text}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-10 max-w-2xl mx-auto text-center">
            <p className="inline-block rounded-lg bg-etorf-primary/10 px-5 py-3 text-sm font-medium text-etorf-primary">
              🔒 {dict.purpose.reassurance}
            </p>
          </div>
        </div>
      </section>

      {/* ============ COMMENT ÇA MARCHE ============ */}
      <section id="how" className="py-16 md:py-24">
        <div className="container-page">
          <h2 className="text-2xl md:text-3xl font-bold text-etorf-neutral-900 text-center mb-12">
            {dict.howItWorks.title}
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            {dict.howItWorks.steps.map((step: any, i: number) => (
              <div key={i} className="relative card-hover p-6">
                <div className="absolute -top-4 -left-2 w-10 h-10 rounded-full bg-etorf-primary text-white flex items-center justify-center font-bold text-lg shadow-md">
                  {step.number}
                </div>
                <h3 className="text-lg font-semibold text-etorf-neutral-900 mb-2 mt-4">
                  {step.title}
                </h3>
                <p className="text-etorf-neutral-600 text-sm leading-relaxed">
                  {step.text}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-14">
            <h3 className="text-lg font-semibold text-etorf-neutral-900 text-center mb-6">
              {dict.howItWorks.modes.title}
            </h3>
            <div className="grid gap-6 md:grid-cols-2 max-w-4xl mx-auto">
              <div className="card p-6 border-l-4 border-l-etorf-primary">
                <div className="text-2xl mb-2">🤖</div>
                <h4 className="font-semibold text-etorf-neutral-900 mb-2">
                  {dict.howItWorks.modes.android.title}
                </h4>
                <p className="text-etorf-neutral-600 text-sm leading-relaxed">
                  {dict.howItWorks.modes.android.text}
                </p>
              </div>
              <div className="card p-6 border-l-4 border-l-etorf-accent">
                <div className="text-2xl mb-2">👆</div>
                <h4 className="font-semibold text-etorf-neutral-900 mb-2">
                  {dict.howItWorks.modes.web.title}
                </h4>
                <p className="text-etorf-neutral-600 text-sm leading-relaxed">
                  {dict.howItWorks.modes.web.text}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ AVANTAGES ============ */}
      <section id="advantages" className="py-16 md:py-24 bg-etorf-neutral-50">
        <div className="container-page">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-etorf-neutral-900">
              {dict.advantages.title}
            </h2>
            <p className="text-etorf-neutral-500 mt-2">{dict.advantages.subtitle}</p>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {dict.advantages.items.map((item: any, i: number) => (
              <div key={i} className="card p-6 text-center">
                <div className="text-4xl mb-3">{item.emoji}</div>
                <h3 className="font-semibold text-etorf-neutral-900 mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-etorf-neutral-600 leading-relaxed">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ MINIMUM vs MAXIMUM ============ */}
      <section id="requirements-levels" className="py-16 md:py-24">
        <div className="container-page">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-etorf-neutral-900">
              {dict.requirementLevels.title}
            </h2>
            <p className="text-etorf-neutral-500 mt-2">
              {dict.requirementLevels.subtitle}
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 max-w-5xl mx-auto">
            <div className="card p-6 border-2 border-etorf-primary/30 bg-etorf-primary/5">
              <div className="text-3xl mb-3">🟢</div>
              <h3 className="text-xl font-bold text-etorf-neutral-900 mb-4">
                {dict.requirementLevels.minimum.title}
              </h3>
              <p className="text-sm text-etorf-neutral-600 mb-4">
                {dict.requirementLevels.minimum.description}
              </p>
              <ul className="space-y-2 text-sm">
                {dict.requirementLevels.minimum.items.map((item: string, i: number) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-etorf-primary">✓</span>
                    <span className="text-etorf-neutral-700">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card p-6 border-2 border-etorf-accent/30 bg-etorf-accent/5">
              <div className="text-3xl mb-3">🚀</div>
              <h3 className="text-xl font-bold text-etorf-neutral-900 mb-4">
                {dict.requirementLevels.maximum.title}
              </h3>
              <p className="text-sm text-etorf-neutral-600 mb-4">
                {dict.requirementLevels.maximum.description}
              </p>
              <ul className="space-y-2 text-sm">
                {dict.requirementLevels.maximum.items.map((item: string, i: number) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-etorf-accent">★</span>
                    <span className="text-etorf-neutral-700">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ============ PROFILS ============ */}
<section id="profiles" className="py-16 md:py-24 bg-etorf-neutral-50">
  <div className="container-page">
    <div className="text-center mb-12">
      <h2 className="text-2xl md:text-3xl font-bold text-etorf-neutral-900">
        {dict.profiles.title}
      </h2>
      <p className="text-etorf-neutral-500 mt-2">{dict.profiles.subtitle}</p>
    </div>
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {dict.profiles.items.map((item: any, i: number) => (
        <div key={i} className="card-hover p-6">
          <div className="text-3xl mb-3">{item.emoji}</div>
          <h3 className="font-semibold text-etorf-neutral-900 mb-2">
            {item.name}
          </h3>
          <p className="text-etorf-neutral-600 text-sm leading-relaxed">
            {item.text}
          </p>
        </div>
      ))}
    </div>
  </div>
</section>

{/* ============ CONDITIONS D'USAGE ============ */}
<section className="py-16 md:py-24">
  <div className="container-page max-w-3xl">
    <h2 className="text-2xl md:text-3xl font-bold text-etorf-neutral-900 text-center mb-10">
      {dict.requirements.title}
    </h2>
    <ul className="space-y-4">
      {dict.requirements.items.map((item: string, i: number) => (
        <li key={i} className="flex items-start gap-3 card p-4">
          <span className="text-etorf-primary text-xl leading-none">✓</span>
          <span className="text-etorf-neutral-700">{item}</span>
        </li>
      ))}
    </ul>
  </div>
</section>

{/* ============ TARIFS ============ */}
<section id="pricing" className="py-16 md:py-24 bg-etorf-neutral-50">
  <div className="container-page">
    <div className="text-center mb-10">
      <h2 className="text-2xl md:text-3xl font-bold text-etorf-neutral-900">
        {dict.pricing.title}
      </h2>
      <p className="text-etorf-neutral-500 mt-2">{dict.pricing.subtitle}</p>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full bg-white rounded-lg shadow-card text-sm">
        <thead className="bg-etorf-neutral-100 text-etorf-neutral-700">
          <tr>
            <th className="px-4 py-3 text-left font-semibold">{dict.pricing.columns.type}</th>
            <th className="px-4 py-3 text-right font-semibold">{dict.pricing.columns.key}</th>
            <th className="px-4 py-3 text-right font-semibold">{dict.pricing.columns.monthly}</th>
            <th className="px-4 py-3 text-right font-semibold hidden sm:table-cell">{dict.pricing.columns.yearly}</th>
            <th className="px-4 py-3 text-right font-semibold hidden md:table-cell">{dict.pricing.columns.threshold}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-etorf-neutral-200">
          {dict.pricing.rows.map((row: any, i: number) => (
            <tr key={i} className="hover:bg-etorf-neutral-50">
              <td className="px-4 py-3 font-medium text-etorf-neutral-900">{row.type}</td>
              <td className="px-4 py-3 text-right text-etorf-neutral-700">{row.key}</td>
              <td className="px-4 py-3 text-right text-etorf-neutral-700">{row.monthly}</td>
              <td className="px-4 py-3 text-right text-etorf-neutral-700 hidden sm:table-cell">{row.yearly}</td>
              <td className="px-4 py-3 text-right text-etorf-neutral-500 hidden md:table-cell">{row.threshold}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <p className="text-xs text-etorf-neutral-500 text-center mt-4">
      {dict.pricing.tiersNote} — {dict.pricing.currency}
    </p>
  </div>
</section>

{/* ============ FAQ ============ */}
<section id="faq" className="py-16 md:py-24">
  <div className="container-page max-w-3xl">
    <h2 className="text-2xl md:text-3xl font-bold text-etorf-neutral-900 text-center mb-10">
      {dict.faq.title}
    </h2>
    <div className="space-y-4">
      {dict.faq.items.map((item: any, i: number) => (
        <details key={i} className="card p-5 group">
          <summary className="font-semibold text-etorf-neutral-900 cursor-pointer list-none flex justify-between items-center">
            {item.q}
            <span className="text-etorf-primary group-open:rotate-45 transition-transform text-xl leading-none">+</span>
          </summary>
          <p className="text-etorf-neutral-600 text-sm mt-3 leading-relaxed">
            {item.a}
          </p>
        </details>
      ))}
    </div>
  </div>
</section>

            {/* ============ CTA FINAL ============ */}
      <section className="py-16 md:py-20 bg-etorf-primary text-white">
        <div className="container-page text-center">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">{dict.cta.title}</h2>
          <p className="text-etorf-primary-light/90 mb-8">{dict.cta.subtitle}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/register" className="btn bg-white text-etorf-primary hover:bg-etorf-neutral-100 text-base px-6 py-3">
              {dict.cta.register}
            </Link>
            <Link href="/login" className="btn border border-white/40 text-white hover:bg-white/10 text-base px-6 py-3">
              {dict.cta.login}
            </Link>
          </div>
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="bg-etorf-neutral-900 text-etorf-neutral-400">
        <div className="container-page py-10">
          <div className="grid gap-8 md:grid-cols-3 mb-8">
            <div>
              <h3 className="text-xl font-bold text-white mb-1">ETORF</h3>
              <p className="text-xs uppercase tracking-widest text-etorf-neutral-500 mb-3">
                {dict.footer.tagline}
              </p>
              <p className="text-sm">{dict.footer.copyright}</p>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white mb-3">ETORF</h4>
              <ul className="space-y-2 text-sm">
                <li><Link href="/cgu" className="hover:text-white">{dict.footer.links.cgu}</Link></li>
                <li><Link href="/mentions-legales" className="hover:text-white">{dict.footer.links.legal}</Link></li>
                <li><Link href="/confidentialite" className="hover:text-white">{dict.footer.links.privacy}</Link></li>
                <li><Link href="/guide" className="hover:text-white">📖 Guide PDF</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white mb-3">Accès</h4>
              <ul className="space-y-2 text-sm">
                <li><Link href="/register" className="hover:text-white">{dict.footer.links.dev}</Link></li>
                <li><Link href="/register" className="hover:text-white">{dict.footer.links.freelance}</Link></li>
                <li>
                  <a href="https://the-nour-enterprises.netlify.app/" target="_blank" rel="noopener noreferrer" className="hover:text-white">
                    {dict.footer.parent} →
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
