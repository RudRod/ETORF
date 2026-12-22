import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

let cachedRates: Record<string, number> | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

async function loadRates(): Promise<Record<string, number>> {
  if (cachedRates && Date.now() - cacheTimestamp < CACHE_TTL_MS) {
    return cachedRates;
  }

  const supabase = createAdminClient() as any;
  const { data } = await supabase
    .from('currencies')
    .select('code, rate_to_xof')
    .eq('active', true);

  const rates: Record<string, number> = {};
  for (const row of data || []) {
    rates[row.code] = Number(row.rate_to_xof);
  }

  cachedRates = rates;
  cacheTimestamp = Date.now();
  return rates;
}

export async function convertAmount(
  fromCurrency: string,
  toCurrency: string,
  amount: number
): Promise<{ converted: number; rate: number }> {
  if (fromCurrency === toCurrency) {
    return { converted: amount, rate: 1 };
  }

  const rates = await loadRates();
  const fromRate = rates[fromCurrency] || 1;
  const toRate = rates[toCurrency] || 1;

  const converted = (amount * fromRate) / toRate;
  const rate = fromRate / toRate;

  return { converted: Math.round(converted * 100) / 100, rate };
}

export async function getRate(fromCurrency: string, toCurrency: string): Promise<number> {
  if (fromCurrency === toCurrency) return 1;
  const rates = await loadRates();
  return (rates[fromCurrency] || 1) / (rates[toCurrency] || 1);
}

export async function getActiveCurrencies() {
  const supabase = createAdminClient() as any;
  const { data } = await supabase
    .from('currencies')
    .select('code, name, symbol, rate_to_xof, updated_at')
    .eq('active', true)
    .order('code');

  return data || [];
}
