import { NextResponse } from 'next/server';
import { kieAiClient } from '@/lib/kie-ai';
import { getCharacterById } from '@/lib/characters';
import { protectedApi, validateBody } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import type { VideoProject, Avatar } from '@/types';
import { generateLongVideoSchema } from '@/lib/validations';

// Split script into scenes sequentially
function splitScriptIntoScenes(script: string, duration: number): string[] {
  const sceneLength = 15; // Max 15 seconds per scene
  const numScenes = Math.ceil(duration / sceneLength);
  const sentences = script.split(/[.!?]+/).filter(s => s.trim());
  const sentencesPerScene = Math.ceil(sentences.length / numScenes);
  
  const scenes = [];
  for (let i = 0; i < numScenes; i++) {
    const startIdx = i * sentencesPerScene;
    const endIdx = Math.min(startIdx + sentencesPerScene, sentences.length);
    const sceneScript = sentences.slice(startIdx, endIdx).join('. ').trim();
    scenes.push(sceneScript);
  }
  
  return scenes;
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
try {
    const validatedBody = await validateBody(request, generateLongVideoSchema);
    // Cast to domain types after validation
    const project = validatedBody.project as unknown as VideoProject;
    const avatar = validatedBody.avatar as unknown as Avatar;
    const targetDuration = validatedBody.targetDuration;
    const scenes = splitScriptIntoScenes(project.script!.content, targetDuration);

const tasks = [];

    // Generate each scene as a separate task
    for (let i = 0; i < scenes.length; i++) {
      const sceneScript = scenes[i];
      const prompt = buildVideoPrompt({
        project: {
          ...project,
          script: { ...project.script!, content: sceneScript } as VideoProject['script']
        },
        avatar
      });
      
      const model = avatar.isCustom 
        ? kieAiClient.getModelById('kling-pro') || kieAiClient.getModelById('kling-turbo')
        : kieAiClient.getModelById(project.settings.videoModel);
      
      if (!model) {
        throw new Error('No suitable model found');
      }
      
      const aspectRatio = project.settings.aspectRatio === '9:16' ? '9:16' as const : '16:9' as const;
      const requestBody = {
        model: model.paramModel,
        input: {
          prompt,
          aspect_ratio: aspectRatio,
          duration: '15' as const,
          remove_watermark: true,
          negative_prompt: 'blur, distort, low quality, watermark',
          cfg_scale: 0.5,
        },
      };
      
      const response = await kieAiClient.createVideoGeneration(requestBody);
      tasks.push({
        taskId: response.data.taskId,
        sceneIndex: i,
        model: model.name,
        prompt,
      });
    }
    
    return NextResponse.json({
      success: true,
      tasks,
      totalScenes: scenes.length,
      targetDuration,
      message: `Started generating ${scenes.length} scenes for ${targetDuration}s video`,
    });
    
  } catch (error) {
    console.error('[Long Video] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to start long video generation' },
      { status: 500 }
    );
  }
});

function buildVideoPrompt(params: { project: VideoProject; avatar: Avatar }): string {
  const { project, avatar } = params;
  
  let characterDesc = avatar.isCustom 
    ? avatar.description || 'professional content creator'
    : 'friendly content creator';
  
  // Get character details for custom avatars
  if (avatar.isCustom) {
    const character = getCharacterById(avatar.id);
    if (character?.characterPrompt) {
      characterDesc = character.characterPrompt;
    }
  }
  
  return `Professional UGC-style video ad continuing from previous scene. Presenter: ${avatar.name}, ${characterDesc}. Product: "${project.product.name}" - ${project.product.description}. Script: "${project.script?.content || ''}". Style: Authentic social media content, natural delivery, 9:16 format.`;
}
