import {
  Video,
  Image,
  AppWindow,
  Sparkles,
  FolderOpen,
  GitBranch,
  LayoutTemplate,
  Zap,
  Bot,
  Palette,
  Globe,
  BookOpen,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  matchPrefix?: boolean;
  children?: NavItem[];
  /** Renders the item as visibly disabled (Coming Soon style). Click is no-op. */
  disabled?: boolean;
}

export interface NavSection {
  label?: string;
  items: NavItem[];
}

/**
 * Top-level structure: output type is the primary axis.
 * Each CREATE entry routes to its own catalog page; MANAGE / BRAND
 * keep the existing app surfaces (Library, Workflows, Brand Kit).
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    label: "CREATE",
    items: [
      { href: "/videos", label: "Videos", icon: Video, matchPrefix: true },
      { href: "/images", label: "Images", icon: Image, matchPrefix: true },
      { href: "/apps", label: "Apps", icon: AppWindow, matchPrefix: true },
      { href: "/ai-ugc", label: "AI UGC", icon: Sparkles, matchPrefix: true },
    ],
  },
  {
    label: "MANAGE",
    items: [
      { href: "/library", label: "Library", icon: FolderOpen },
      { href: "/workflows", label: "Workflows", icon: GitBranch, matchPrefix: true },
      { href: "/automations", label: "Automations", icon: Zap, matchPrefix: true },
      { href: "/operators", label: "Operators", icon: Bot, matchPrefix: true },
      { href: "/templates", label: "Templates", icon: LayoutTemplate },
    ],
  },
  {
    label: "BRAND",
    items: [
      { href: "/brand-kit", label: "Brand Kit", icon: Palette },
    ],
  },
];

/** Bottom (account-adjacent) — Community, Docs, Settings. */
export const BOTTOM_NAV_ITEMS: NavItem[] = [
  { href: "/community", label: "Community", icon: Globe },
  { href: "/docs", label: "Docs", icon: BookOpen },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Flat list for backwards compatibility (mobile sidebar). */
export const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);
