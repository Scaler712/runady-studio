import { NextResponse } from 'next/server';
import {
  seedWinningPatterns,
  seedHookTemplates,
  seedVisualStyles,
  seedCharacterPresets,
  seedSettingPresets,
  seedLightingPresets
} from '@/lib/supabase/skills-system';
import { CORE_ANGLES } from '@/lib/knowledge/angles';
import { HOOK_TYPES } from '@/lib/knowledge/hooks';
import { VISUAL_STYLES } from '@/lib/knowledge/styles';
import { SETTING_PRESETS, LIGHTING_PRESETS } from '@/lib/knowledge/settings';
import { CHARACTER_PRESETS } from '@/lib/knowledge/characters';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    // Check for admin secret
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get('secret');

    if (!process.env.ADMIN_SECRET || secret !== process.env.ADMIN_SECRET) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Seed winning patterns (angles)
    const patternsToSeed = CORE_ANGLES.map(angle => ({
      name: angle.name,
      category: 'angle',
      pattern_type: angle.pattern_type,
      description: angle.description,
      formula: angle.formula,
      when_to_use: angle.when_to_use,
      visual_direction: angle.visual_direction,
      example_hooks: angle.example_hooks,
      example_visuals: [],
      example_copy: [],
      industries: angle.industries,
      price_points: [],
      audience_temps: angle.audience_temps
    }));
    await seedWinningPatterns(patternsToSeed);

    // Seed hook templates
    const hooksToSeed = HOOK_TYPES.map(hook => ({
      hook_type: hook.hook_type,
      name: hook.name,
      formula: hook.formula,
      why_it_works: hook.why_it_works,
      variation_levers: hook.variation_levers,
      examples: hook.examples,
      energy_level: hook.energy_level,
      best_for: hook.best_for
    }));
    await seedHookTemplates(hooksToSeed);

    // Seed visual styles
    const stylesToSeed = VISUAL_STYLES.map(style => ({
      style_name: style.style_name,
      display_name: style.display_name,
      when_to_use: style.when_to_use,
      visual_signature: style.visual_signature,
      prompt_template: style.prompt_template,
      example_prompts: [],
      industries: style.industries,
      preview_image_url: null
    }));
    await seedVisualStyles(stylesToSeed);

    // Seed setting presets
    const settingsToSeed = SETTING_PRESETS.map(setting => ({
      name: setting.name,
      display_name: setting.display_name,
      description: setting.description,
      category: setting.category,
      lighting_suggestion: setting.lighting_suggestion,
      best_for: setting.best_for
    }));
    await seedSettingPresets(settingsToSeed);

    // Seed lighting presets
    const lightingsToSeed = LIGHTING_PRESETS.map(lighting => ({
      name: lighting.name,
      display_name: lighting.display_name,
      description: lighting.description,
      color_temperature: lighting.color_temperature,
      mood: lighting.mood,
      best_for: lighting.best_for
    }));
    await seedLightingPresets(lightingsToSeed);

    // Seed character presets
    const charactersToSeed = CHARACTER_PRESETS.map(char => ({
      name: char.name,
      gender: char.gender,
      age_range: char.age_range,
      face_shape: char.face_shape,
      eyes: char.eyes,
      nose: char.nose,
      mouth_lips: char.mouth_lips,
      skin: char.skin,
      hair: char.hair,
      age_build: char.age_build,
      distinctive_features: char.distinctive_features,
      overall_impression: char.overall_impression,
      full_character_prompt: char.full_character_prompt,
      style_keywords: char.style_keywords,
      best_for: char.best_for,
      preview_image_url: null
    }));
    await seedCharacterPresets(charactersToSeed);

    return NextResponse.json({
      success: true,
      seeded: {
        patterns: patternsToSeed.length,
        hooks: hooksToSeed.length,
        styles: stylesToSeed.length,
        settings: settingsToSeed.length,
        lightings: lightingsToSeed.length,
        characters: charactersToSeed.length
      }
    });

  } catch (error) {
    console.error('Seed error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to seed data' },
      { status: 500 }
    );
  }
});
