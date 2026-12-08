import { getSupabaseClient } from './client';
import type { Template, TemplateInsert, TemplateCategory } from './types';

export async function getTemplates(options?: {
  workspaceId?: string;
  category?: TemplateCategory;
  includePublic?: boolean;
}): Promise<Template[]> {
  const supabase = getSupabaseClient();

  let query = supabase.from('templates').select('*');

  if (options?.workspaceId && options?.includePublic) {
    query = query.or(`workspace_id.eq.${options.workspaceId},is_public.eq.true`);
  } else if (options?.workspaceId) {
    query = query.eq('workspace_id', options.workspaceId);
  } else if (options?.includePublic) {
    query = query.eq('is_public', true);
  }

  if (options?.category) {
    query = query.eq('category', options.category);
  }

  const { data, error } = await query.order('use_count', { ascending: false });

  if (error) {
    console.error('Error fetching templates:', error);
    return [];
  }

  return data || [];
}

export async function getTemplate(id: string): Promise<Template | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('templates')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching template:', error);
    return null;
  }

  return data;
}

export async function createTemplate(data: TemplateInsert): Promise<Template | null> {
  const supabase = getSupabaseClient();

  const { data: created, error } = await supabase
    .from('templates')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('Error creating template:', error);
    return null;
  }

  return created;
}

export async function updateTemplate(
  id: string,
  updates: Partial<Template>
): Promise<Template | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('templates')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating template:', error);
    return null;
  }

  return data;
}

export async function deleteTemplate(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('templates')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting template:', error);
    return false;
  }

  return true;
}

export async function incrementTemplateUseCount(id: string): Promise<void> {
  const supabase = getSupabaseClient();

  await supabase.rpc('increment_template_use_count', { template_id: id });
}

export const TEMPLATE_CATEGORIES: { value: TemplateCategory; label: string; description: string }[] = [
  { value: 'product_demo', label: 'Product Demo', description: 'Showcase product features and benefits' },
  { value: 'testimonial', label: 'Testimonial', description: 'Customer reviews and social proof' },
  { value: 'before_after', label: 'Before & After', description: 'Transformation and results' },
  { value: 'unboxing', label: 'Unboxing', description: 'First impressions and reveals' },
  { value: 'problem_solution', label: 'Problem-Solution', description: 'Address pain points with solutions' },
  { value: 'tutorial', label: 'Tutorial', description: 'How-to and educational content' },
  { value: 'lifestyle', label: 'Lifestyle', description: 'Aspirational and lifestyle content' },
  { value: 'custom', label: 'Custom', description: 'Your own custom template' },
];

// Pre-built templates
export const DEFAULT_TEMPLATES: Omit<TemplateInsert, 'user_id'>[] = [
  {
    name: 'Product Showcase',
    description: 'Professional product demonstration with key features highlight',
    category: 'product_demo',
    is_public: true,
    prompt_template: `Create a professional product showcase video for {{product_name}}.

Opening: Start with a clean, minimalist shot of the product on a {{background_color}} background.
Middle: Highlight these key features: {{features}}
Closing: End with the product hero shot and call-to-action.

Style: Clean, modern, professional. Use smooth camera movements and soft lighting.
Tone: {{tone}}`,
    variables: { product_name: '', background_color: 'white', features: '', tone: 'professional and trustworthy' },
  },
  {
    name: 'Testimonial Story',
    description: 'Authentic customer testimonial format',
    category: 'testimonial',
    is_public: true,
    prompt_template: `Create an authentic testimonial video featuring a customer sharing their experience.

Setup: {{customer_name}}, a {{customer_description}}, speaks directly to camera.
Problem: They describe their initial challenge: "{{problem}}"
Solution: How {{product_name}} helped: "{{solution}}"
Result: The transformation they experienced: "{{result}}"

Style: Natural, relatable, filmed in a comfortable home/office setting.
Emotion: Genuine and heartfelt.`,
    variables: { customer_name: '', customer_description: '', problem: '', product_name: '', solution: '', result: '' },
  },
  {
    name: 'Before & After Transformation',
    description: 'Visual transformation showcase',
    category: 'before_after',
    is_public: true,
    prompt_template: `Create a compelling before and after transformation video.

Before: Show the initial state - {{before_state}}
Transition: Dynamic transition effect revealing the change
After: Reveal the transformed result - {{after_state}}

Product/Service: {{product_name}}
Duration of transformation: {{timeframe}}

Style: High contrast between before/after. Dramatic reveal moment.
Music: Uplifting, triumphant tone for the reveal.`,
    variables: { before_state: '', after_state: '', product_name: '', timeframe: '' },
  },
  {
    name: 'Unboxing Experience',
    description: 'Exciting product unboxing and first impressions',
    category: 'unboxing',
    is_public: true,
    prompt_template: `Create an exciting unboxing video for {{product_name}}.

Intro: Show the sealed package, build anticipation
Opening: Carefully open the packaging, reveal contents one by one
Discovery: React to each item: {{items}}
First Use: Initial setup and first impression
Verdict: Overall thoughts and excitement

Style: First-person POV, ASMR-friendly sounds, good lighting on the product.
Tone: Excited, curious, authentic reactions.`,
    variables: { product_name: '', items: '' },
  },
  {
    name: 'Problem-Solution Hook',
    description: 'Address pain points and present the solution',
    category: 'problem_solution',
    is_public: true,
    prompt_template: `Create a problem-solution video that hooks viewers immediately.

Hook (0-3s): "{{hook_question}}"
Problem (3-10s): Visualize the frustration: {{problem_visualization}}
Agitation (10-15s): Make it relatable: "{{relatable_statement}}"
Solution (15-25s): Introduce {{product_name}} as the answer
Proof (25-35s): Show it working: {{solution_demo}}
CTA: "{{call_to_action}}"

Style: Fast-paced, relatable, solution-focused.
Tone: Empathetic then empowering.`,
    variables: { hook_question: '', problem_visualization: '', relatable_statement: '', product_name: '', solution_demo: '', call_to_action: '' },
  },
];
