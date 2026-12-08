'use client';

import { memo } from 'react';
import type { TemplateFolderSlug } from '@/lib/workflows/json-templates';

// Cover artwork for template cards without a preview video. Palette is
// folder-driven so the grid reads as categories; the pattern derives from an
// id hash. The centre shows the template's step chain as labelled chips
// joined by a connector line, so each card previews what the workflow does.
// Pure CSS/SVG, no image assets.

interface PosterTemplate {
  id: string;
  name: string;
  folder: TemplateFolderSlug;
  nodeCount: number;
  chain?: string[];
}

interface FolderTheme {
  label: string;
  from: string;
  to: string;
  accent: string;
}

export const FOLDER_THEMES: Record<TemplateFolderSlug, FolderTheme> = {
  'ad-frameworks': { label: 'Ad Frameworks', from: '#1C1410', to: '#0B0908', accent: '#C15F3C' },
  personal: { label: 'Personal', from: '#201326', to: '#0C0810', accent: '#E8A87C' },
  ecommerce: { label: 'Ecommerce', from: '#0E2320', to: '#070F0E', accent: '#7FD1C0' },
  saas: { label: 'SaaS & Apps', from: '#151A2C', to: '#090B12', accent: '#8FA8FF' },
  info: { label: 'Info', from: '#1F1B10', to: '#0E0C07', accent: '#D9C58B' },
  'local-services': { label: 'Local & Services', from: '#131E29', to: '#080D12', accent: '#9CC2D9' },
  affiliates: { label: 'Affiliates', from: '#240F12', to: '#100708', accent: '#E08E8E' },
  'personal-brand': { label: 'Personal Brand', from: '#1F1915', to: '#0E0B09', accent: '#D9B8A0' },
};

// feTurbulence grain — kills gradient banding at ~4% opacity.
const GRAIN_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")";

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h + id.charCodeAt(i) * 31) % 9973;
  return h;
}

// Four subtle SVG pattern variants, picked by id hash. All drawn in the folder
// accent via currentColor.
function PatternLayer({ variant, patternId }: { variant: number; patternId: string }) {
  let defs: React.ReactNode;
  let size = 24;
  if (variant === 0) {
    // fine dot grid
    defs = <circle cx="2" cy="2" r="1" fill="currentColor" />;
    size = 18;
  } else if (variant === 1) {
    // diagonal hairlines
    defs = <path d="M0 24L24 0" stroke="currentColor" strokeWidth="0.75" />;
  } else if (variant === 2) {
    // concentric arcs (sonar)
    defs = (
      <>
        <circle cx="48" cy="48" r="14" fill="none" stroke="currentColor" strokeWidth="0.75" />
        <circle cx="48" cy="48" r="30" fill="none" stroke="currentColor" strokeWidth="0.75" />
        <circle cx="48" cy="48" r="46" fill="none" stroke="currentColor" strokeWidth="0.75" />
      </>
    );
    size = 96;
  } else {
    // offset cross-grid
    defs = (
      <>
        <path d="M12 8v8M8 12h8" stroke="currentColor" strokeWidth="0.75" />
      </>
    );
    size = 32;
  }
  return (
    <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <pattern id={patternId} width={size} height={size} patternUnits="userSpaceOnUse">
          {defs}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

// Long chains wrap into a vertical stack; keep the card readable.
const MAX_CHIPS = 6;

function StepChain({ steps, accent }: { steps: string[]; accent: string }) {
  const shown = steps.length > MAX_CHIPS ? [...steps.slice(0, MAX_CHIPS - 1), `+${steps.length - MAX_CHIPS + 1} more`] : steps;
  return (
    <ol className="relative flex flex-col items-start gap-2" aria-label={`Steps: ${steps.join(', ')}`}>
      {/* connector rail */}
      <span
        aria-hidden="true"
        className="absolute bottom-3 left-[11px] top-3 w-px"
        style={{ background: `linear-gradient(to bottom, ${accent}99, ${accent}26)` }}
      />
      {shown.map((step, i) => {
        const isLast = i === shown.length - 1;
        return (
          <li key={`${step}-${i}`} className="relative flex items-center gap-2">
            <span
              aria-hidden="true"
              className="relative z-10 flex h-[23px] w-[23px] shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums"
              style={{
                backgroundColor: isLast ? accent : '#0B0B0B',
                color: isLast ? '#0B0B0B' : accent,
                boxShadow: `inset 0 0 0 1px ${accent}80`,
              }}
            >
              {i + 1}
            </span>
            <span
              className="rounded-md px-2 py-1 text-[11px] font-medium leading-none text-white/90 backdrop-blur-sm"
              style={{ backgroundColor: 'rgba(255,255,255,0.07)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.10)' }}
            >
              {step}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export const TemplatePoster = memo(function TemplatePoster({
  template,
}: {
  template: PosterTemplate;
}) {
  const theme = FOLDER_THEMES[template.folder] ?? FOLDER_THEMES['ad-frameworks'];
  const hash = hashId(template.id);
  const steps = template.chain && template.chain.length > 0 ? template.chain : ['Workflow'];

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Base mesh — folder duotone + accent-tinted radials */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(120% 80% at 85% -10%, ${theme.accent}2E 0%, transparent 55%), radial-gradient(90% 70% at -10% 105%, ${theme.accent}1A 0%, transparent 50%), linear-gradient(165deg, ${theme.from} 0%, ${theme.to} 100%)`,
        }}
      />

      {/* Pattern layer */}
      <div className="absolute inset-0 opacity-[0.07]" style={{ color: theme.accent }}>
        <PatternLayer variant={hash % 4} patternId={`tpl-pat-${template.id}`} />
      </div>

      {/* Step chain: what the workflow does, top to bottom */}
      <div className="absolute inset-x-4 top-[22%] z-[5]">
        <StepChain steps={steps} accent={theme.accent} />
      </div>

      {/* Meta chips — top-left (top-right is reserved for the Used badge) */}
      <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5">
        <span
          className="rounded-full px-2 py-0.5 text-[10px] font-medium backdrop-blur-sm"
          style={{ backgroundColor: `${theme.accent}26`, color: theme.accent }}
        >
          {theme.label}
        </span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/70 backdrop-blur-sm">
          {template.nodeCount} node{template.nodeCount === 1 ? '' : 's'}
        </span>
      </div>

      {/* Grain — kills banding */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04] mix-blend-overlay"
        style={{ backgroundImage: GRAIN_URI }}
      />
    </div>
  );
});
