"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FCFCFC]">
      <div className="max-w-3xl mx-auto px-4 py-12 md:px-8 md:py-20">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-[#9CA3AF] hover:text-[#171717] transition-colors mb-8"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>

        <h1 className="text-3xl font-semibold text-[#171717] tracking-tight mb-6">Terms</h1>

        <div className="text-[#374151] text-[15px] leading-relaxed space-y-4">
          <p>
            This is a self-hosted instance of Runady. The software is provided under the MIT
            License, without warranty of any kind. See the LICENSE file in the source repository.
          </p>
          <p>
            You are responsible for the content you generate and for following the terms of the
            AI providers whose API keys you connect.
          </p>
          <p>
            If you run this instance for other people, replace this page with your own terms.
          </p>
        </div>
      </div>
    </div>
  );
}
