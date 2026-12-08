"use client";

import { useEffect, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Simple analytics wrapper - replace with PostHog, Mixpanel, or Google Analytics
// For PostHog: npm install posthog-js
// For Mixpanel: npm install mixpanel-browser
// For GA4: use @next/third-parties/google

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    posthog?: {
      capture: (event: string, properties?: Record<string, unknown>) => void;
      identify: (userId: string, properties?: Record<string, unknown>) => void;
    };
  }
}

function AnalyticsInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    // Track page views
    const url = pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : "");
    
    // Google Analytics 4
    if (typeof window !== "undefined" && window.gtag) {
      window.gtag("config", process.env.NEXT_PUBLIC_GA_ID || "", {
        page_path: url,
      });
    }

    // PostHog
    if (typeof window !== "undefined" && window.posthog) {
      window.posthog.capture("$pageview", { path: url });
    }

    // Console log in development
    if (process.env.NODE_ENV === "development") {
      console.log("[Analytics] Page view:", url);
    }
  }, [pathname, searchParams]);

  return null;
}

export function Analytics() {
  return (
    <Suspense fallback={null}>
      <AnalyticsInner />
    </Suspense>
  );
}

// Utility functions for tracking events
export const trackEvent = (
  eventName: string,
  properties?: Record<string, unknown>
) => {
  // Google Analytics
  if (typeof window !== "undefined" && window.gtag) {
    window.gtag("event", eventName, properties);
  }

  // PostHog
  if (typeof window !== "undefined" && window.posthog) {
    window.posthog.capture(eventName, properties);
  }

  // Console log in development
  if (process.env.NODE_ENV === "development") {
    console.log("[Analytics] Event:", eventName, properties);
  }
};

// Track video generation
export const trackVideoGeneration = (
  model: string,
  duration: number,
  status: "started" | "completed" | "failed"
) => {
  trackEvent("video_generation", {
    model,
    duration,
    status,
    timestamp: new Date().toISOString(),
  });
};

// Track feature usage
export const trackFeatureUsage = (feature: string, details?: Record<string, unknown>) => {
  trackEvent("feature_used", {
    feature,
    ...details,
  });
};

// Identify user (for logged in users)
export const identifyUser = (userId: string, properties?: Record<string, unknown>) => {
  if (typeof window !== "undefined" && window.posthog) {
    window.posthog.identify(userId, properties);
  }
};
