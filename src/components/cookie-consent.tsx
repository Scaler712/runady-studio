"use client";

import { useState, useEffect } from "react";

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem("cookie-consent");
    if (!consent) {
      // Small delay so it doesn't flash on page load
      const timer = setTimeout(() => setVisible(true), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const accept = () => {
    localStorage.setItem("cookie-consent", "accepted");
    setVisible(false);
  };

  const decline = () => {
    localStorage.setItem("cookie-consent", "declined");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[100] p-4 md:p-6">
      <div className="max-w-lg mx-auto bg-white rounded-2xl border border-[rgba(34,42,53,0.08)] p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4" style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
        <p className="text-sm text-[#6B7280] flex-1">
          We use cookies for authentication and analytics.{" "}
          <a href="/privacy" className="text-[#C15F3C] hover:underline">
            Privacy Policy
          </a>
        </p>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={decline}
            className="px-4 py-2 text-sm text-[#6B7280] hover:text-[#171717] transition-colors"
          >
            Decline
          </button>
          <button
            onClick={accept}
            className="px-4 py-2 text-sm font-medium text-white bg-[#171717] rounded-xl hover:bg-[#333] transition-colors"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
