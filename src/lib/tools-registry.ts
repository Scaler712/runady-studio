/**
 * Tool registry — single source of truth for the /explore catalog.
 *
 * Each entry is one tile in the catalog grid. Tiles deep-link to existing
 * /generate?tab=X routes; the registry is presentation metadata only.
 */

import type { ComponentType } from "react";
import {
  Wand2,
  Image as ImageIcon,
  ScanFace,
  Layers,
  Megaphone,
  Telescope,
  Clapperboard,
  Film,
  Clock,
  Zap,
  Wind,
  Atom,
  type LucideIcon,
} from "lucide-react";

export type ToolOutput = "video" | "image" | "audio" | "apps" | "ugc";
export type AspectRatio = "16:9" | "9:16" | "1:1" | "4:5" | "2:3";

export interface Tool {
  /** Stable id used for favorites + URL highlighting */
  id: string;
  /** Headline name shown on the card */
  name: string;
  /** Optional one-line tagline shown under the name */
  tagline?: string;
  /** Primary output classification — drives the Output filter */
  output: ToolOutput;
  /** Secondary outputs the tool also produces (filter still matches) */
  alsoOutputs?: ToolOutput[];
  /** Aspect ratios the tool supports — drives the Aspect filter */
  aspectRatios: AspectRatio[];
  /** Free-text categories rendered as badges (e.g. "Social Media") */
  categories: string[];
  /** Capability badges (e.g. "Lip Sync", "Up to 60s") */
  capabilities?: string[];
  /** Display string for credits/cost (e.g. "4/s") — purely cosmetic */
  cost?: string;
  /** Lucide icon rendered in the card hero — premium minimal mark */
  icon: LucideIcon;
  /** Tailwind gradient classes for the cover background — optional, used in some tile variants */
  gradient?: string;
  /** Destination route — the tile's click target */
  href: string;
  /** If true, renders the "featured" star treatment */
  featured?: boolean;
}

/**
 * Catalog. Order = default render order on /explore.
 *
 * Each tile maps to a real `/generate?tab=X` route already implemented
 * in src/app/generate/page.tsx. Brand ids match
 * src/components/workflow/configs/video-model-icons.tsx so we can reuse
 * the existing brand iconography rather than ship new assets.
 */
