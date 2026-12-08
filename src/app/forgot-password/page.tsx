"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, Loader2, ArrowLeft } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      setSent(true);
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="min-h-screen bg-[#FCFCFC] flex items-center justify-center p-6">
        <div className="w-full max-w-[400px]">
          <div className="bg-white rounded-2xl p-8 border border-[rgba(34,42,53,0.06)] text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
            <div className="w-16 h-16 bg-green-50 rounded-2xl flex items-center justify-center mx-auto mb-5">
              <Mail className="h-7 w-7 text-green-600" />
            </div>
            <h1 className="text-xl font-semibold text-[#171717] mb-2">Check your email</h1>
            <p className="text-[#6B7280] mb-6">
              We sent a password reset link to <span className="text-[#171717] font-medium">{email}</span>
            </p>
            <Link href="/login" className="text-sm text-[#C15F3C] hover:text-[#A04E30] transition-colors">
              Back to login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FCFCFC] flex items-center justify-center p-6">
      <div className="w-full max-w-[400px]">
        {/* Logo */}
        <Link href="/" className="flex items-center justify-center gap-2 mb-10">
          <span className="font-cal text-2xl text-[#171717] tracking-tight">Runady</span>
          <span className="w-2 h-2 rounded-full bg-[#C15F3C] -ml-1 mb-3"></span>
        </Link>

        {/* Card */}
        <div className="bg-white rounded-2xl p-8 border border-[rgba(34,42,53,0.06)]" style={{ boxShadow: 'var(--shadow-card)' }}>
          <h1 className="text-xl font-semibold text-[#171717] text-center mb-3">
            Reset your password
          </h1>
          <p className="text-sm text-[#6B7280] text-center mb-8">
            Enter your email and we&apos;ll send you a reset link
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest mb-2 block">Email</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full pl-11 pr-4 py-3 bg-white border border-[rgba(34,42,53,0.07)] rounded-xl text-[#171717] text-sm placeholder:text-[#D1D5DB] focus:outline-none focus:border-[#C15F3C] focus:ring-1 focus:ring-[#C15F3C] transition-all"
                />
              </div>
            </div>

            {error && (
              <div className="px-4 py-3 bg-red-50 border border-red-100 rounded-xl">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#171717] text-white font-medium rounded-xl hover:bg-[#333] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Send reset link
            </button>
          </form>

          <p className="text-sm text-[#6B7280] text-center mt-8">
            <Link href="/login" className="text-[#C15F3C] font-medium hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
