import { z } from 'zod';
import type { ToolContext, ToolResult } from '../../types';
import { ok, err } from '../../types';

export const saveOperatorSchema = z.object({
  operator_id: z.string().optional().describe('Provide to update an existing operator; omit to create a new one.'),
  name: z.string().describe('Short operator name, e.g. "Hook Writer" or "Video Analyst".'),
  description: z.string().optional().describe('One line on what this operator does.'),
  instructions: z.string().describe('System prompt / role — the instructions the AI worker follows.'),
  provider: z.enum(['anthropic', 'openai']).optional().describe('LLM provider (default anthropic).'),
  model: z.string().optional().describe('Model id (default claude-sonnet-4-6).'),
  output_format: z.enum(['text', 'json']).optional().describe('Expected output shape (default text).'),
});

export const saveOperatorDescription =
  'Create or update a reusable operator (a saved AI worker / LLM preset). Apply it later to LLM nodes or reference it when building workflows. Free — no credits charged.';

export async function saveOperatorHandler(
  args: z.infer<typeof saveOperatorSchema>,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const fields = {
      name: args.name,
      description: args.description ?? null,
      system_prompt: args.instructions,
      provider: args.provider ?? 'anthropic',
      model: args.model ?? 'claude-sonnet-4-6',
      output_format: args.output_format ?? 'text',
    };

    if (args.operator_id) {
      const { data, error } = await ctx.supabase
        .from('workspace_operators')
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq('id', args.operator_id)
        .eq('workspace_id', ctx.workspaceId)
        .select('id, name')
        .single();
      if (error || !data) throw new Error(error?.message || 'Operator not found');
      return ok({ id: data.id, name: data.name, updated: true });
    }

    const { data, error } = await ctx.supabase
      .from('workspace_operators')
      .insert({ workspace_id: ctx.workspaceId, user_id: ctx.userId, ...fields })
      .select('id, name')
      .single();
    if (error) {
      if (error.code === '42P01') throw new Error('Operators table not migrated yet.');
      throw new Error(error.message);
    }
    return ok({ id: data.id, name: data.name, created: true });
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Failed to save operator');
  }
}
