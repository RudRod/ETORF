import 'server-only';
import { cookies, headers } from 'next/headers';
import { Locale, isValidLocale, detectLocaleFromHeader, defaultLocale } from './config';

export async function getServerLocale(): Promise<Locale> {
  // 1. Priorité au cookie
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get('etorf_locale')?.value;

  if (cookieLocale && isValidLocale(cookieLocale)) {
    return cookieLocale;
  }

  // 2. Sinon, détection par en-tête Accept-Language
  const headersList = await headers();
  const acceptLanguage = headersList.get('accept-language');
  return detectLocaleFromHeader(acceptLanguage);
}
