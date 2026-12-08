"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function WorkflowsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Workflows error:", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
      <div className="w-14 h-14 rounded-2xl bg-red-50 border border-[rgba(34,42,53,0.06)] flex items-center justify-center mb-5">
        <AlertTriangle className="h-6 w-6 text-red-500" />
      </div>
      <h2 className="text-lg font-semibold text-[#171717] mb-1.5">
        Failed to load workflows
      </h2>
      <p className="text-sm text-[#6B7280] max-w-sm mb-6">
        Something went wrong. Please try refreshing or go back to the home page.
      </p>
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="flex items-center gap-2 px-5 py-2.5 bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#333] transition-all"
        >
          <RefreshCw className="h-4 w-4" />
          Try Again
        </button>
        <Link
          href="/"
          className="flex items-center gap-2 px-5 py-2.5 bg-[#F3F4F6] text-[#171717] text-sm font-medium rounded-xl hover:bg-[#E5E7EB] transition-all"
        >
          <ArrowLeft className="h-4 w-4" />
          Go Home
        </Link>
      </div>
      {error.digest && (
        <p className="mt-6 text-xs text-[#9CA3AF]">Error ID: {error.digest}</p>
      )}
    </div>
  );
}
