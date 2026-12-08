import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

const VIDEO_MODELS = [
  'kling-3.0-standard', 'kling-3.0-pro', 'kling-3.0-elements',
  'kling-2.6-pro', 'kling-2.6-standard',
  'kling-2.5-turbo-pro', 'kling-2.5-turbo-standard',
  'kling-2.1-pro', 'kling-2.1-standard',
  'veo-3.1', 'veo-3.1-fast', 'veo-3-audio', 'veo-3-fast-audio',
  'runway-gen4', 'runway-gen4-aleph',
  'hailuo-o2-pro', 'hailuo-2.3-standard', 'hailuo-2.3-fast',
  'seedance-1.5-pro', 'seedance-pro', 'seedance-pro-fast',
].map(id => ({ id, type: 'video' }));

const IMAGE_MODELS = [
  'flux-schnell', 'nano-banana', 'nano-banana-2', 'nano-banana-pro',
  'recraft-4', 'recraft-4-pro', 'grok-imagine',
  'gpt-image-1', 'gpt-image-1.5', 'gpt-image-2',
  'seedream-5-lite', 'ideogram-v3',
  'topaz-upscale', 'esrgan-upscale', 'face-swap', 'z-image-turbo',
].map(id => ({ id, type: 'image' }));

const VOICE_MODELS = [
  'kokoro', 'minimax', 'elevenlabs-flash', 'elevenlabs-multilingual',
].map(id => ({ id, type: 'tts' }));

const LIPSYNC_MODELS = [
  'pixverse', 'sync-2.0', 'sync-2.0-pro',
  'veed-fabric-1.0', 'veed-fabric-fast', 'omnihuman-1.5',
].map(id => ({ id, type: 'lipsync' }));

export function registerResources(server: McpServer) {
  server.resource('video-models', 'runady://models/video', {
    description: 'All available video generation models (BYOK)',
    mimeType: 'application/json',
  }, async () => ({
    contents: [{ uri: 'runady://models/video', text: JSON.stringify(VIDEO_MODELS, null, 2), mimeType: 'application/json' }],
  }));

  server.resource('image-models', 'runady://models/image', {
    description: 'All available image generation models (BYOK)',
    mimeType: 'application/json',
  }, async () => ({
    contents: [{ uri: 'runady://models/image', text: JSON.stringify(IMAGE_MODELS, null, 2), mimeType: 'application/json' }],
  }));

  server.resource('voice-models', 'runady://models/voice', {
    description: 'All available TTS voice models (BYOK)',
    mimeType: 'application/json',
  }, async () => ({
    contents: [{ uri: 'runady://models/voice', text: JSON.stringify(VOICE_MODELS, null, 2), mimeType: 'application/json' }],
  }));

  server.resource('lipsync-models', 'runady://models/lipsync', {
    description: 'All available lipsync models (BYOK)',
    mimeType: 'application/json',
  }, async () => ({
    contents: [{ uri: 'runady://models/lipsync', text: JSON.stringify(LIPSYNC_MODELS, null, 2), mimeType: 'application/json' }],
  }));
}
