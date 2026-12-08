'use client';

import { ReactNode, useCallback } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------------------
// Provider icons — real brand logos via external URLs + inline SVG fallbacks
// ---------------------------------------------------------------------------

const ICON_SIZE = 'h-3.5 w-3.5'; // 14px for better visibility at chip scale

// Real provider logo URLs
const PROVIDER_LOGO_URLS: Record<string, string> = {
  anthropic: 'https://raw.githubusercontent.com/lobehub/lobe-icons/refs/heads/master/packages/static-png/dark/claude-color.png',
  openai: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ef/ChatGPT-Logo.svg/960px-ChatGPT-Logo.svg.png',
  elevenlabs: 'https://11labs-nonprd-15f22c1d.s3.eu-west-3.amazonaws.com/a2ea339b-8b5e-41bb-b706-24eda8a4c9e3/elevenlabs-symbol.svg',
  google: 'https://cdn-b.saashub.com/images/app/service_logos/292/t4ykfd4iiqxu/large.png?1747831216',
  kling: 'https://raw.githubusercontent.com/lobehub/lobe-icons/refs/heads/master/packages/static-png/dark/kling-color.png',
  runway: 'https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/runway-ai-icon.png',
  grok: 'https://uxwing.com/wp-content/themes/uxwing/download/brands-and-social-media/grok-ai-icon.png',
  hailuo: 'https://registry.npmmirror.com/@lobehub/icons-static-png/latest/files/dark/hailuo-color.png',
  seedance: 'https://seedance1.org/wp-content/uploads/2025/06/cropped-Seedance-1.0.png',
  fal: 'https://fal.ai/apple-touch-icon.png',
};

function ProviderLogoImg({ provider }: { provider: string }) {
  const url = PROVIDER_LOGO_URLS[provider];
  if (url) {
    return <img src={url} alt={provider} width={14} height={14} loading="lazy" className={cn(ICON_SIZE, 'object-contain')} />;
  }
  return null;
}

// fal.ai — stylized F (no standard external logo available)
const FalIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={cn(ICON_SIZE, 'text-amber-500')}>
    <path d="M5 3h14a1 1 0 0 1 0 2H8v6h9a1 1 0 0 1 0 2H8v8a1 1 0 0 1-2 0V4a1 1 0 0 1 1-1z" />
  </svg>
);

// WaveSpeed — wave shape (no standard external logo available)
const WaveSpeedIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className={cn(ICON_SIZE, 'text-cyan-500')}>
    <path d="M2 12c2-4 4-8 6 0s4 4 6 0 4-8 6 0" />
  </svg>
);

// Default — generic circle
const DefaultIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={cn(ICON_SIZE, 'text-[#666]')}>
    <circle cx="12" cy="12" r="6" />
  </svg>
);

const PROVIDER_ICONS: Record<string, ReactNode> = {
  anthropic: <ProviderLogoImg provider="anthropic" />,
  openai: <ProviderLogoImg provider="openai" />,
  elevenlabs: <ProviderLogoImg provider="elevenlabs" />,
  google: <ProviderLogoImg provider="google" />,
  kling: <ProviderLogoImg provider="kling" />,
  runway: <ProviderLogoImg provider="runway" />,
  grok: <ProviderLogoImg provider="grok" />,
  hailuo: <ProviderLogoImg provider="hailuo" />,
  seedance: <ProviderLogoImg provider="seedance" />,
  fal: <ProviderLogoImg provider="fal" />,
  wavespeed: <WaveSpeedIcon />,
};

function getProviderFromValue(value: string | undefined): string {
  if (!value) return 'default';
  // Direct match against known provider keys
  if (value in PROVIDER_ICONS) return value;
  // Handle "provider:model" format
  if (value.includes(':')) return value.split(':')[0];
  // Infer from model name
  if (value.startsWith('claude')) return 'anthropic';
  if (value.startsWith('gpt') || value.startsWith('o3')) return 'openai';
  if (value.startsWith('veo')) return 'google';
  if (value.startsWith('kling')) return 'kling';
  if (value.startsWith('runway') || value.startsWith('gen4') || value.startsWith('aleph')) return 'runway';
  if (value.startsWith('hailuo') || value.startsWith('minimax')) return 'hailuo';
  if (value.startsWith('seedance')) return 'seedance';
  if (value.startsWith('grok') || value.startsWith('imagine')) return 'grok';
  if (value.startsWith('nano') || value.startsWith('z-image')) return 'fal';
  return 'default';
}

// ---------------------------------------------------------------------------
// ModelChip — small dark pill with provider icon + model name + dropdown
// ---------------------------------------------------------------------------

interface ModelChipProps {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  /** Override display label (e.g., "Claude Sonnet 4.6" instead of raw value) */
  displayLabel?: string;
  className?: string;
}

export function ModelChip({
  value,
  onChange,
  options,
  displayLabel,
  className,
}: ModelChipProps) {
  const safeValue = value ?? '';
  const provider = getProviderFromValue(safeValue);
  const providerIcon = PROVIDER_ICONS[provider] || <DefaultIcon />;

  // Find label from options if not provided
  const label = displayLabel || options.find((o) => o.value === safeValue)?.label || safeValue || 'Select model';

  // Truncate long labels
  const shortLabel = label.length > 22 ? label.slice(0, 20) + '…' : label;

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      onChange(e.target.value);
    },
    [onChange],
  );

  return (
    <div
      className={cn(
        'relative inline-flex items-center gap-1 shrink-0',
        className,
      )}
    >
      {/* Visual chip — Paper style */}
      <div className="flex items-center gap-1 bg-transparent hover:bg-white/[0.05] rounded-md pl-0.5 pr-0.5 py-0.5 transition-colors cursor-pointer">
        <span className="shrink-0 flex items-center">
          {providerIcon}
        </span>
        <span className="text-[9px] font-medium text-[#888] tracking-[-0.01em] leading-none whitespace-nowrap">
          {shortLabel}
        </span>
        <ChevronDown className="h-2 w-2 text-[#666] shrink-0" />
      </div>

      {/* Invisible native select over the chip for reliable dropdown */}
      <select
        value={value}
        onChange={handleChange}
        onPointerDownCapture={(e) => e.stopPropagation()}
        onMouseDownCapture={(e) => e.stopPropagation()}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        aria-label="Select model"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// ---------------------------------------------------------------------------
// TokenBadge — small token count display for node header
// ---------------------------------------------------------------------------

interface TokenBadgeProps {
  inputTokens: number;
  maxTokens?: number;
  className?: string;
}

function formatTokens(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return `${n}`;
}

export function TokenBadge({ inputTokens, maxTokens, className }: TokenBadgeProps) {
  if (inputTokens <= 0) return null;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#222] border border-white/[0.08] shrink-0',
        className,
      )}
    >
      <span className="text-[8px] font-mono text-[#666] leading-none whitespace-nowrap tabular-nums">
        {formatTokens(inputTokens)}
        {maxTokens ? ` / ${formatTokens(maxTokens)}` : ''}
      </span>
    </div>
  );
}
