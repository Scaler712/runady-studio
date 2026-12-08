import { createClient } from '@supabase/supabase-js';
import type { ToolContext } from './types';
import { isBillingEnabled, tierHasFeature } from '../lib/tiers';

/**
 * Validates a Bearer token and returns an authenticated ToolContext.
 * Supports Supabase JWT tokens (from supabase.auth.getSession()).
 */
export async function authenticateToken(token: string): Promise<ToolContext> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase configuration');
  }

  // Create a client authenticated with the user's JWT
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    throw new Error('Invalid or expired token');
  }

  // Resolve workspace from profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('active_workspace_id')
    .eq('id', user.id)
    .single();

  const workspaceId = profile?.active_workspace_id;
  if (!workspaceId) {
    throw new Error('No active workspace found');
  }

  // Verify membership
  const { data: membership } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('team_id', workspaceId)
    .eq('user_id', user.id)
    .single();

  if (!membership) {
    throw new Error('Not a member of active workspace');
  }

  // Gate MCP access by plan only when billing is enabled (self-hosted: always allowed)
  if (isBillingEnabled()) {
    const { data: team } = await supabase
      .from('teams')
      .select('plan')
      .eq('id', workspaceId)
      .single();

    const plan = team?.plan || 'free';
    if (!tierHasFeature(plan, 'mcpAccess')) {
      throw new Error(
        `MCP access requires the Pro plan or higher (current: ${plan}). ` +
        `Upgrade at ${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/settings?tab=billing`
      );
    }
  }

  return { userId: user.id, workspaceId, supabase, token };
}

/**
 * Extract Bearer token from an Authorization header value.
 */
export function extractBearerToken(authHeader: string | undefined | null): string | null {
  if (!authHeader?.startsWith('Bearer ')) return null;
  return authHeader.substring(7).trim() || null;
}
