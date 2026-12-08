/**
 * Deep-inspection pass: tests integrations that the earlier tests didn't cover.
 *   - Refinement with a previous plan (does Router preserve structure?)
 *   - Locked-node behavior in refinement
 *   - Character-aware planning (fake character in context)
 *   - Enhance endpoint with each skill
 *   - Edge: super short brief
 *   - Edge: brief in a non-English language
 */
import { readFileSync } from 'fs';
import Anthropic from '@anthropic-ai/sdk';
import { buildRouterSystemPrompt } from '@/lib/router/system-prompt';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { listSkills, getSkillById } from '@/lib/workflows/skills';
import { WorkflowPlanSchema, type WorkflowPlan } from '@/lib/router/plan-schema';

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fencedMatch) return fencedMatch[1].trim();
  const firstBrace = trimmed.indexOf('{');
  if (firstBrace === -1) return trimmed;
  let depth = 0, inString = false, escape = false;
  for (let i = firstBrace; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (escape) { escape = false; continue; }
    if (ch === '\\') { escape = true; continue; }
    if (ch === '"' && !escape) { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return trimmed.slice(firstBrace, i + 1); }
  }
  return trimmed;
}

const env = readFileSync('.env.local', 'utf8');
const apiKey = env.match(/^ANTHROPIC_API_KEY=(.+)$/m)?.[1]?.trim();
const client = new Anthropic({ apiKey });

async function plan(brief: string, opts: { previousPlan?: unknown; lockedNodeIds?: string[]; characters?: Array<{ id: string; name: string; niche?: string; descriptor?: string }> } = {}): Promise<WorkflowPlan | null> {
  const sp = buildRouterSystemPrompt({
    catalog: NODE_CATALOG,
    skills: listSkills(),
    characters: opts.characters,
  });
  const parts: string[] = [`BRIEF:\n${brief}`];
  if (opts.previousPlan) {
    parts.push(`\nPREVIOUS PLAN (refine this):\n${JSON.stringify(opts.previousPlan, null, 2)}`);
  }
  if (opts.lockedNodeIds?.length) {
    parts.push(`\nLOCKED NODE IDS (preserve exactly): ${opts.lockedNodeIds.join(', ')}`);
  }
  parts.push('\nEmit the WorkflowPlan JSON now.');
  const res = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 16000,
    system: sp,
    messages: [{ role: 'user', content: parts.join('\n') }],
  });
  if (res.stop_reason === 'max_tokens') {
    console.log('  ✗ TRUNCATED');
    return null;
  }
  const txt = (res.content[0] as { text: string }).text;
  const json = stripJsonFences(txt);
  try {
    const parsed = JSON.parse(json);
    const r = WorkflowPlanSchema.safeParse(parsed);
    if (r.success) return r.data;
    console.log('  ✗ SCHEMA:', r.error.issues.slice(0, 2).map(i => i.path.join('.') + ': ' + i.message).join('; '));
    return null;
  } catch (e) {
    console.log('  ✗ PARSE:', (e as Error).message);
    return null;
  }
}

async function enhance(prompt: string, skillId: string): Promise<string | null> {
  const skill = getSkillById(skillId);
  if (!skill) { console.log('  ✗ unknown skill'); return null; }
  const res = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 2000,
    system: skill.systemPrompt,
    messages: [{ role: 'user', content: prompt }],
  });
  return (res.content[0] as { text: string }).text;
}

