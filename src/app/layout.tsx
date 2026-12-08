import type { Metadata, Viewport } from "next";
import { Inter, Geist_Mono, EB_Garamond } from "next/font/google";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/sonner";
import { DebugProvider } from "@/context/debug-context";
import { WorkspaceProvider } from "@/context/workspace-context";
import { DebugModal } from "@/components/debug-modal";
import { Analytics } from "@/components/analytics";
import { CookieConsent } from "@/components/cookie-consent";
import "./globals.css";

// Variable Inter with the opsz axis. At heading sizes the browser renders the
// Inter Display optical cut automatically (font-optical-sizing: auto).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const serif = EB_Garamond({
  variable: "--font-serif",
  subsets: ["latin"],
  style: ["italic"],
  display: "swap",
});

// Cal Sans, SIL Open Font License
const calSans = localFont({
  src: "./fonts/CalSans.woff2",
  variable: "--font-cal",
  display: "swap",
});

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#FCFCFC",
};

// Debug button: local development only, and only when explicitly enabled.
const showDebugModal =
  process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_RUNADY_DEBUG === "1";

export const metadata: Metadata = {
  title: {
    default: "Runady: open-source AI UGC studio",
    template: "%s | Runady",
  },
  description:
    "Runady is a self-hosted studio for making UGC-style video and image ads with AI. Visual workflow builder, many video and image models, lipsync, voice, and an MCP server. Bring your own AI keys.",
  applicationName: "Runady",
  manifest: "/site.webmanifest",
  metadataBase: new URL(APP_URL),
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return (
    <html lang="en">
      <head>
        {/* Warm up connections: every page hits Supabase (auth/data/storage),
            generated media streams from fal.media */}
        {supabaseUrl && (
          <link rel="preconnect" href={supabaseUrl} crossOrigin="anonymous" />
        )}
        <link rel="dns-prefetch" href="https://fal.media" />
        <link rel="dns-prefetch" href="https://v3.fal.media" />
      </head>
      <body
        className={`${inter.variable} ${geistMono.variable} ${serif.variable} ${calSans.variable} antialiased`}
      >
        <DebugProvider>
          <WorkspaceProvider>
            {children}
            {showDebugModal && <DebugModal />}
            <Toaster />
            <Analytics />
            <CookieConsent />
          </WorkspaceProvider>
        </DebugProvider>
      </body>
    </html>
  );
}
