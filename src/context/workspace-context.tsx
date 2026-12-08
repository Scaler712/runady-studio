"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Team, WorkspaceMember, WorkspaceRole } from "@/lib/supabase/types";

export type WorkspaceMembership = WorkspaceMember & { teams: Team };

interface WorkspaceContextType {
  workspace: Team | null;
  workspaceId: string | null;
  workspaces: WorkspaceMembership[];
  role: WorkspaceRole | null;
  switchWorkspace: (id: string) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  createWorkspace: (name: string) => Promise<Team | null>;
  loading: boolean;
  /** @deprecated Credit system removed in BYOK pivot */
  totalCredits: number;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

const WORKSPACE_KEY = "runady_active_workspace";

// Hydrate workspaceId synchronously so pages can fire queries on first paint
// instead of waiting a full network round trip for workspace_members.
function readCachedWorkspaceId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(WORKSPACE_KEY);
  } catch {
    return null;
  }
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [cachedWorkspaceId] = useState<string | null>(() => readCachedWorkspaceId());
  const [workspace, setWorkspace] = useState<Team | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceMembership[]>([]);
  const [role, setRole] = useState<WorkspaceRole | null>(null);
  const [loading, setLoading] = useState(true);
  const fetchedRef = useRef(false);

  const fetchWorkspaces = useCallback(async () => {
    if (!user) {
      setWorkspace(null);
      setWorkspaces([]);
      setRole(null);
      setLoading(false);
      return;
    }

    const supabase = getSupabaseClient();

    const { data: memberships, error } = await supabase
      .from("workspace_members")
      .select("*, teams(*)")
      .eq("user_id", user.id);

    if (error || !memberships?.length) {
      setLoading(false);
      return;
    }

    const typed = memberships as unknown as WorkspaceMembership[];
    setWorkspaces(typed);

    // Resolve active workspace: localStorage > profile > first owned
    const stored = typeof window !== "undefined" ? localStorage.getItem(WORKSPACE_KEY) : null;
    let activeId = stored;

    if (!activeId) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("active_workspace_id")
        .eq("id", user.id)
        .single();
      activeId = profile?.active_workspace_id ?? null;
    }

    const match = typed.find((m) => m.team_id === activeId)
      ?? typed.find((m) => m.role === "owner")
      ?? typed[0];

    if (match?.teams) {
      setWorkspace(match.teams);
      setRole(match.role as WorkspaceRole);
      if (typeof window !== "undefined") {
        localStorage.setItem(WORKSPACE_KEY, match.team_id);
      }
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user && !fetchedRef.current) {
      fetchedRef.current = true;
      fetchWorkspaces();
    }
    if (!user) {
      fetchedRef.current = false;
      setWorkspace(null);
      setWorkspaces([]);
      setRole(null);
      setLoading(false);
    }
  }, [user, fetchWorkspaces]);

  const switchWorkspace = useCallback(async (id: string) => {
    if (!user) return;

    const match = workspaces.find((m) => m.team_id === id);
    if (!match?.teams) return;

    setWorkspace(match.teams);
    setRole(match.role as WorkspaceRole);
    if (typeof window !== "undefined") {
      localStorage.setItem(WORKSPACE_KEY, id);
    }

    // Persist to profile
    const supabase = getSupabaseClient();
    await supabase
      .from("profiles")
      .update({ active_workspace_id: id })
      .eq("id", user.id);
  }, [user, workspaces]);

  const createWorkspace = useCallback(async (name: string): Promise<Team | null> => {
    if (!user) return null;

    const supabase = getSupabaseClient();

    // Use SECURITY DEFINER RPC to atomically create team + membership
    const { data, error } = await supabase.rpc("create_workspace", { p_name: name });

    if (error || !data) {
      console.error("Error creating workspace:", error?.message);
      return null;
    }

    const teamId = data as string;

    // Fetch the created team
    const { data: team } = await supabase
      .from("teams")
      .select("*")
      .eq("id", teamId)
      .single();

    if (!team) return null;

    // Reset fetchedRef so fetchWorkspaces runs fresh
    fetchedRef.current = false;
    await fetchWorkspaces();

    // Switch using the team directly (avoid stale state)
    setWorkspace(team as Team);
    setRole("owner");
    if (typeof window !== "undefined") {
      localStorage.setItem(WORKSPACE_KEY, teamId);
    }

    return team as Team;
  }, [user, fetchWorkspaces]);

  const refreshWorkspace = useCallback(async () => {
    fetchedRef.current = false;
    await fetchWorkspaces();
  }, [fetchWorkspaces]);

  // Credits removed in BYOK pivot — kept for interface compatibility
  const totalCredits = 0;

  // Expose cached workspaceId immediately so pages can fire queries on first
  // paint. Once `workspace` resolves from the network, switch to the real id
  // (which may differ if the user changed workspaces on another device).
  const workspaceId = workspace?.id ?? cachedWorkspaceId;

  const contextValue = useMemo(
    () => ({
      workspace,
      workspaceId,
      workspaces,
      role,
      switchWorkspace,
      refreshWorkspace,
      createWorkspace,
      loading,
      totalCredits,
    }),
    [workspace, workspaceId, workspaces, role, switchWorkspace, refreshWorkspace, createWorkspace, loading, totalCredits]
  );

  return (
    <WorkspaceContext.Provider value={contextValue}>
      {children}
    </WorkspaceContext.Provider>
  );
}

const defaultContext: WorkspaceContextType = {
  workspace: null,
  workspaceId: null,
  workspaces: [],
  role: null,
  switchWorkspace: async () => {},
  refreshWorkspace: async () => {},
  createWorkspace: async () => null,
  loading: true,
  totalCredits: 0,
};

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  // Return defaults during SSR/prerender when provider isn't mounted
  if (context === undefined) {
    return defaultContext;
  }
  return context;
}
