import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiSuccess, apiError } from '@/lib/api/response';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const expectedSecret = `Bearer ${process.env.CRON_SECRET}`;
  if (authHeader !== expectedSecret) {
    return apiError('Non autorisé', 401);
  }

  const supabase = createAdminClient() as any;
  const results: any[] = [];

  try {
    const { data: currencies } = await supabase
      .from('currencies')
      .select('code')
      .eq('active', true)
      .neq('code', 'XOF');

    const codes = (currencies || []).map((c: any) => c.code);
    if (codes.length === 0) {
      return apiSuccess({ message: 'Aucune devise à mettre à jour', results: [] });
    }

    const url = `https://api.frankfurter.app/latest?from=XOF&to=${codes.join(',')}`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`Frankfurter API erreur : HTTP ${response.status}`);
    }

    const data = await response.json();
    const rates = data.rates || {};

    for (const code of codes) {
      const rateFromXof = rates[code];
      if (!rateFromXof || rateFromXof === 0) continue;

      const rateToXof = 1 / rateFromXof;

      await supabase
        .from('currencies')
        .update({
          rate_to_xof: rateToXof,
          updated_at: new Date().toISOString(),
        })
        .eq('code', code);

      await supabase.from('exchange_rates').insert({
        code,
        rate_to_xof: rateToXof,
        source: 'frankfurter',
      });

      results.push({ code, rate_to_xof: rateToXof });
    }

    return apiSuccess({
      message: `Taux mis à jour pour ${results.length} devises`,
      results,
      fetched_at: data.date,
    });
  } catch (error: any) {
    console.error('Erreur API Update Exchange Rates:', error);
    return apiError(error.message || 'Erreur interne', 500);
  }
}
