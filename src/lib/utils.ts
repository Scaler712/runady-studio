import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Hosts covered by next.config.ts images.remotePatterns. User-generated media
// can live on arbitrary provider CDNs — next/image throws on unconfigured
// hosts, so callers gate optimization on this check and fall back to <img>.
const OPTIMIZED_IMAGE_HOSTS = /(^|\.)(supabase\.co|fal\.media|tempfile\.aiquickdraw\.com)$/;

export function canOptimizeImage(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    return OPTIMIZED_IMAGE_HOSTS.test(new URL(url).hostname);
  } catch {
    return false;
  }
}
