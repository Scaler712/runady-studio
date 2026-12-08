"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ExternalLink,
  SkipForward,
  Image as ImageIcon,
  GitBranch,
  LayoutDashboard,
  User,
  FileText,
  Mic,
  Clapperboard,
  Download,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { PhoneFrame } from "@/components/landing/phone-frame";
import { ALL_SHOWCASE_VIDEOS } from "@/lib/landing-data";
import { getSupabaseClient } from "@/lib/supabase/client";

/* ─── Constants ──────────────────────────────────────────── */

const ACCENT = "#C15F3C";
const DARK = "#0A0A0A";
const LIGHT = "#FAFAFA";

const PIPELINE_NODES = [
  { icon: User, label: "Influencer", desc: "Start with your AI avatar" },
  { icon: FileText, label: "Script", desc: "Generate the script" },
  { icon: Mic, label: "Voice", desc: "Clone any voice" },
  { icon: Clapperboard, label: "Lipsync", desc: "Sync it all together" },
  { icon: Download, label: "Export", desc: "Export & scale" },
];

const PROVIDERS = [
  { name: "OpenAI", key: "openai", desc: "Scripts, analysis, GPT Image", essential: true },
  { name: "KIE.ai", key: "kie", desc: "Kling video + Nano Banana images", essential: true },
  { name: "FAL.ai", key: "fal", desc: "FLUX, Recraft, OmniHuman, Veo", essential: true },
  { name: "Anthropic", key: "anthropic", desc: "Claude for scripts & hooks", essential: false },
  { name: "ElevenLabs", key: "elevenlabs", desc: "Premium TTS & voice cloning", essential: false },
  { name: "Replicate", key: "replicate", desc: "Kokoro TTS (free tier)", essential: false },
  { name: "Apify", key: "apify", desc: "Instagram, TikTok scrapers", essential: false },
];

const SETUP_STAGES = [
  { text: "Configuring workspace", duration: 1500 },
  { text: "Loading AI models", duration: 2000 },
  { text: "Pipeline ready", duration: 1000 },
];

const TOTAL_STEPS = 6;

/* Step 0: hero phone fan — pick 3 visually distinct videos */
const HERO_VIDEOS =
  ALL_SHOWCASE_VIDEOS.length >= 7
    ? [ALL_SHOWCASE_VIDEOS[0], ALL_SHOWCASE_VIDEOS[4], ALL_SHOWCASE_VIDEOS[6]]
    : ALL_SHOWCASE_VIDEOS.length === 2
      ? [ALL_SHOWCASE_VIDEOS[0], ALL_SHOWCASE_VIDEOS[1], ALL_SHOWCASE_VIDEOS[0]]
      : ALL_SHOWCASE_VIDEOS.slice(0, 3);

/* ─── Component ──────────────────────────────────────────── */

