import type { NextConfig } from "next";
import { resolve } from "path";
import { existsSync } from "fs";

// Resolve Turbopack root: use repo root for git worktrees, otherwise cwd
function getTurbopackRoot(): string {
  const cwd = process.cwd();
  // If running inside a git worktree (.claude/worktrees/*), point to the main repo root
  const worktreeMatch = cwd.match(/^(.+?)\/\.claude\/worktrees\//);
  if (worktreeMatch && existsSync(resolve(worktreeMatch[1], 'node_modules'))) {
    return worktreeMatch[1];
  }
  return cwd;
}

const nextConfig: NextConfig = {
  // Billing is optional: the UI only shows plans and paywalls when Stripe is configured.
  env: {
    NEXT_PUBLIC_BILLING_ENABLED: (process.env.STRIPE_SECRET_KEY ?? '').trim() ? 'true' : 'false',
  },
  turbopack: {
    root: getTurbopackRoot(),
  },
  // Increase body size limit for file uploads (default is 4MB)
  experimental: {
    serverActions: {
      bodySizeLimit: '50mb',
    },
    proxyClientMaxBodySize: '50mb',
    // Tree-shake barrel imports from these packages
    optimizePackageImports: ['framer-motion', 'radix-ui'],
  },
  // Configure remote image domains
  images: {
    // Generated assets are immutable URLs — cache transformations for 31 days
    minimumCacheTTL: 2678400,
    formats: ['image/avif', 'image/webp'],
    // Next 16 requires declaring non-default qualities
    qualities: [60, 75],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "tempfile.aiquickdraw.com",
      },
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
      {
        protocol: "https",
        hostname: "fal.media",
      },
      {
        protocol: "https",
        hostname: "v3.fal.media",
      },
    ],
  },
  // Security + COOP/COEP headers
  async headers() {
    return [
      // Global security headers for all routes
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // COOP/COEP for SharedArrayBuffer (needed for FFmpeg in browser)
      {
        source: "/variations",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "credentialless",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
