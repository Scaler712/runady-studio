import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit, RATE_LIMITS, getClientIP } from "./rate-limit";
import { withAuth, AuthenticatedApiHandler, ApiHandler } from "./api-auth";
import type { AuthenticatedRequest } from "./api-auth";
import { checkDailyLimit, incrementDailyCount } from "./feature-gate";
export type { AuthenticatedRequest } from "./api-auth";

type RateLimitType = keyof typeof RATE_LIMITS;

/** Generation type for daily limit enforcement */
export type GenerationType = "video" | "image" | null;

interface ApiConfig {
  auth?: boolean;
  rateLimit?: RateLimitType;
}

/**
 * Wraps an API handler with authentication and rate limiting.
 */
export function createApiHandler(
  handler: AuthenticatedApiHandler | ApiHandler,
  config: ApiConfig = {}
): ApiHandler {
  return async (request: NextRequest, context) => {
    // Apply rate limiting first
    if (config.rateLimit) {
      const ip = getClientIP(request);
      const endpoint = new URL(request.url).pathname;
      const identifier = `${ip}:${endpoint}`;
      const rateLimitConfig = RATE_LIMITS[config.rateLimit];

      const result = await rateLimit(identifier, rateLimitConfig);

      if (!result.success) {
        // Security event: rate limit exceeded
        console.warn(`[SECURITY] Rate limit exceeded | ip=${ip} endpoint=${endpoint} limit=${config.rateLimit}`);
        return NextResponse.json(
          {
            error: "Too many requests. Please try again later.",
            retryAfter: Math.ceil(result.resetIn / 1000),
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(Math.ceil(result.resetIn / 1000)),
              "X-RateLimit-Remaining": "0",
              "X-RateLimit-Reset": String(Math.ceil(result.resetIn / 1000)),
            },
          }
        );
      }
    }

    // Apply auth if required
    if (config.auth) {
      return withAuth(handler as AuthenticatedApiHandler)(request, context);
    }

    return (handler as ApiHandler)(request, context);
  };
}

/**
 * Validates request body against a Zod schema.
 * Returns parsed data or throws ApiError.
 */
export async function validateBody<T extends z.ZodType>(
  request: NextRequest,
  schema: T
): Promise<z.infer<T>> {
  let body: unknown;

  try {
    body = await request.json();
  } catch (jsonError) {
    console.error("JSON parse error:", jsonError);
    throw new ApiError("Invalid JSON in request body", 400);
  }

  try {
    return schema.parse(body);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const zodError = error as z.ZodError;
      const messages = zodError.issues.map((e) => `${e.path.join(".")}: ${e.message}`);
      console.error("Validation error:", messages);
      throw new ApiError(`Validation failed: ${messages.join(", ")}`, 400);
    }
    console.error("Unknown validation error:", error);
    throw new ApiError("Invalid request body", 400);
  }
}

/**
 * Custom error class for API errors with status codes.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number = 500,
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Handles errors and returns appropriate JSON responses.
 * Hides internal error details in production.
 */
export function handleApiError(error: unknown): NextResponse {
  console.error("API Error:", error);

  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode }
    );
  }

  if (error instanceof z.ZodError) {
    return NextResponse.json(
      { error: "Invalid request data" },
      { status: 400 }
    );
  }

  // Pass through error messages so workflow UI can show actionable info
  const message = error instanceof Error ? error.message : "An unexpected error occurred";

  return NextResponse.json({ error: message }, { status: 500 });
}

/**
 * Wraps an async handler with error handling.
 */
export function withErrorHandling(handler: ApiHandler): ApiHandler {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      return handleApiError(error);
    }
  };
}

/**
 * Complete API handler wrapper with auth, rate limiting, error handling,
 * and optional daily generation limit enforcement.
 *
 * @param handler - The authenticated API handler
 * @param rateLimitType - IP-based rate limit category
 * @param generationType - If set, enforces daily generation limits (video/image)
 *                         and auto-increments the count on success (2xx response)
 */
export function protectedApi(
  handler: AuthenticatedApiHandler,
  rateLimitType: RateLimitType = "default",
  generationType?: GenerationType
): ApiHandler {
  const wrappedHandler: AuthenticatedApiHandler = generationType
    ? async (request, context) => {
        // Check daily limit before running the handler
        const limitCheck = await checkDailyLimit(
          request.supabase,
          request.workspaceId,
          generationType
        );

        if (!limitCheck.allowed) {
          return NextResponse.json(
            {
              error: `Daily ${generationType} limit reached (${limitCheck.limit}/${limitCheck.limit}). Upgrade your plan for unlimited generations.`,
              code: "DAILY_LIMIT_REACHED",
              limit: limitCheck.limit,
              remaining: 0,
              upgradeUrl: "/settings?tab=billing",
            },
            { status: 429 }
          );
        }

        // Run the actual handler
        const response = await handler(request, context);

        // Increment count only on success (2xx status)
        if (response.status >= 200 && response.status < 300) {
          // Fire-and-forget — don't block the response
          incrementDailyCount(request.supabase, request.workspaceId, generationType).catch(
            (err) => console.error("[daily-limit] Failed to increment count:", err)
          );
        }

        return response;
      }
    : handler;

  return withErrorHandling(
    createApiHandler(wrappedHandler, { auth: true, rateLimit: rateLimitType })
  );
}

/**
 * Public API handler with rate limiting and error handling (no auth).
 */
export function publicApi(
  handler: ApiHandler,
  rateLimitType: RateLimitType = "default"
): ApiHandler {
  return withErrorHandling(
    createApiHandler(handler, { auth: false, rateLimit: rateLimitType })
  );
}
