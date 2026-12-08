/**
 * Router Plan schema — Zod-validated JSON shape the Router emits.
 *
 * Keep this TIGHT: the Router LLM must produce valid JSON matching this shape.
 * Materializer (Phase 4) translates this into real workflow nodes + edges.
 */

import { z } from 'zod';

// NOTE: we intentionally do NOT list every workflow node type here — the Router
// chooses freely from NODE_CATALOG. We just validate structure. Materializer
// catches unknown types and surfaces them as errors.

export const PlannedNodeConfigSchema = z
  .record(z.string(), z.unknown())
  .describe('Node-specific config — keys depend on node type');

export const PlannedNodeSchema = z.object({
  /** Stable id used for edges — scoped to this plan, not global */
  id: z.string().min(1),
  /** Workflow node type, e.g. "video_generation", "llm", "character", "image_deconstruction" */
  type: z.string().min(1),
  /** Optional display label override */
  label: z.string().optional(),
  /** Node config — the Router must fill in sensible defaults */
  config: PlannedNodeConfigSchema,
  /** Why the Router picked this node (shown as tooltip in Plan Preview) */
  why: z.string().min(1),
  /** Relative position hint — materializer may auto-layout */
  position: z
    .object({
      x: z.number(),
      y: z.number(),
    })
    .optional(),
});

export const PlannedEdgeSchema = z.object({
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.string().optional(),
  targetHandle: z.string().optional(),
});

export const WorkflowPlanSchema = z.object({
  /** Unique plan id — primarily for caching + telemetry */
  id: z.string(),
  nodes: z.array(PlannedNodeSchema).min(1).max(50),
  edges: z.array(PlannedEdgeSchema).max(100),
  /** High-level summary shown at the top of the Plan Preview */
  reasoning: z.string(),
  /** Rough cost estimate in USD */
  estimatedCostUsd: z.number().nonnegative(),
  /** Rough runtime estimate in seconds */
  estimatedDurationSec: z.number().nonnegative(),
  /** Skill ids used by the Router internally (for attribution) */
  skillsApplied: z.array(z.string()).default([]),
  /** Non-blocking warnings (e.g., "no character library — using placeholder") */
  warnings: z.array(z.string()).default([]),
});

export type PlannedNode = z.infer<typeof PlannedNodeSchema>;
export type PlannedEdge = z.infer<typeof PlannedEdgeSchema>;
export type WorkflowPlan = z.infer<typeof WorkflowPlanSchema>;
