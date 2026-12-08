"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    console.error("App error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#FCFCFC] flex items-center justify-center p-8">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <AlertTriangle className="h-10 w-10 text-red-500" />
        </div>
        <h1 className="text-2xl font-semibold text-[#171717] tracking-tight mb-2">
          Something went wrong
        </h1>
        <p className="text-[#6B7280] mb-8">
          We apologize for the inconvenience. An unexpected error occurred.
        </p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={reset}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#171717] text-white rounded-xl hover:bg-[#2a2a2a] transition-colors font-medium"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F3F4F6] text-[#171717] rounded-xl hover:bg-[#E5E7EB] transition-colors font-medium"
          >
            <Home className="h-4 w-4" />
            Go Home
          </Link>
        </div>
        {error.digest && (
          <p className="mt-6 text-xs text-[#9CA3AF]">Error ID: {error.digest}</p>
        )}
      </div>
    </div>
  );
}
