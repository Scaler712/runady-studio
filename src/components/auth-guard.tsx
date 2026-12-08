"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

interface AuthGuardProps {
  children: React.ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [showLoader, setShowLoader] = useState(false);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.push("/login");
      return;
    }

    // Enforce onboarding — redirect if not completed
    // Skip check if already on the onboarding page
    if (pathname !== "/onboarding") {
      const onboardingComplete =
        user.user_metadata?.onboarding_complete === true ||
        localStorage.getItem("runady_onboarding_complete") === "true";

      if (!onboardingComplete) {
        router.push("/onboarding");
      }
    }
  }, [user, loading, router, pathname]);

  // Only show loader after a small delay to prevent flash
  useEffect(() => {
    if (loading) {
      const timer = setTimeout(() => {
        setShowLoader(true);
      }, 200);
      return () => clearTimeout(timer);
    } else {
      setShowLoader(false);
    }
  }, [loading]);

  // Still loading
  if (loading) {
    if (!showLoader) {
      return <div className="min-h-screen bg-[#F8F8F7]" />;
    }
    return (
      <div className="min-h-screen bg-[#F8F8F7] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-[#1A1A1A]" />
          <p className="text-sm text-[#6B6B6B]">Loading...</p>
        </div>
      </div>
    );
  }

  // Not logged in - will redirect
  if (!user) {
    return <div className="min-h-screen bg-[#F8F8F7]" />;
  }

  // User is authenticated
  return <>{children}</>;
}
