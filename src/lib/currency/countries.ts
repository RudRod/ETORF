// =====================================================================
// Mapping pays → devise (ISO-2 → ISO-3)
// =====================================================================

export const COUNTRY_TO_CURRENCY: Record<string, string> = {
  // Afrique de l'Ouest (zone UEMOA)
  BJ: 'XOF', TG: 'XOF', CI: 'XOF', SN: 'XOF', BF: 'XOF', ML: 'XOF', NE: 'XOF', GW: 'XOF',
  // Afrique
  NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', CM: 'XAF', GA: 'XAF', CG: 'XAF', TD: 'XAF',
  // Europe
  FR: 'EUR', DE: 'EUR', IT: 'EUR', ES: 'EUR', BE: 'EUR', NL: 'EUR', PT: 'EUR', IE: 'EUR',
  GB: 'GBP', CH: 'CHF',
  // Amériques
  US: 'USD', CA: 'CAD',
  // Autres
  AE: 'AED', SA: 'SAR', JP: 'JPY', CN: 'CNY',
};

export const COUNTRY_NAMES: Record<string, string> = {
  BJ: 'Bénin', TG: 'Togo', CI: "Côte d'Ivoire", SN: 'Sénégal',
  BF: 'Burkina Faso', ML: 'Mali', NE: 'Niger', GW: 'Guinée-Bissau',
  NG: 'Nigeria', GH: 'Ghana', KE: 'Kenya', ZA: 'Afrique du Sud',
  CM: 'Cameroun', GA: 'Gabon', CG: 'Congo', TD: 'Tchad',
  FR: 'France', DE: 'Allemagne', IT: 'Italie', ES: 'Espagne',
  BE: 'Belgique', NL: 'Pays-Bas', PT: 'Portugal', IE: 'Irlande',
  GB: 'Royaume-Uni', CH: 'Suisse',
  US: 'États-Unis', CA: 'Canada',
};

export function getCurrencyForCountry(countryCode: string | null | undefined): string {
  if (!countryCode) return 'XOF';
  return COUNTRY_TO_CURRENCY[countryCode.toUpperCase()] || 'XOF';
}

export function getCountryName(countryCode: string | null | undefined): string {
  if (!countryCode) return '—';
  return COUNTRY_NAMES[countryCode.toUpperCase()] || countryCode.toUpperCase();
}
