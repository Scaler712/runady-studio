import { getSupabaseClient } from './client';

// Operators — reusable, workspace-scoped AI workers (saved LLM presets).
// Applied to LLM nodes, the canvas agent, and via MCP. All reads tolerate the
// table not being migrated yet (Postgres 42P01) by returning empty.

const TABLE_MISSING = '42P01';

export type OperatorOutputFormat = 'text' | 'json';
export type OperatorProvider = 'anthropic' | 'openai';

export interface Operator {
  id: string;
  workspace_id: string | null;
  user_id: string | null;
  name: string;
  description: string | null;
  system_prompt: string;
  provider: OperatorProvider;
  model: string;
  output_format: OperatorOutputFormat;
  created_at: string;
  updated_at: string;
}

export interface OperatorInput {
  name: string;
  description?: string | null;
  system_prompt?: string;
  provider?: OperatorProvider;
  model?: string;
  output_format?: OperatorOutputFormat;
}

export async function listOperators(workspaceId: string): Promise<Operator[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_operators')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });
  if (error) {
    if (error.code === TABLE_MISSING) return [];
    console.error('[listOperators]', error);
    return [];
  }
  return (data ?? []) as Operator[];
}

export async function getOperator(id: string): Promise<Operator | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_operators')
    .select('*')
    .eq('id', id)
    .single();
  if (error) {
    console.error('[getOperator]', error);
    return null;
  }
  return data as Operator;
}

export async function createOperator(
  workspaceId: string,
  userId: string,
  input: OperatorInput,
): Promise<Operator | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_operators')
    .insert({
      workspace_id: workspaceId,
      user_id: userId,
      name: input.name,
      description: input.description ?? null,
      system_prompt: input.system_prompt ?? '',
      provider: input.provider ?? 'anthropic',
      model: input.model ?? 'claude-sonnet-4-6',
      output_format: input.output_format ?? 'text',
    })
    .select('*')
    .single();
  if (error) {
    if (error.code === TABLE_MISSING) {
      throw new Error('Operators table not migrated yet (20260610_03_workspace_operators.sql).');
    }
    throw new Error(error.message);
  }
  return data as Operator;
}

export async function updateOperator(
  id: string,
  updates: Partial<OperatorInput>,
): Promise<Operator | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_operators')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Operator;
}

export async function deleteOperator(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('workspace_operators').delete().eq('id', id);
  if (error) {
    console.error('[deleteOperator]', error);
    return false;
  }
  return true;
}