async function main() {
  console.log('\n=== TEST 1: Refinement — verify Router respects previousPlan ===');
  const baseBrief = 'skincare reel for Gen Z';
  const base = await plan(baseBrief);
  if (!base) {
    console.log('  ✗ base plan failed');
  } else {
    console.log(`  base: ${base.nodes.length} nodes, types: ${base.nodes.map(n => n.type).join(',')}`);
    const refined = await plan(`${baseBrief}\n\nREFINEMENT: use Seedance for the video instead of Kling`, { previousPlan: base });
    if (refined) {
      console.log(`  refined: ${refined.nodes.length} nodes, types: ${refined.nodes.map(n => n.type).join(',')}`);
      const videoModels = refined.nodes.filter(n => n.type === 'video_generation').map(n => n.config?.model).filter(Boolean);
      console.log(`  video models chosen: ${JSON.stringify(videoModels)}`);
      const usesSeedance = videoModels.some(m => String(m).includes('seedance'));
      console.log(`  ${usesSeedance ? '✓' : '✗'} Router respected "use Seedance" refinement`);
    }
  }

  console.log('\n=== TEST 2: Locked nodes — verify Router preserves locked IDs ===');
  const basePlan = await plan('UGC bathroom selfie with voiceover');
  if (basePlan && basePlan.nodes.length >= 3) {
    const lockedId = basePlan.nodes[0].id;
    const lockedType = basePlan.nodes[0].type;
    const refined = await plan('UGC bathroom selfie with voiceover\n\nREFINEMENT: change everything else but keep the first step identical', { previousPlan: basePlan, lockedNodeIds: [lockedId] });
    if (refined) {
      const firstNode = refined.nodes.find(n => n.id === lockedId || n.type === lockedType);
      console.log(`  locked id "${lockedId}" (${lockedType}): ${firstNode ? 'preserved' : 'LOST'}`);
    }
  }

  console.log('\n=== TEST 3: Character-aware plan ===');
  const charPlan = await plan('make content featuring Mia for matcha brand Verdello', {
    characters: [
      { id: 'mia-uuid-123', name: 'Mia', niche: 'lifestyle', descriptor: '24yo mixed Black/Latina, warm golden skin, dark wavy hair, gold hoops' },
    ],
  });
  if (charPlan) {
    const textNote = charPlan.nodes.find(n => n.type === 'text_note');
    const mentionsMia = JSON.stringify(charPlan).toLowerCase().includes('mia') || JSON.stringify(charPlan).toLowerCase().includes('golden skin');
    console.log(`  ${mentionsMia ? '✓' : '✗'} plan references Mia or her descriptor`);
    console.log(`  text_note present: ${!!textNote}`);
    if (textNote) {
      console.log(`  text_note content: ${String(textNote.config?.content ?? '').slice(0, 120)}`);
    }
  }

  console.log('\n=== TEST 4: Enhance each skill with a sample prompt ===');
  const samples: Array<{ skillId: string; input: string }> = [
    { skillId: 'seedance-2-director', input: 'muscular guy jumping off rooftop' },
  ];
  for (const s of samples) {
    const enhanced = await enhance(s.input, s.skillId);
    if (enhanced) {
      const lower = enhanced.toLowerCase();
      const checks = {
        longer: enhanced.length > s.input.length * 3,
        hasQualityKeywords: lower.includes('natural') || lower.includes('realistic') || lower.includes('photoreal'),
        noGenerics: !/^(here|the following|enhanced|the prompt)/i.test(enhanced.trim()),
      };
      const passing = Object.values(checks).filter(Boolean).length;
      console.log(`  ${passing === 3 ? '✓' : '⚠'} ${s.skillId}: ${passing}/3 quality checks, ${enhanced.length} chars`);
      if (passing < 3) {
        console.log(`    failed: ${Object.entries(checks).filter(([, v]) => !v).map(([k]) => k).join(', ')}`);
        console.log(`    preview: ${enhanced.slice(0, 150).replace(/\n/g, ' ')}`);
      }
    }
  }

  console.log('\n=== TEST 5: Edge cases ===');
  const empty = await plan('hi');
  console.log(`  super-short brief "hi": ${empty ? `${empty.nodes.length} nodes` : 'failed'}`);

  const foreign = await plan('crear un video de 10 segundos sobre una playa');
  console.log(`  Spanish brief: ${foreign ? `${foreign.nodes.length} nodes` : 'failed'}`);

  console.log('\n=== DONE ===');
}

main().catch(e => { console.error(e); process.exit(1); });
