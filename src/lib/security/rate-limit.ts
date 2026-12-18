import 'server-only';
import { Ratelimit, type Duration } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

// =====================================================================
// Détection : Upstash configuré ou non
// =====================================================================

const hasUpstash =
  !!process.env.UPSTASH_REDIS_REST_URL &&
  !!process.env.UPSTASH_REDIS_REST_TOKEN;

// =====================================================================
// Cache des limiters (créés une seule fois par action)
// =====================================================================

const limiters = new Map<string, Ratelimit>();

function getUpstashLimiter(
  action: string,
  maxAttempts: number,
  windowMs: number
): Ratelimit | null {
  if (!hasUpstash) return null;

  const cacheKey = `${action}:${maxAttempts}:${windowMs}`;
  if (limiters.has(cacheKey)) {
    return limiters.get(cacheKey)!;
  }

  const windowStr = msToUpstashWindow(windowMs);

  const limiter = new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(maxAttempts, windowStr),
    prefix: `etorf:rl:${action}`,
    analytics: false,
  });

  limiters.set(cacheKey, limiter);
  return limiter;
}

/**
 * Convertit une durée en ms vers le format Duration attendu par Upstash.
 * Le type de retour est explicitement `Duration` pour satisfaire TypeScript.
 */
function msToUpstashWindow(ms: number): Duration {
  if (ms >= 24 * 3600 * 1000) {
    return `${Math.round(ms / (24 * 3600 * 1000))} d` as Duration;
  }
  if (ms >= 3600 * 1000) {
    return `${Math.round(ms / (3600 * 1000))} h` as Duration;
  }
  if (ms >= 60 * 1000) {
    return `${Math.round(ms / (60 * 1000))} m` as Duration;
  }
  return `${Math.round(ms / 1000)} s` as Duration;
}

// =====================================================================
// Fallback en mémoire (si Upstash pas configuré)
// =====================================================================

interface MemoryEntry {
  count: number;
  resetAt: number;
}

const memoryStore = new Map<string, MemoryEntry>();

function checkMemoryLimit(
  identifier: string,
  action: string,
  maxAttempts: number,
  windowMs: number
) {
  const key = `${action}:${identifier}`;
  const now = Date.now();
  const existing = memoryStore.get(key);

  if (!existing || existing.resetAt < now) {
    const resetAt = now + windowMs;
    memoryStore.set(key, { count: 1, resetAt });
    return { success: true, remaining: maxAttempts - 1, reset: resetAt };
  }

  if (existing.count >= maxAttempts) {
    return {
      success: false,
      remaining: 0,
      reset: existing.resetAt,
    };
  }

  existing.count += 1;
  return {
    success: true,
    remaining: maxAttempts - existing.count,
    reset: existing.resetAt,
  };
}

// =====================================================================
// Presets
// =====================================================================

export const RATE_LIMITS = {
  login: { maxAttempts: 10, windowMs: 15 * 60 * 1000 },
  register: { maxAttempts: 5, windowMs: 60 * 60 * 1000 },
  resendVerification: { maxAttempts: 3, windowMs: 60 * 60 * 1000 },
  createPaymentRequest: { maxAttempts: 30, windowMs: 60 * 1000 },
  submitPayment: { maxAttempts: 10, windowMs: 60 * 1000 },
  openDispute: { maxAttempts: 5, windowMs: 60 * 60 * 1000 },
  payoutRegister: { maxAttempts: 10, windowMs: 60 * 1000 },
  manualConfirm: { maxAttempts: 60, windowMs: 60 * 1000 },
  sync: { maxAttempts: 60, windowMs: 60 * 1000 },
  default: { maxAttempts: 100, windowMs: 60 * 1000 },
} as const;

export type RateLimitAction = keyof typeof RATE_LIMITS;

// =====================================================================
// Helper : extraire l'identifiant client
// =====================================================================

export function getClientIdentifier(req: Request, fallback?: string): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const ip = forwarded.split(',')[0].trim();
    if (ip) return ip;
  }
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp;
  return fallback || 'unknown';
}

// =====================================================================
// Fonction principale
// =====================================================================

export async function enforceRateLimit(
  req: Request,
  action: RateLimitAction,
  customIdentifier?: string
): Promise<
  | { ok: true; remaining: number }
  | { ok: false; response: Response }
> {
  const config = RATE_LIMITS[action] || RATE_LIMITS.default;
  const identifier = customIdentifier || getClientIdentifier(req);

  let result: { success: boolean; remaining: number; reset: number };

  const limiter = getUpstashLimiter(action, config.maxAttempts, config.windowMs);

  if (limiter) {
    try {
      const r = await limiter.limit(identifier);
      result = {
        success: r.success,
        remaining: r.remaining,
        reset: r.reset,
      };
    } catch (err) {
      console.error('[RateLimit] Upstash error, fallback to memory:', err);
      result = checkMemoryLimit(identifier, action, config.maxAttempts, config.windowMs);
    }
  } else {
    result = checkMemoryLimit(identifier, action, config.maxAttempts, config.windowMs);
  }

  if (result.success) {
    return { ok: true, remaining: result.remaining };
  }

  const retryAfterSeconds = Math.max(0, Math.ceil((result.reset - Date.now()) / 1000));

  return {
    ok: false,
    response: new Response(
      JSON.stringify({
        success: false,
        error: `Trop de tentatives. Réessayez dans ${retryAfterSeconds} secondes.`,
        retry_after: retryAfterSeconds,
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(retryAfterSeconds),
          'X-RateLimit-Limit': String(config.maxAttempts),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(result.reset),
        },
      }
    ),
  };
}
