"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { KeyRound, X } from "lucide-react";

const DISMISS_KEY = "runady_keys_banner_dismissed";

export function MissingKeysBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Don't show if already dismissed this session
    if (sessionStorage.getItem(DISMISS_KEY)) return;

    let cancelled = false;

    fetch("/api/user-keys")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.hasKeys) return;
        const anyKeyConnected = Object.values(data.hasKeys as Record<string, boolean>).some(Boolean);
        if (!anyKeyConnected) {
          setVisible(true);
        }
      })
      .catch(() => {
        // Silently ignore — don't block UI if the check fails
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="flex items-center gap-3 px-4 py-2.5 bg-[#FFFBEB] border border-[#F59E0B]/20 rounded-xl text-sm mb-4">
      <KeyRound className="h-4 w-4 text-[#D97706] flex-shrink-0" />
      <p className="flex-1 text-[#92400E]">
        Connect your AI keys to start creating.{" "}
        <Link
          href="/settings?tab=connections"
          className="font-medium text-[#D97706] hover:text-[#B45309] underline underline-offset-2"
        >
          Set up keys &rarr;
        </Link>
      </p>
      <button
        onClick={() => {
          setVisible(false);
          sessionStorage.setItem(DISMISS_KEY, "1");
        }}
        className="p-1 rounded-lg hover:bg-[#FEF3C7] transition-colors flex-shrink-0"
        aria-label="Dismiss"
      >
        <X className="h-3.5 w-3.5 text-[#D97706]" />
      </button>
    </div>
  );
}