export const TOOLS: Tool[] = [
  // ── Video models ────────────────────────────────────────────────────────
  {
    id: "kling-3",
    name: "Kling 3.0",
    tagline: "Highest-fidelity text-to-video",
    output: "video",
    aspectRatios: ["9:16", "16:9", "1:1"],
    categories: ["Social Media", "Marketing"],
    capabilities: ["Up to 10s"],
    cost: "4/s",
    icon: Film,
    gradient: "from-cyan-100 via-emerald-50 to-blue-100",
    href: "/generate?tab=videoGen&model=kling-3-pro",
    featured: true,
  },
  {
    id: "kling-motion-control",
    name: "Kling Motion Control",
    tagline: "Drive an avatar with a reference clip",
    output: "video",
    alsoOutputs: ["ugc"],
    aspectRatios: ["9:16", "16:9"],
    categories: ["Social Media", "Marketing"],
    capabilities: ["Character Animation"],
    cost: "2/s",
    icon: Atom,
    gradient: "from-fuchsia-100 via-purple-50 to-cyan-100",
    href: "/generate?tab=videoSwap",
  },
  {
    id: "veo-3",
    name: "Veo 3",
    tagline: "Google DeepMind text-to-video",
    output: "video",
    aspectRatios: ["16:9", "9:16"],
    categories: ["Marketing", "Cinematic"],
    capabilities: ["Audio"],
    cost: "3/s",
    icon: Film,
    gradient: "from-emerald-100 via-amber-50 to-rose-100",
    href: "/generate?tab=videoGen&model=veo-3-pro",
  },
  {
    id: "hailuo-02-pro",
    name: "Hailuo 02 Pro",
    tagline: "MiniMax — strong physics, fast",
    output: "video",
    aspectRatios: ["9:16", "16:9", "1:1"],
    categories: ["Social Media"],
    capabilities: ["Prompt optimizer"],
    cost: "2/s",
    icon: Zap,
    gradient: "from-orange-100 via-pink-50 to-red-100",
    href: "/generate?tab=videoGen&model=hailuo-02-pro",
  },
  {
    id: "seedance-pro",
    name: "Seedance Pro",
    tagline: "Audio gen + fixed-lens mode",
    output: "video",
    aspectRatios: ["9:16", "16:9"],
    categories: ["Social Media"],
    capabilities: ["Audio", "Fixed lens"],
    cost: "2/s",
    icon: Wind,
    gradient: "from-violet-100 via-fuchsia-50 to-purple-100",
    href: "/generate?tab=videoGen&model=seedance-pro",
  },
  {
    id: "image-to-video",
    name: "Image to Video",
    tagline: "Animate a still with cinematic motion",
    output: "video",
    aspectRatios: ["9:16", "16:9", "1:1"],
    categories: ["Social Media", "Marketing"],
    capabilities: ["Cinematic", "Parallax", "Product spin"],
    cost: "3/s",
    icon: Clapperboard,
    gradient: "from-teal-100 via-cyan-50 to-blue-100",
    href: "/generate?tab=imageToVideo",
  },

  // ── UGC ────────────────────────────────────────────────────────────────
  {
    id: "ugc-longform",
    name: "UGC Long-form",
    tagline: "Multi-scene avatar scripts → video",
    output: "ugc",
    alsoOutputs: ["video"],
    aspectRatios: ["9:16"],
    categories: ["UGC", "Marketing"],
    capabilities: ["Lip Sync", "Up to 60s", "Audio-Driven"],
    cost: "5/s",
    icon: Clock,
    gradient: "from-rose-100 via-amber-50 to-orange-100",
    href: "/generate?tab=longform",
    featured: true,
  },
  {
    id: "identity-swap",
    name: "Identity Swap",
    tagline: "Replace the face on any clip",
    output: "ugc",
    alsoOutputs: ["video"],
    aspectRatios: ["9:16", "16:9"],
    categories: ["UGC"],
    capabilities: ["Face Swap"],
    cost: "1/s",
    icon: ScanFace,
    gradient: "from-pink-100 via-rose-50 to-purple-100",
    href: "/generate?tab=identitySwap",
  },

  // ── Image ──────────────────────────────────────────────────────────────
  {
    id: "image-gen",
    name: "Image Gen",
    tagline: "GPT-Image-2, base + edit variants",
    output: "image",
    aspectRatios: ["1:1", "4:5", "9:16", "16:9", "2:3"],
    categories: ["Marketing", "Social Media"],
    capabilities: ["Edit", "Inpaint"],
    cost: "1/img",
    icon: ImageIcon,
    gradient: "from-amber-100 via-yellow-50 to-orange-100",
    href: "/generate?tab=image",
  },
  {
    id: "bulk-image",
    name: "Bulk Image Gen",
    tagline: "Generate dozens in one batch",
    output: "image",
    aspectRatios: ["1:1", "4:5", "9:16"],
    categories: ["Marketing"],
    capabilities: ["Batch"],
    cost: "1/img",
    icon: Layers,
    gradient: "from-lime-100 via-emerald-50 to-teal-100",
    href: "/generate?tab=bulk",
  },

  // ── Apps ───────────────────────────────────────────────────────────────
  {
    id: "smart-ads",
    name: "URL → Ads",
    tagline: "Paste a product URL, ship ad creatives",
    output: "apps",
    alsoOutputs: ["video", "image"],
    aspectRatios: ["9:16", "1:1", "4:5"],
    categories: ["Marketing", "Ads"],
    capabilities: ["Auto-research", "Multi-format"],
    cost: "varies",
    icon: Megaphone,
    gradient: "from-fuchsia-100 via-purple-50 to-blue-100",
    href: "/generate?tab=smartAds",
    featured: true,
  },
  {
    id: "variation-matrix",
    name: "Variation Matrix",
    tagline: "A/B grid across hooks × visuals",
    output: "apps",
    alsoOutputs: ["video"],
    aspectRatios: ["9:16"],
    categories: ["Marketing", "Ads"],
    capabilities: ["A/B"],
    cost: "varies",
    icon: Wand2,
    gradient: "from-sky-100 via-indigo-50 to-violet-100",
    href: "/generate?tab=matrix",
  },
  {
    id: "deconstruct",
    name: "Deconstruct UGC",
    tagline: "Reverse-engineer a winning ad",
    output: "apps",
    aspectRatios: ["9:16"],
    categories: ["Research"],
    capabilities: ["Vision analysis"],
    cost: "1/run",
    icon: Telescope,
    gradient: "from-slate-100 via-zinc-50 to-neutral-100",
    href: "/generate?tab=deconstruct",
  },
];

// ── Filter helpers ────────────────────────────────────────────────────────

export const OUTPUT_LABELS: Record<ToolOutput, string> = {
  video: "Videos",
  image: "Images",
  audio: "Audio",
  apps: "Apps",
  ugc: "AI UGC",
};

export const OUTPUT_ORDER: ToolOutput[] = ["video", "image", "audio", "apps", "ugc"];

export const ASPECT_RATIOS: AspectRatio[] = ["16:9", "9:16", "1:1", "4:5", "2:3"];

export interface ToolFilter {
  output?: ToolOutput;
  aspect?: AspectRatio;
  query?: string;
  favoritesOnly?: boolean;
  favorites?: ReadonlySet<string>;
}

export function filterTools(tools: readonly Tool[], filter: ToolFilter): Tool[] {
  const q = filter.query?.trim().toLowerCase();
  return tools.filter((t) => {
    if (filter.output) {
      const matches = t.output === filter.output || t.alsoOutputs?.includes(filter.output);
      if (!matches) return false;
    }
    if (filter.aspect && !t.aspectRatios.includes(filter.aspect)) return false;
    if (filter.favoritesOnly && !filter.favorites?.has(t.id)) return false;
    if (q) {
      const hay = [t.name, t.tagline, ...(t.categories ?? []), ...(t.capabilities ?? [])]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function countToolsByOutput(tools: readonly Tool[]): Record<ToolOutput, number> {
  const counts: Record<ToolOutput, number> = { video: 0, image: 0, audio: 0, apps: 0, ugc: 0 };
  for (const t of tools) {
    counts[t.output] += 1;
    for (const extra of t.alsoOutputs ?? []) counts[extra] += 1;
  }
  return counts;
}

// re-export for convenience in client modules
export type { ComponentType };
