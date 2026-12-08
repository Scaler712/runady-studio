import type { AgentDescriptor } from './types';

export const AGENT_REGISTRY: AgentDescriptor[] = [
  {
    slug: 'producer',
    name: 'Producer',
    tagline: 'Brainstorm a brief and build a complete UGC ad workflow on the canvas.',
  },
  {
    slug: 'scriptwriter',
    name: 'Scriptwriter',
    tagline: 'Write or rewrite scene dialog with the right framework + word budgets.',
  },
  {
    slug: 'director',
    name: 'Director',
    tagline: 'Edit per-scene shot, camera, tone and lock characters across scenes.',
  },
  {
    slug: 'optimizer',
    name: 'Optimizer',
    tagline: 'Audit an existing canvas and suggest cheaper / better swaps.',
  },
];

export const DEFAULT_AGENT_SLUG = 'producer';
