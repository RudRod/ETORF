import { NextRequest } from 'next/server';
import { getActiveCurrencies, convertAmount } from '@/lib/currency/converter';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(req: NextRequest) {
  try {
    const from = req.nextUrl.searchParams.get('from');
    const to = req.nextUrl.searchParams.get('to');
    const amount = req.nextUrl.searchParams.get('amount');

    if (from && to && amount) {
      const result = await convertAmount(from, to, parseFloat(amount));
      return apiSuccess({ from, to, amount: parseFloat(amount), ...result });
    }

    const currencies = await getActiveCurrencies();
    return apiSuccess({ currencies });
  } catch (error: any) {
    console.error('Erreur API Currency Rates:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
