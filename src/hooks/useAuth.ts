"use client";

import { useEffect, useState, useRef } from "react";
import { User } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";

// Cache auth state globally to prevent flash on re-renders
let cachedUser: User | null = null;
let hasInitialized = false;

export function useAuth() {
  const [user, setUser] = useState<User | null>(cachedUser);
  const [loading, setLoading] = useState(!hasInitialized);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const supabase = getSupabaseClient();

    // Set up listener FIRST so we catch the INITIAL_SESSION event
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event: string, session: { user: User | null } | null) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
          if (mountedRef.current) {
            cachedUser = session?.user ?? null;
            hasInitialized = true;
            setUser(session?.user ?? null);
            setLoading(false);
          }
        }
      }
    );

    // Also call getUser() to verify session server-side (handles token refresh)
    if (!hasInitialized) {
      supabase.auth.getUser().then(({ data: { user: currentUser } }: { data: { user: User | null } }) => {
        if (mountedRef.current) {
          cachedUser = currentUser;
          hasInitialized = true;
          setUser(currentUser);
          setLoading(false);
        }
      });
    }

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    const supabase = getSupabaseClient();
    cachedUser = null;
    hasInitialized = false;
    await supabase.auth.signOut();
  };

  return { user, loading, signOut };
}

// Export a function to clear the cache (useful for testing or force refresh)
export function clearAuthCache() {
  cachedUser = null;
  hasInitialized = false;
}
