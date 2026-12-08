/**
 * Brand SVG icons for video generation model providers.
 * Real brand logos from lobehub/lobe-icons (MIT licensed).
 * Self-colored with baked-in brand colors/gradients — no currentColor dependency.
 * Uses useId() for unique gradient IDs to prevent collisions in React.
 */

import { useId, type ComponentType } from 'react';

interface IconProps {
  className?: string;
}

/** Google Veo — official Gemini sparkle with multi-color gradient overlay */
export function VeoIcon({ className }: IconProps) {
  const g0 = useId();
  const g1 = useId();
  const g2 = useId();
  return (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z"
        fill="#3186FF"
      />
      <path
        d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z"
        fill={`url(#${g0})`}
      />
      <path
        d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z"
        fill={`url(#${g1})`}
      />
      <path
        d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z"
        fill={`url(#${g2})`}
      />
      <defs>
        <linearGradient gradientUnits="userSpaceOnUse" id={g0} x1="7" x2="11" y1="15.5" y2="12">
          <stop stopColor="#08B962" />
          <stop offset="1" stopColor="#08B962" stopOpacity="0" />
        </linearGradient>
        <linearGradient gradientUnits="userSpaceOnUse" id={g1} x1="8" x2="11.5" y1="5.5" y2="11">
          <stop stopColor="#F94543" />
          <stop offset="1" stopColor="#F94543" stopOpacity="0" />
        </linearGradient>
        <linearGradient gradientUnits="userSpaceOnUse" id={g2} x1="3.5" x2="17.5" y1="13.5" y2="12">
          <stop stopColor="#FABC12" />
          <stop offset=".46" stopColor="#FABC12" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** Kuaishou Kling — official colorful infinity-loop brand mark */
export function KlingIcon({ className }: IconProps) {
  const r0 = useId();
  const r1 = useId();
  const l0 = useId();
  const l1 = useId();
  return (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M5.412 13.775A23.193 23.193 0 017.41 9.32c3.17-5.492 7.795-8.757 10.33-7.294C12.038-1.266 4.598.944 1.122 6.964A13.378 13.378 0 00.085 9.22c-.259.739.092 1.534.77 1.926l4.557 2.63z"
        fill={`url(#${r0})`}
      />
      <path
        d="M18.588 10.164a23.188 23.188 0 01-1.999 4.455c-3.17 5.492-7.795 8.758-10.33 7.294 5.703 3.293 13.143 1.082 16.619-4.938a13.392 13.392 0 001.037-2.255c.259-.738-.092-1.534-.77-1.925l-4.557-2.63z"
        fill={`url(#${r1})`}
      />
      <path
        d="M16.59 14.62c3.17-5.492 3.686-11.13 1.15-12.594C15.207.563 10.582 3.83 7.41 9.32c2.074-3.59 5.809-5.315 8.344-3.852 2.534 1.464 2.908 5.56.835 9.151z"
        fill={`url(#${l0})`}
      />
      <path
        d="M7.41 9.32c-3.17 5.492-3.686 11.13-1.15 12.593 2.534 1.464 7.159-1.802 10.33-7.294-2.074 3.591-5.809 5.316-8.344 3.852-2.534-1.463-2.908-5.56-.835-9.15z"
        fill={`url(#${l1})`}
      />
      <defs>
        <radialGradient cx="0" cy="0" gradientTransform="matrix(7.47772 -12.51022 17.14368 10.24728 5.173 13.637)" gradientUnits="userSpaceOnUse" id={r0} r="1">
          <stop offset=".095" stopColor="#FFF959" />
          <stop offset=".326" stopColor="#0DF35E" />
          <stop offset=".64" stopColor="#0BF2F9" />
          <stop offset="1" stopColor="#04A6F0" />
        </radialGradient>
        <radialGradient cx="0" cy="0" gradientTransform="rotate(120.868 6.491 10.491) scale(14.5747 19.9728)" gradientUnits="userSpaceOnUse" id={r1} r="1">
          <stop offset=".095" stopColor="#FFF959" />
          <stop offset=".326" stopColor="#0DF35E" />
          <stop offset=".64" stopColor="#0BF2F9" />
          <stop offset="1" stopColor="#04A6F0" />
        </radialGradient>
        <linearGradient gradientUnits="userSpaceOnUse" id={l0} x1="15.578" x2="18.062" y1="1.798" y2="9.861">
          <stop stopColor="#003EFF" />
          <stop offset="1" stopColor="#0BFFE7" />
        </linearGradient>
        <linearGradient gradientUnits="userSpaceOnUse" id={l1} x1="8.422" x2="5.938" y1="22.142" y2="14.079">
          <stop stopColor="#003EFF" />
          <stop offset="1" stopColor="#0BFFE7" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** Default fallback — simple video play icon */
export function DefaultVideoIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="4" width="20" height="16" rx="3" stroke="#888" strokeWidth="1.5" />
      <path d="M10 8.5L16 12L10 15.5V8.5Z" fill="#888" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Image-based brand icons (for providers without SVG icons)
// ---------------------------------------------------------------------------

/** Provider logo URLs — same as used on the standalone Video Gen page */
export const PROVIDER_LOGO_URLS: Record<string, string> = {
  veo: 'https://cdn-b.saashub.com/images/app/service_logos/292/t4ykfd4iiqxu/large.png?1747831216',
  kling: 'https://raw.githubusercontent.com/lobehub/lobe-icons/refs/heads/master/packages/static-png/dark/kling-color.png',
  runway: 'https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/runway-ai-icon.png',
  grok: 'https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/grok-ai-icon.png',
  hailuo: 'https://registry.npmmirror.com/@lobehub/icons-static-png/latest/files/dark/hailuo-color.png',
  seedance: 'https://seedance1.org/wp-content/uploads/2025/06/cropped-Seedance-1.0.png',
};

function ImageBrandIcon({ brand, className }: { brand: string; className?: string }) {
  const url = PROVIDER_LOGO_URLS[brand];
  if (!url) return <DefaultVideoIcon className={className} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={brand} loading="lazy" className={`object-contain ${className || ''}`} />;
}

function RunwayIcon({ className }: IconProps) { return <ImageBrandIcon brand="runway" className={className} />; }
function HailuoIcon({ className }: IconProps) { return <ImageBrandIcon brand="hailuo" className={className} />; }
function SeedanceIcon({ className }: IconProps) { return <ImageBrandIcon brand="seedance" className={className} />; }
function GrokIcon({ className }: IconProps) { return <ImageBrandIcon brand="grok" className={className} />; }

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const BRAND_ICON_MAP: Record<string, ComponentType<IconProps>> = {
  veo: VeoIcon,
  kling: KlingIcon,
  runway: RunwayIcon,
  hailuo: HailuoIcon,
  seedance: SeedanceIcon,
  grok: GrokIcon,
};

/** Get the icon component for a brand. Returns DefaultVideoIcon as fallback. */
export function getBrandIcon(brand: string): ComponentType<IconProps> {
  return BRAND_ICON_MAP[brand] || DefaultVideoIcon;
}

/** Get a logo URL for a brand (for use in <img> tags) */
export function getBrandLogoUrl(brand: string): string | undefined {
  return PROVIDER_LOGO_URLS[brand];
}
