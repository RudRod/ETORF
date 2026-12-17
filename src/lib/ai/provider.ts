import 'server-only';

// =====================================================================
// Fournisseurs supportés
// =====================================================================

type ProviderName = 'groq' | 'openai';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatCompletionOptions {
  messages: ChatMessage[];
  model?: string;
  temperature?: number;
  max_tokens?: number;
  response_format?: { type: 'json_object' };
}

interface ChatCompletionResult {
  content: string;
  model: string;
  provider: ProviderName;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// =====================================================================
// Configuration par fournisseur
// =====================================================================

const PROVIDERS: Record<
  ProviderName,
  { baseUrl: string; defaultModel: string; apiKeyEnv: string }
> = {
  groq: {
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'openai/gpt-oss-120b', // 30 RPM, 1000 req/j, 200K tokens/j [citation:1][citation:6]
    apiKeyEnv: 'GROQ_API_KEY',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    apiKeyEnv: 'OPENAI_API_KEY',
  },
};

// =====================================================================
// Résolution du fournisseur actif
// =====================================================================

function getProvider(): ProviderName {
  const env = (process.env.AI_PROVIDER || 'groq').toLowerCase();
  if (env === 'openai') return 'openai';
  return 'groq';
}

function getApiKey(provider: ProviderName): string {
  const key = process.env[PROVIDERS[provider].apiKeyEnv];
  if (!key) {
    throw new Error(
      `Clé API manquante pour ${provider}. Définissez ${PROVIDERS[provider].apiKeyEnv} dans les variables d'environnement.`
    );
  }
  return key;
}

// =====================================================================
// Appel unifié
// =====================================================================

export async function chatCompletion(
  options: ChatCompletionOptions
): Promise<ChatCompletionResult> {
  const provider = getProvider();
  const config = PROVIDERS[provider];
  const apiKey = getApiKey(provider);
  const model = options.model || config.defaultModel;

  const body: any = {
    model,
    messages: options.messages,
    temperature: options.temperature ?? 0.2,
    max_tokens: options.max_tokens ?? 1500,
  };

  if (options.response_format) {
    body.response_format = options.response_format;
  }

  const res = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Erreur ${provider} (${res.status}) : ${errText.slice(0, 300)}`
    );
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error(`Réponse vide de ${provider}`);
  }

  return {
    content,
    model: data.model || model,
    provider,
    usage: data.usage,
  };
}

// =====================================================================
// Helper : parse JSON de manière robuste
// =====================================================================

export function parseJsonResponse<T = any>(content: string): T {
  // Parfois les LLM entourent le JSON de ```json ... ```
  const cleaned = content
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    // Fallback : chercher le premier { ... } ou [ ... ]
    const match = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) {
      return JSON.parse(match[0]);
    }
    throw new Error('Impossible de parser la réponse JSON du LLM');
  }
    }
