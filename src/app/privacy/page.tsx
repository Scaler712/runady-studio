"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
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

        <h1 className="text-3xl font-semibold text-[#171717] tracking-tight mb-6">Privacy</h1>

        <div className="text-[#374151] text-[15px] leading-relaxed space-y-4">
          <p>
            This is a self-hosted instance of Runady, an open-source project. The person or
            organization running this instance is responsible for how your data is handled here.
          </p>
          <p>
            Runady stores your account, projects, workflows, generated media and any API keys
            you add in the Supabase project configured by the operator. Prompts and media are
            sent to the AI providers you choose (for example OpenAI, Anthropic, Kie.ai, fal.ai,
            ElevenLabs) using your own keys, and those providers process them under their own
            terms.
          </p>
          <p>
            If you run this instance yourself, replace this page with your own privacy policy
            before inviting other users.
          </p>
        </div>
      </div>
    </div>
  );
}
