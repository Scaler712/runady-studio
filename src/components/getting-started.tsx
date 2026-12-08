"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Video,
  Palette,
  Wand2,
  GitBranch,
  Check,
  X,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";

interface Step {
  id: string;
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
}

const STEPS: Step[] = [
  {
    id: "generate",
    title: "Generate your first video",
    description: "Try any AI video model — Veo, Kling, Runway, and more",
    href: "/generate",
    icon: Video,
  },
  {
    id: "brand",
    title: "Set up your brand kit",
    description: "Add colors, fonts, and logos for consistent content",
    href: "/brand-kit",
    icon: Palette,
  },
  {
    id: "smart-ad",
    title: "Create a Smart Ad",
    description: "AI-powered ad creation with hook frameworks",
    href: "/generate?tab=smartAds",
    icon: Wand2,
  },
  {
    id: "workflow",
    title: "Build a workflow",
    description: "Automate your content pipeline with visual nodes",
    href: "/workflows",
    icon: GitBranch,
  },
];

export function GettingStarted() {
  const [completed, setCompleted] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const persistToUser = useCallback(async (data: { onboarding_completed?: string[]; onboarding_dismissed?: boolean }) => {
    try {
      const supabase = getSupabaseClient();
      await supabase.auth.updateUser({ data });
    } catch {
      // silent — localStorage fallback still works
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const supabase = getSupabaseClient();
        const { data: { user } } = await supabase.auth.getUser();
        const meta = user?.user_metadata;

        if (meta?.onboarding_dismissed) {
          setDismissed(true);
          setLoaded(true);
          return;
        }
        if (Array.isArray(meta?.onboarding_completed) && meta.onboarding_completed.length > 0) {
          setCompleted(meta.onboarding_completed);
        }
      } catch {
        // fallback to localStorage
        const stored = localStorage.getItem("onboarding-completed");
        if (stored) setCompleted(JSON.parse(stored));
        const wasDismissed = localStorage.getItem("onboarding-dismissed");
        if (wasDismissed) setDismissed(true);
      }
      setLoaded(true);
    };
    load();
  }, []);

  const markDone = (id: string) => {
    if (completed.includes(id)) return;
    const next = [...completed, id];
    setCompleted(next);
    localStorage.setItem("onboarding-completed", JSON.stringify(next));
    persistToUser({ onboarding_completed: next });
  };

  const dismiss = () => {
    setDismissed(true);
    localStorage.setItem("onboarding-dismissed", "true");
    persistToUser({ onboarding_dismissed: true });
  };

  if (!loaded || dismissed) return null;

  const progress = Math.round((completed.length / STEPS.length) * 100);

  if (completed.length === STEPS.length) return null;

  return (
    <div
      className="rounded-2xl border bg-white p-5 md:p-6 mb-8 md:mb-12"
      style={{ borderColor: "rgba(34,42,53,0.06)", boxShadow: "var(--shadow-card)" }}
    >
      <div className="flex items-start justify-between mb-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#171717]">Getting Started</h2>
          <p className="text-[13px] text-[#9CA3AF] mt-0.5">
            {completed.length}/{STEPS.length} complete
          </p>
        </div>
        <button
          onClick={dismiss}
          className="text-[#D1D5DB] hover:text-[#9CA3AF] transition-colors p-1"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-[#F3F4F6] rounded-full mb-5 overflow-hidden">
        <div
          className="h-full bg-[#171717] rounded-full transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Steps */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {STEPS.map((step) => {
          const isDone = completed.includes(step.id);
          return (
            <Link
              key={step.id}
              href={step.href}
              onClick={() => markDone(step.id)}
              className={`group flex items-start gap-3 p-3.5 rounded-xl border transition-all ${
                isDone
                  ? "border-green-100 bg-green-50/30"
                  : "border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)] hover:bg-[#FAFAFA]"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  isDone
                    ? "bg-green-100 text-green-600"
                    : "bg-[#F3F4F6] text-[#9CA3AF] group-hover:bg-[#171717] group-hover:text-white"
                } transition-colors`}
              >
                {isDone ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <step.icon className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <p
                  className={`text-[13px] font-medium ${
                    isDone ? "text-green-700 line-through" : "text-[#171717]"
                  }`}
                >
                  {step.title}
                </p>
                <p className="text-[12px] text-[#9CA3AF] mt-0.5 leading-snug">
                  {step.description}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
