// Distributed rate limiter using Upstash Redis
// Falls back to in-memory when Redis is not configured

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  windowMs: 60 * 1000,
  maxRequests: 30,
};

export const RATE_LIMITS = {
  default: DEFAULT_CONFIG,
  videoGeneration: { windowMs: 60 * 1000, maxRequests: 5 },
  imageGeneration: { windowMs: 60 * 1000, maxRequests: 10 },
  aiGeneration: { windowMs: 60 * 1000, maxRequests: 15 },
  auth: { windowMs: 15 * 60 * 1000, maxRequests: 10 },
  upload: { windowMs: 60 * 1000, maxRequests: 20 },
} as const;

// ─── Upstash Redis rate limiter (distributed) ──────────────

const hasRedis = !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);

const redis = hasRedis
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    })
  : null;

// Create Upstash rate limiters per config type
const upstashLimiters = new Map<string, Ratelimit>();

function getUpstashLimiter(config: RateLimitConfig): Ratelimit | null {
  if (!redis) return null;

  const key = `${config.windowMs}:${config.maxRequests}`;
  let limiter = upstashLimiters.get(key);
  if (!limiter) {
    const windowSec = Math.ceil(config.windowMs / 1000);
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(config.maxRequests, `${windowSec} s`),
      prefix: "rl",
    });
    upstashLimiters.set(key, limiter);
  }
  return limiter;
}

// ─── In-memory fallback ────────────────────────────────────

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();

function inMemoryRateLimit(
  identifier: string,
  config: RateLimitConfig
): { success: boolean; remaining: number; resetIn: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(identifier);

  // Clean up expired entries periodically
  if (Math.random() < 0.01) {
    for (const [key, val] of rateLimitMap.entries()) {
      if (now > val.resetTime) {
        rateLimitMap.delete(key);
      }
    }
  }

  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(identifier, {
      count: 1,
      resetTime: now + config.windowMs,
    });
    return {
      success: true,
      remaining: config.maxRequests - 1,
      resetIn: config.windowMs,
    };
  }

  if (entry.count >= config.maxRequests) {
    return {
      success: false,
      remaining: 0,
      resetIn: entry.resetTime - now,
    };
  }

  entry.count++;
  return {
    success: true,
    remaining: config.maxRequests - entry.count,
    resetIn: entry.resetTime - now,
  };
}

// ─── Unified rate limit function ───────────────────────────

export async function rateLimit(
  identifier: string,
  config: RateLimitConfig = DEFAULT_CONFIG
): Promise<{ success: boolean; remaining: number; resetIn: number }> {
  const upstash = getUpstashLimiter(config);

  if (upstash) {
    try {
      const result = await upstash.limit(identifier);
      return {
        success: result.success,
        remaining: result.remaining,
        resetIn: result.reset ? result.reset - Date.now() : config.windowMs,
      };
    } catch (err) {
      // Fall back to in-memory if Redis is down
      console.warn("[Rate Limit] Upstash error, falling back to in-memory:", err);
    }
  }

  return inMemoryRateLimit(identifier, config);
}

// Helper to get client IP from request
export function getClientIP(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIP = request.headers.get("x-real-ip");

  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  if (realIP) {
    return realIP;
  }
  return "unknown";
}

// Legacy sync wrapper for backwards compatibility
export function withRateLimit(
  handler: (req: Request) => Promise<Response>,
  config: RateLimitConfig = DEFAULT_CONFIG
) {
  return async (req: Request): Promise<Response> => {
    const ip = getClientIP(req);
    const endpoint = new URL(req.url).pathname;
    const identifier = `${ip}:${endpoint}`;

    const result = await rateLimit(identifier, config);

    if (!result.success) {
      return new Response(
        JSON.stringify({
          error: "Too many requests",
          retryAfter: Math.ceil(result.resetIn / 1000),
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(Math.ceil(result.resetIn / 1000)),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(Math.ceil(result.resetIn / 1000)),
          },
        }
      );
    }

    const response = await handler(req);

    const newHeaders = new Headers(response.headers);
    newHeaders.set("X-RateLimit-Remaining", String(result.remaining));
    newHeaders.set("X-RateLimit-Reset", String(Math.ceil(result.resetIn / 1000)));

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: newHeaders,
    });
  };
}
