'use client';

import { cn } from '@/lib/utils';

// ---------------------------------------------------------------------------
// SVG Brand Icons — clean, minimal icons matching the app's design system
// ---------------------------------------------------------------------------

function IconInstagram({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ig-platform" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#feda75" />
          <stop offset="25%" stopColor="#fa7e1e" />
          <stop offset="50%" stopColor="#d62976" />
          <stop offset="75%" stopColor="#962fbf" />
          <stop offset="100%" stopColor="#4f5bd5" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5" stroke="url(#ig-platform)" strokeWidth="2" />
      <circle cx="12" cy="12" r="5" stroke="url(#ig-platform)" strokeWidth="2" />
      <circle cx="17.5" cy="6.5" r="1.5" fill="url(#ig-platform)" />
    </svg>
  );
}

function IconTikTok({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M9 12a4 4 0 104 4V4a5 5 0 005 5" stroke="#25F4EE" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.5 12.5a4 4 0 104 4V4.5a5 5 0 005 5" stroke="#FE2C55" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <path d="M9 12a4 4 0 104 4V4a5 5 0 005 5" stroke="#111" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconYouTube({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="4.5" width="20" height="15" rx="4" fill="#FF0000" />
      <path d="M10 8.5v7l6-3.5-6-3.5z" fill="#fff" />
    </svg>
  );
}

function IconTwitterX({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z" fill="#111" />
    </svg>
  );
}

function IconLinkedIn({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="20" height="20" rx="3" fill="#0A66C2" />
      <path d="M7.5 10v6.5M7.5 7.5v.01" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M11 16.5V13c0-1.657 1.343-3 3-3s2 1.343 2 3v3.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11 10v6.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconFacebook({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#1877F2" />
      <path d="M16 8h-2a3 3 0 00-3 3v2h-2v3h2v5h3v-5h2l1-3h-3v-2a1 1 0 011-1h2V8z" fill="#fff" />
    </svg>
  );
}

function IconThreads({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M14.258 10.756c-.148-.072-.3-.14-.456-.2-.264-1.792-1.324-2.816-2.88-2.828h-.024c-.932 0-1.716.396-2.212 1.116l1.1.756c.328-.476.82-.572 1.112-.572h.016c.43.002.754.128.966.372.154.178.258.426.31.742a6.28 6.28 0 00-1.412-.024c-1.404.082-2.306.9-2.234 2.024.036.568.314 1.058.782 1.378.396.272.906.404 1.436.372.698-.042 1.246-.308 1.628-.79.29-.366.472-.834.552-1.42.332.2.578.466.712.794.228.558.242 1.474-.506 2.222-.656.656-1.444.94-2.63.948-1.318-.01-2.314-.432-2.96-1.254-.6-.764-.91-1.862-.924-3.264.014-1.402.324-2.5.924-3.264.646-.822 1.642-1.244 2.96-1.254 1.328.01 2.344.436 3.018 1.264.33.404.578.908.744 1.494l1.21-.322a5.42 5.42 0 00-.954-1.888c-.876-1.076-2.146-1.626-3.776-1.638h-.006v-.002h-.242c-1.624.012-2.878.562-3.728 1.638C7.614 8.32 7.244 9.64 7.228 11.268v.004c.016 1.628.386 2.948 1.102 3.922.85 1.076 2.104 1.626 3.728 1.638h.242c1.518-.01 2.576-.416 3.428-1.316 1.058-1.118 1.026-2.514.66-3.414a3.12 3.12 0 00-2.13-1.346zm-1.866 2.934c-.584.034-1.192-.23-1.222-.706-.022-.354.252-.748 1.1-.798.096-.006.192-.008.284-.008.362 0 .702.044 1.012.13-.116 1.156-.65 1.348-1.174 1.382z" fill="#111" />
    </svg>
  );
}

function IconPinterest({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" fill="#E60023" />
      <path d="M12 6c-3.314 0-6 2.462-6 5.5 0 2.088 1.364 3.924 3.367 4.744-.046-.418-.088-1.058.018-1.514.096-.412.618-2.62.618-2.62s-.158-.316-.158-.782c0-.732.424-1.278.952-1.278.449 0 .666.337.666.74 0 .45-.287 1.124-.434 1.748-.124.522.262.948.776.948.932 0 1.648-.982 1.648-2.4 0-1.254-.902-2.132-2.19-2.132-1.492 0-2.368 1.12-2.368 2.276 0 .45.174.934.39 1.196a.156.156 0 01.036.15l-.146.594c-.023.096-.076.116-.176.07-.656-.306-1.066-1.264-1.066-2.034 0-1.656 1.204-3.178 3.47-3.178 1.822 0 3.238 1.298 3.238 3.034 0 1.81-1.142 3.268-2.728 3.268-.532 0-1.034-.278-1.204-.606l-.328 1.248c-.118.458-.44 1.032-.656 1.382A8 8 0 0012 18c3.314 0 6-2.462 6-5.5S15.314 6 12 6z" fill="#fff" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Platform color scheme — for card backgrounds
// ---------------------------------------------------------------------------

export const PLATFORM_COLORS: Record<string, string> = {
  instagram: 'from-pink-500 to-purple-500',
  tiktok: 'from-gray-900 to-gray-700',
  youtube: 'from-red-500 to-red-600',
  twitter: 'from-gray-800 to-gray-900',
  linkedin: 'from-blue-600 to-blue-700',
  facebook: 'from-blue-500 to-blue-600',
  threads: 'from-gray-700 to-gray-800',
  pinterest: 'from-red-600 to-red-700',
};

// ---------------------------------------------------------------------------
// PlatformIcon — exported component for rendering platform brand icons
// ---------------------------------------------------------------------------

const PLATFORM_ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  instagram: IconInstagram,
  tiktok: IconTikTok,
  youtube: IconYouTube,
  twitter: IconTwitterX,
  linkedin: IconLinkedIn,
  facebook: IconFacebook,
  threads: IconThreads,
  pinterest: IconPinterest,
};

export function PlatformIcon({
  platform,
  className,
  size = 'md',
}: {
  platform: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const sizeClass =
    size === 'xs' ? 'h-3.5 w-3.5' :
    size === 'sm' ? 'h-5 w-5' :
    size === 'lg' ? 'h-8 w-8' : 'h-6 w-6';
  const Icon = PLATFORM_ICON_MAP[platform];

  if (!Icon) {
    // Fallback: generic circle with first letter
    return (
      <div className={cn('rounded-full bg-gray-200 flex items-center justify-center text-gray-500 font-medium', sizeClass, className)}>
        <span className="text-[10px]">{platform.charAt(0).toUpperCase()}</span>
      </div>
    );
  }

  return <Icon className={cn(sizeClass, className)} />;
}