export default function OnboardingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [connectedKeys, setConnectedKeys] = useState<Record<string, boolean>>({});
  const [keysFetchError, setKeysFetchError] = useState(false);

  // Step 1: pipeline node index
  const [activeNode, setActiveNode] = useState(0);
  const nodeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Step 4: setup stage
  const [setupStage, setSetupStage] = useState(-1);

  const firstName = user?.user_metadata?.full_name?.split(" ")[0] || "";

  /* ─── Mark onboarding complete (persist to Supabase + localStorage) ── */

  const markOnboardingComplete = useCallback(async () => {
    localStorage.setItem("runady_onboarding_complete", "true");
    try {
      const supabase = getSupabaseClient();
      await supabase.auth.updateUser({
        data: { onboarding_complete: true },
      });
    } catch {
      // localStorage already set as fallback
    }
  }, []);

  /* ─── Fetch keys ──────────────────────────────────────── */

  const fetchKeys = useCallback(() => {
    setKeysFetchError(false);
    fetch("/api/user-keys")
      .then((r) => {
        if (!r.ok) throw new Error("Failed to fetch keys");
        return r.json();
      })
      .then((data) => setConnectedKeys(data.hasKeys || {}))
      .catch(() => setKeysFetchError(true));
  }, []);

  useEffect(() => {
    setMounted(true);
    fetchKeys();
  }, [fetchKeys]);

  // Re-fetch keys on tab visibility change (Step 3)
  useEffect(() => {
    if (step !== 3) return;
    const handler = () => {
      if (document.visibilityState === "visible") fetchKeys();
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, [step, fetchKeys]);

  /* ─── Pipeline auto-advance (Step 1) ──────────────────── */

  useEffect(() => {
    if (step !== 1) {
      if (nodeTimerRef.current) clearInterval(nodeTimerRef.current);
      return;
    }
    setActiveNode(0);
    nodeTimerRef.current = setInterval(() => {
      setActiveNode((n) => (n < PIPELINE_NODES.length - 1 ? n + 1 : n));
    }, 1500);
    return () => {
      if (nodeTimerRef.current) clearInterval(nodeTimerRef.current);
    };
  }, [step]);

  /* ─── Setup sequence (Step 4) ─────────────────────────── */

  useEffect(() => {
    if (step !== 4) {
      setSetupStage(-1);
      return;
    }
    let cancelled = false;
    let cumulative = 300;

    setSetupStage(0);
    for (let i = 1; i <= SETUP_STAGES.length; i++) {
      cumulative += SETUP_STAGES[i - 1].duration;
      const delay = cumulative;
      setTimeout(() => {
        if (!cancelled) {
          if (i < SETUP_STAGES.length) setSetupStage(i);
          else setStep(5); // auto-advance to final
        }
      }, delay);
    }
    return () => { cancelled = true; };
  }, [step]);

  /* ─── Navigation ──────────────────────────────────────── */

  const next = useCallback(() => {
    if (step < TOTAL_STEPS - 1) setStep((s) => s + 1);
  }, [step]);

  const prev = useCallback(() => {
    if (step > 0) setStep((s) => s - 1);
  }, [step]);

  const finish = useCallback(
    async (path: string) => {
      await markOnboardingComplete();
      router.push(path);
    },
    [router, markOnboardingComplete]
  );

  const skip = useCallback(async () => {
    await markOnboardingComplete();
    router.push("/dashboard");
  }, [router, markOnboardingComplete]);

  /* ─── Keyboard ────────────────────────────────────────── */

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [next, prev]);

  if (!mounted) return null;

  const isDark = step <= 4;
  const bg = isDark ? DARK : LIGHT;
  const connectedCount = Object.values(connectedKeys).filter(Boolean).length;

  return (
    <motion.div
      className="min-h-screen flex flex-col overflow-hidden relative"
      animate={{ backgroundColor: bg }}
      transition={{ duration: 0.8 }}
    >
      {/* ── Progress bar ─────────────────────────────────── */}
      <div className="fixed top-0 left-0 right-0 z-50 h-[2px]" style={{ backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#F3F4F6" }}>
        <motion.div
          className="h-full"
          style={{ backgroundColor: ACCENT }}
          initial={{ width: "0%" }}
          animate={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        />
      </div>

      {/* ── Skip button (min 44px tap target) ────────────── */}
      <button
        onClick={skip}
        className="fixed top-4 right-4 z-50 flex items-center gap-1.5 px-4 py-3 min-h-[44px] min-w-[44px] text-[13px] transition-colors rounded-lg"
        style={{ color: isDark ? "rgba(255,255,255,0.3)" : "#9CA3AF" }}
      >
        <SkipForward className="h-3.5 w-3.5" />
        Skip intro
      </button>

      {/* ── Steps ────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <AnimatePresence mode="wait">
          {/* ═══════════════════════════════════════════════
              STEP 0: THE IGNITION — Welcome
             ═══════════════════════════════════════════════ */}
          {step === 0 && (
            <motion.div
              key="ignition"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.5 }}
              className="flex flex-col items-center text-center max-w-4xl w-full"
            >
              {/* Radial rust glow */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `radial-gradient(600px circle at 50% 45%, ${ACCENT}15, transparent 70%)`,
                }}
              />

              {/* Phone fan — responsive: smaller on mobile */}
              <div className="relative flex items-center justify-center gap-2 sm:gap-4 mb-10 sm:mb-14">
                {HERO_VIDEOS.map((src, i) => {
                  const isCenter = i === 1;
                  const rotation = i === 0 ? -8 : i === 2 ? 8 : 0;
                  const scale = isCenter ? 1 : 0.88;
                  const z = isCenter ? 10 : 1;
                  return (
                    <motion.div
                      key={`${src}-${i}`}
                      initial={{ opacity: 0, y: 60, rotateZ: rotation * 2 }}
                      animate={{
                        opacity: 1,
                        y: [0, -6, 0],
                        rotateZ: rotation,
                        scale,
                      }}
                      transition={{
                        opacity: { duration: 0.6, delay: i * 0.15 },
                        y: {
                          duration: 3,
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: i * 0.4,
                        },
                        rotateZ: { duration: 0.6, delay: i * 0.15 },
                        scale: { duration: 0.6, delay: i * 0.15 },
                      }}
                      style={{ zIndex: z }}
                    >
                      <PhoneFrame videoSrc={src} className="w-[110px] sm:w-[140px] md:w-[180px]" />
                    </motion.div>
                  );
                })}
              </div>

              {/* Word-by-word headline */}
              <h1 className="text-[26px] sm:text-[32px] md:text-[40px] font-bold text-white tracking-tight leading-tight">
                {(firstName ? `${firstName}, meet your` : "Meet your")
                  .split(" ")
                  .map((word, i) => (
                    <motion.span
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: 0.8 + i * 0.12 }}
                      className="inline-block mr-2"
                    >
                      {word}
                    </motion.span>
                  ))}
                <br />
                {["AI", "production", "engine."].map((word, i) => (
                  <motion.span
                    key={`b-${i}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.3,
                      delay: 0.8 + ((firstName ? firstName.split(" ").length + 2 : 2) + i) * 0.12,
                    }}
                    className="inline-block mr-2"
                    style={i === 2 ? { color: ACCENT } : undefined}
                  >
                    {word}
                  </motion.span>
                ))}
              </h1>

              {/* CTA */}
              <motion.button
                onClick={next}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.8 }}
                className="mt-8 sm:mt-10 group relative inline-flex items-center gap-2 px-8 py-3.5 text-white text-[15px] font-semibold rounded-full overflow-hidden transition-transform hover:scale-[1.02] active:scale-[0.98]"
                style={{ backgroundColor: ACCENT }}
              >
                {/* Shimmer */}
                <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                <span className="relative z-10 flex items-center gap-2">
                  Show me how it works
                  <ArrowRight className="h-4 w-4" />
                </span>
              </motion.button>
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════
              STEP 1: THE PIPELINE ASSEMBLY — Workflow Tour
             ═══════════════════════════════════════════════ */}
          {step === 1 && (
            <motion.div
              key="pipeline"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.5 }}
              className="flex flex-col md:flex-row items-center gap-8 md:gap-12 max-w-5xl w-full"
            >
              {/* Left panel */}
              <div className="w-full md:w-[40%] flex-shrink-0 text-center md:text-left">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <span className="text-[12px] font-mono text-white/30 tracking-widest uppercase">
                    {activeNode + 1} / {PIPELINE_NODES.length}
                  </span>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeNode}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25 }}
                    >
                      <h2 className="text-[24px] sm:text-[28px] md:text-[32px] font-bold text-white tracking-tight mt-3">
                        {PIPELINE_NODES[activeNode].label}
                      </h2>
                      <p className="text-[14px] sm:text-[15px] text-white/50 mt-2">
                        {PIPELINE_NODES[activeNode].desc}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </motion.div>

                <div className="mt-8 md:mt-10 flex gap-3 justify-center md:justify-start">
                  <button
                    onClick={prev}
                    className="flex items-center gap-1.5 px-4 py-3 min-h-[44px] text-[13px] text-white/30 hover:text-white/60 transition-colors"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </button>
                  <button
                    onClick={next}
                    className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] text-white text-[14px] font-medium rounded-full transition-all"
                    style={{ backgroundColor: ACCENT }}
                  >
                    Next
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Right panel — pipeline visualization (responsive SVG) */}
              <div className="w-full md:w-[60%] flex items-center justify-center">
                <svg viewBox="0 0 460 320" className="w-full max-w-[460px]" fill="none">
                  {PIPELINE_NODES.map((node, i) => {
                    // Arrange: 3 on top row, 2 on bottom row (centered)
                    const cols = i < 3 ? 3 : 2;
                    const colIndex = i < 3 ? i : i - 3;
                    const rowWidth = cols * 140;
                    const startX = (460 - rowWidth) / 2 + 70;
                    const x = startX + colIndex * 140;
                    const y = i < 3 ? 80 : 240;
                    const isActive = i <= activeNode;
                    const isCurrent = i === activeNode;
                    const Icon = node.icon;

                    // Draw path to next node
                    let pathD = "";
                    if (i < PIPELINE_NODES.length - 1) {
                      const ni = i + 1;
                      const nCols = ni < 3 ? 3 : 2;
                      const nColIndex = ni < 3 ? ni : ni - 3;
                      const nRowWidth = nCols * 140;
                      const nStartX = (460 - nRowWidth) / 2 + 70;
                      const nx = nStartX + nColIndex * 140;
                      const ny = ni < 3 ? 80 : 240;
                      if (y === ny) {
                        pathD = `M ${x + 30} ${y} L ${nx - 30} ${ny}`;
                      } else {
                        pathD = `M ${x} ${y + 30} C ${x} ${y + 80}, ${nx} ${ny - 80}, ${nx} ${ny - 30}`;
                      }
                    }

                    return (
                      <g key={i}>
                        {pathD && (
                          <motion.path
                            d={pathD}
                            stroke={isActive ? ACCENT : "rgba(255,255,255,0.08)"}
                            strokeWidth={2}
                            fill="none"
                            initial={{ pathLength: 0 }}
                            animate={{ pathLength: i < activeNode ? 1 : 0 }}
                            transition={{ duration: 0.6, delay: 0.1 }}
                          />
                        )}

                        <motion.circle
                          cx={x}
                          cy={y}
                          r={28}
                          fill={isCurrent ? ACCENT : isActive ? `${ACCENT}40` : "rgba(255,255,255,0.04)"}
                          stroke={isCurrent ? ACCENT : isActive ? `${ACCENT}60` : "rgba(255,255,255,0.08)"}
                          strokeWidth={2}
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ duration: 0.4, delay: i * 0.1 }}
                        />

                        {isCurrent && (
                          <motion.circle
                            cx={x}
                            cy={y}
                            r={36}
                            fill="none"
                            stroke={ACCENT}
                            strokeWidth={1}
                            opacity={0.3}
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0, 0.3] }}
                            transition={{ duration: 2, repeat: Infinity }}
                          />
                        )}

                        <foreignObject x={x - 12} y={y - 12} width={24} height={24}>
                          <Icon
                            className="h-6 w-6"
                            style={{
                              color: isCurrent ? "white" : isActive ? ACCENT : "rgba(255,255,255,0.2)",
                            }}
                          />
                        </foreignObject>

                        <text
                          x={x}
                          y={y + 46}
                          textAnchor="middle"
                          fill={isActive ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.2)"}
                          fontSize={12}
                          fontWeight={500}
                        >
                          {node.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════
              STEP 2: THE OUTPUT — Video Showcase (Scrolling)
             ═══════════════════════════════════════════════ */}
          {step === 2 && (
            <motion.div
              key="showcase"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.5 }}
              className="flex flex-col items-center w-full"
            >
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-[13px] sm:text-[14px] text-white/30 font-mono tracking-widest uppercase mb-3"
              >
                The Output
              </motion.p>
              <motion.h2
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="text-[24px] sm:text-[28px] md:text-[32px] font-bold text-white tracking-tight text-center mb-8 sm:mb-10"
              >
                Every video below was made by Runady.
              </motion.h2>

              {/* Auto-scrolling carousel — full width, no horizontal overflow */}
              <div className="relative w-full overflow-hidden">
                {/* Fade edges */}
                <div className="absolute left-0 top-0 bottom-0 w-12 sm:w-24 bg-gradient-to-r from-[#0A0A0A] to-transparent z-10 pointer-events-none" />
                <div className="absolute right-0 top-0 bottom-0 w-12 sm:w-24 bg-gradient-to-l from-[#0A0A0A] to-transparent z-10 pointer-events-none" />

                <div
                  className="flex"
                  style={{
                    width: "max-content",
                    animation: "showcase-scroll 60s linear infinite",
                  }}
                >
                  {[...ALL_SHOWCASE_VIDEOS, ...ALL_SHOWCASE_VIDEOS].map((src, i) => (
                    <div key={`${i}`} className="flex-shrink-0 px-1.5 sm:px-3">
                      <PhoneFrame
                        videoSrc={src}
                        className="w-[110px] sm:w-[130px] md:w-[150px]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8 sm:mt-10 flex gap-3">
                <button
                  onClick={prev}
                  className="flex items-center gap-1.5 px-4 py-3 min-h-[44px] text-[13px] text-white/30 hover:text-white/60 transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  onClick={next}
                  className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] text-white text-[14px] font-medium rounded-full transition-all"
                  style={{ backgroundColor: ACCENT }}
                >
                  Next: Connect your keys
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════
              STEP 3: THE POWER GRID — API Key Setup
             ═══════════════════════════════════════════════ */}
          {step === 3 && (
            <motion.div
              key="keys"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.5 }}
              className="max-w-2xl w-full"
            >
              <div className="text-center mb-8">
                <span className="text-[12px] font-mono text-white/30 tracking-widest uppercase">
                  The Power Grid
                </span>
                <h2 className="text-[24px] sm:text-[28px] md:text-[32px] font-bold text-white tracking-tight mt-2">
                  Bring your own keys
                </h2>
                <p className="mt-2 text-[13px] sm:text-[14px] text-white/40 max-w-sm mx-auto">
                  Connect your AI provider API keys. You pay providers directly — zero markup.
                </p>

                {/* Connection counter */}
                <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 bg-white/[0.03]">
                  <span className="text-[13px] font-mono" style={{ color: connectedCount > 0 ? "#10B981" : "rgba(255,255,255,0.3)" }}>
                    {connectedCount}
                  </span>
                  <span className="text-[13px] text-white/20">of</span>
                  <span className="text-[13px] font-mono text-white/40">{PROVIDERS.length}</span>
                  <span className="text-[13px] text-white/20">connected</span>
                </div>

                {/* Error state */}
                {keysFetchError && (
                  <p className="mt-2 text-[12px] text-red-400">
                    Could not load key status.{" "}
                    <button onClick={fetchKeys} className="underline hover:text-red-300">Retry</button>
                  </p>
                )}
              </div>

              {/* 2-column grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {PROVIDERS.map((provider, i) => {
                  const isConnected = connectedKeys[provider.key];
                  return (
                    <motion.div
                      key={provider.key}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: i * 0.05 }}
                      className="flex items-center justify-between p-3.5 rounded-xl border transition-all"
                      style={{
                        backgroundColor: isConnected ? "rgba(16,185,129,0.06)" : "rgba(255,255,255,0.02)",
                        borderColor: isConnected ? "rgba(16,185,129,0.2)" : "rgba(255,255,255,0.06)",
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: isConnected ? "#10B981" : "rgba(255,255,255,0.15)" }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-medium text-white truncate">{provider.name}</span>
                            {provider.essential && !isConnected && (
                              <span
                                className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0"
                                style={{ color: ACCENT, backgroundColor: `${ACCENT}15` }}
                              >
                                ESSENTIAL
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-white/30 truncate block">{provider.desc}</span>
                        </div>
                      </div>
                      {isConnected ? (
                        <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
                      ) : (
                        <a
                          href="/settings?tab=connections"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 px-3 py-2.5 min-h-[44px] text-[12px] font-medium rounded-lg transition-colors flex-shrink-0"
                          style={{ color: ACCENT }}
                        >
                          Connect
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              <p className="mt-4 text-center text-[11px] text-white/15">
                You can always add more keys later in Settings
              </p>

              <div className="mt-6 flex justify-between items-center">
                <button
                  onClick={prev}
                  className="flex items-center gap-1.5 px-4 py-3 min-h-[44px] text-[13px] text-white/30 hover:text-white/60 transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  onClick={next}
                  className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] text-white text-[14px] font-medium rounded-full transition-all"
                  style={{ backgroundColor: ACCENT }}
                >
                  {connectedCount > 0 ? "Continue" : "I'll do this later"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════
              STEP 4: IGNITION SEQUENCE — Simulated Setup
             ═══════════════════════════════════════════════ */}
          {step === 4 && (
            <motion.div
              key="setup"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="flex flex-col items-center text-center max-w-md w-full px-4"
            >
              <span className="text-[12px] font-mono text-white/30 tracking-widest uppercase mb-6">
                Ignition Sequence
              </span>

              <div className="space-y-5 w-full">
                {SETUP_STAGES.map((stage, i) => {
                  const isActive = setupStage === i;
                  const isDone = setupStage > i;
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: setupStage >= i ? 1 : 0.2, y: 0 }}
                      transition={{ duration: 0.3, delay: i * 0.1 }}
                      className="flex items-center gap-4 px-4 sm:px-5 py-4 rounded-xl border"
                      style={{
                        borderColor: isDone
                          ? "rgba(16,185,129,0.3)"
                          : isActive
                          ? `${ACCENT}40`
                          : "rgba(255,255,255,0.06)",
                        backgroundColor: isDone
                          ? "rgba(16,185,129,0.06)"
                          : isActive
                          ? `${ACCENT}08`
                          : "rgba(255,255,255,0.02)",
                      }}
                    >
                      {isDone ? (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 500 }}
                        >
                          <Check className="h-5 w-5 text-green-500" />
                        </motion.div>
                      ) : isActive ? (
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          className="w-5 h-5 rounded-full border-2 border-transparent"
                          style={{ borderTopColor: ACCENT, borderRightColor: ACCENT }}
                        />
                      ) : (
                        <div className="w-5 h-5 rounded-full border border-white/10" />
                      )}
                      <span
                        className="text-[13px] sm:text-[14px] font-medium"
                        style={{
                          color: isDone
                            ? "#10B981"
                            : isActive
                            ? "white"
                            : "rgba(255,255,255,0.2)",
                        }}
                      >
                        {stage.text}
                      </span>
                    </motion.div>
                  );
                })}
              </div>

              {/* Logo strip for stage 2 — wraps on mobile */}
              {setupStage >= 1 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.4 }}
                  className="mt-8 flex flex-wrap justify-center gap-3 sm:gap-6 text-[11px] text-white/30 font-mono"
                >
                  {["GPT-4o", "Kling 3.0", "FLUX", "Runway Gen 4", "Veo 3.1"].map((model, i) => (
                    <motion.span
                      key={model}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.15 }}
                    >
                      {model}
                    </motion.span>
                  ))}
                </motion.div>
              )}
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════
              STEP 5: LAUNCH — Ready (Light theme)
             ═══════════════════════════════════════════════ */}
          {step === 5 && (
            <motion.div
              key="launch"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="text-center max-w-md px-4"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.5, delay: 0.2, type: "spring", stiffness: 200 }}
                className="mx-auto w-20 h-20 rounded-full bg-green-50 flex items-center justify-center mb-8"
              >
                <Check className="h-10 w-10 text-green-500" />
              </motion.div>

              <h2 className="text-[28px] sm:text-[32px] font-bold text-[#171717] tracking-tight">
                You&apos;re ready to create
              </h2>
              <p className="mt-3 text-[14px] sm:text-[15px] text-[#6B7280] leading-relaxed">
                Your AI production engine is live. Pick where to start.
              </p>

              <div className="mt-10 grid gap-3">
                {[
                  { icon: ImageIcon, label: "Generate an image", path: "/generate?tab=image", accent: true },
                  { icon: GitBranch, label: "Build a workflow", path: "/workflows/new", accent: false },
                  { icon: LayoutDashboard, label: "Go to dashboard", path: "/dashboard", accent: false },
                ].map((action, i) => (
                  <motion.button
                    key={action.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 + i * 0.1 }}
                    onClick={() => finish(action.path)}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] text-[15px] font-semibold rounded-full transition-all hover:scale-[1.01] active:scale-[0.98]"
                    style={
                      action.accent
                        ? { backgroundColor: ACCENT, color: "white" }
                        : {
                            backgroundColor: "white",
                            color: "#374151",
                            border: "1px solid rgba(34,42,53,0.1)",
                          }
                    }
                  >
                    <action.icon className="h-4 w-4" />
                    {action.label}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
