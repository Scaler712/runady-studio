"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Loader2, Eye, EyeOff, CheckCircle } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    // Supabase will automatically pick up the recovery token from the URL hash
    const supabase = getSupabaseClient();
    supabase.auth.onAuthStateChange((event: string) => {
      if (event === "PASSWORD_RECOVERY") {
        setSessionReady(true);
      }
    });

    // Also check if we already have a session (in case event already fired)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    supabase.auth.getSession().then(({ data }: any) => {
      if (data?.session) setSessionReady(true);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);

    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      setSuccess(true);
      setLoading(false);
      setTimeout(() => router.push("/dashboard"), 2000);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-[#FCFCFC] flex items-center justify-center p-6">
        <div className="w-full max-w-[400px]">
          <div className="bg-white rounded-2xl p-8 border border-[rgba(34,42,53,0.06)] text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
            <div className="w-16 h-16 bg-green-50 rounded-2xl flex items-center justify-center mx-auto mb-5">
              <CheckCircle className="h-7 w-7 text-green-600" />
            </div>
            <h1 className="text-xl font-semibold text-[#171717] mb-2">Password updated</h1>
            <p className="text-[#6B7280]">
              Redirecting you to the app...
            </p>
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
            Set new password
          </h1>
          <p className="text-sm text-[#6B7280] text-center mb-8">
            Enter your new password below
          </p>

          {!sessionReady ? (
            <div className="text-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-[#9CA3AF] mx-auto mb-3" />
              <p className="text-sm text-[#9CA3AF]">Verifying reset link...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest mb-2 block">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    required
                    minLength={6}
                    className="w-full pl-11 pr-11 py-3 bg-white border border-[rgba(34,42,53,0.07)] rounded-xl text-[#171717] text-sm placeholder:text-[#D1D5DB] focus:outline-none focus:border-[#C15F3C] focus:ring-1 focus:ring-[#C15F3C] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#6B7280] transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest mb-2 block">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    required
                    minLength={6}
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
                Update password
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
