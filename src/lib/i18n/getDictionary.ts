import 'server-only';
import { Locale, defaultLocale } from './config';

const dictionaries = {
  fr: () => import('@/messages/fr.json').then((m) => m.default),
  en: () => import('@/messages/en.json').then((m) => m.default),
};

export async function getDictionary(locale: Locale) {
  try {
    return await dictionaries[locale]();
  } catch {
    return await dictionaries[defaultLocale]();
  }
}

export type Dictionary = Awaited<ReturnType<typeof getDictionary>>;
