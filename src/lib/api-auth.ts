import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SupabaseClient } from "@supabase/supabase-js";
import { getClientIP } from "./rate-limit";

export interface AuthenticatedRequest extends NextRequest {
  userId: string;
  workspaceId: string;
  supabase: SupabaseClient;
}

export type ApiHandler = (
  request: NextRequest,
  context?: { params?: Promise<Record<string, string>> }
) => Promise<NextResponse>;

export type AuthenticatedApiHandler = (
  request: AuthenticatedRequest,
  context?: { params?: Promise<Record<string, string>> }
) => Promise<NextResponse>;

/**
 * Middleware wrapper that requires authentication for API routes.
 * Supports both cookie-based auth and Bearer token auth.
 * Returns 401 if user is not authenticated.
 */
export function withAuth(handler: AuthenticatedApiHandler): ApiHandler {
  return async (request: NextRequest, context) => {
    try {
      // Check for Bearer token in Authorization header first
      const authHeader = request.headers.get("authorization");
      const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : null;

      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll() {
              return request.cookies.getAll();
            },
            setAll() {
              // Read-only for API routes
            },
          },
          // If Bearer token provided, use it for auth
          ...(bearerToken && {
            global: {
              headers: {
                Authorization: `Bearer ${bearerToken}`,
              },
            },
          }),
        }
      );

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser(bearerToken || undefined);

      if (error || !user) {
        const ip = getClientIP(request);
        const endpoint = new URL(request.url).pathname;
        console.warn(`[SECURITY] Auth failure | ip=${ip} endpoint=${endpoint} reason=${error?.message || 'no_user'}`);
        return NextResponse.json(
          { error: "Unauthorized. Please log in." },
          { status: 401 }
        );
      }

      // Add userId and authenticated supabase client to request
      const authenticatedRequest = request as AuthenticatedRequest;
      authenticatedRequest.userId = user.id;
      authenticatedRequest.supabase = supabase;

      // Resolve workspace: header override > profile active_workspace_id
      const headerWorkspaceId = request.headers.get("x-workspace-id");
      let workspaceId = headerWorkspaceId;

      if (!workspaceId) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("active_workspace_id")
          .eq("id", user.id)
          .single();
        workspaceId = profile?.active_workspace_id ?? null;
      }

      // workspaceId is required for all authenticated requests
      if (!workspaceId) {
        return NextResponse.json(
          { error: "No active workspace. Please select or create a workspace." },
          { status: 400 }
        );
      }

      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(workspaceId)) {
        return NextResponse.json(
          { error: "Invalid workspace ID format" },
          { status: 400 }
        );
      }

      // Verify user is a member of this workspace (runs in parallel with nothing else now,
      // but was previously sequential after profile fetch — keeping structure clean)
      const { data: membership } = await supabase
        .from("workspace_members")
        .select("role")
        .eq("team_id", workspaceId)
        .eq("user_id", user.id)
        .single();

      if (!membership) {
        const ip = getClientIP(request);
        const endpoint = new URL(request.url).pathname;
        console.warn(`[SECURITY] Workspace access denied | ip=${ip} endpoint=${endpoint} user=${user.id} workspace=${workspaceId}`);
        return NextResponse.json(
          { error: "Not a member of this workspace" },
          { status: 403 }
        );
      }

      authenticatedRequest.workspaceId = workspaceId;

      return handler(authenticatedRequest, context);
    } catch (error) {
      console.error("Auth middleware error:", error);
      return NextResponse.json(
        { error: "Authentication failed" },
        { status: 401 }
      );
    }
  };
}

/**
 * Optional auth - adds userId if available but doesn't require it.
 * Useful for routes that work for both authenticated and anonymous users.
 */
export function withOptionalAuth(handler: ApiHandler): ApiHandler {
  return async (request: NextRequest, context) => {
    try {
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll() {
              return request.cookies.getAll();
            },
            setAll() {},
          },
        }
      );

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        (request as AuthenticatedRequest).userId = user.id;
      }

      return handler(request, context);
    } catch {
      return handler(request, context);
    }
  };
}
