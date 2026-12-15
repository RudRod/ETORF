'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Locale, locales } from '@/lib/i18n/config';

export function LanguageSwitcher({ currentLocale }: { currentLocale: Locale }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const switchLocale = (locale: Locale) => {
    if (locale === currentLocale) return;
    setLoading(true);
    document.cookie = `etorf_locale=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    router.refresh();
    setTimeout(() => setLoading(false), 300);
  };

  return (
    <div className="inline-flex items-center rounded-lg border border-etorf-neutral-200 bg-white overflow-hidden text-xs font-medium">
      {locales.map((locale) => (
        <button
          key={locale}
          type="button"
          onClick={() => switchLocale(locale)}
          disabled={loading}
          className={`px-2.5 py-1 transition-colors ${
            currentLocale === locale
              ? 'bg-etorf-primary text-white'
              : 'text-etorf-neutral-600 hover:bg-etorf-neutral-100'
          }`}
        >
          {locale.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
