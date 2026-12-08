/**
 * Camera profiles — phrases to inject based on shot type.
 */

export type CameraProfileId =
  | 'none'
  | 'selfie_front'
  | 'rear_cam'
  | 'mirror'
  | 'overhead_flatlay'
  | 'professional'
  | 'editorial';

export interface CameraProfile {
  id: CameraProfileId;
  label: string;
  description: string;
  keywords: string[];
}

export const CAMERA_PROFILES: CameraProfile[] = [
  {
    id: 'none',
    label: 'None',
    description: 'No camera bias.',
    keywords: [],
  },
  {
    id: 'selfie_front',
    label: 'iPhone selfie (front cam)',
    description: 'Arm-length selfie, slightly wide, eye-level.',
    keywords: [
      'iPhone front cam selfie',
      'held at arm\'s length',
      'slightly wide angle',
      'eye-level',
      'natural selfie framing',
    ],
  },
  {
    id: 'rear_cam',
    label: 'iPhone rear cam',
    description: 'Natural framing, subject-focused, hand-held.',
    keywords: [
      'iPhone rear cam',
      'natural framing',
      'subject-focused',
      'hand-held look',
    ],
  },
  {
    id: 'mirror',
    label: 'Mirror selfie',
    description: 'Phone visible in reflection, bathroom/bedroom mirror.',
    keywords: [
      'iPhone mirror selfie',
      'phone visible in reflection',
      'bathroom or bedroom mirror',
      'ambient light',
    ],
  },
  {
    id: 'overhead_flatlay',
    label: 'Overhead flat-lay',
    description: 'Bird\'s-eye view on surface.',
    keywords: [
      'overhead flat-lay iPhone shot',
      'bird\'s-eye view on surface',
      'even light',
    ],
  },
  {
    id: 'professional',
    label: 'Professional camera',
    description: 'Cinematic 35mm, DSLR look.',
    keywords: [
      'shot on ARRI Alexa',
      'anamorphic lens',
      'cinematic 35mm film',
      'shallow depth of field',
    ],
  },
  {
    id: 'editorial',
    label: 'Editorial fashion',
    description: 'Magazine cover, studio strobe.',
    keywords: [
      'editorial fashion photography',
      'studio strobe lighting',
      'Mamiya medium format',
      'sharp detail',
    ],
  },
];

export function getCameraProfile(id: CameraProfileId): CameraProfile {
  return CAMERA_PROFILES.find((c) => c.id === id) ?? CAMERA_PROFILES[0];
}

export function applyCamera(prompt: string, id: CameraProfileId): string {
  const profile = getCameraProfile(id);
  if (profile.keywords.length === 0) return prompt;
  const lowerPrompt = prompt.toLowerCase();
  const fresh = profile.keywords.filter((k) => !lowerPrompt.includes(k.toLowerCase()));
  if (fresh.length === 0) return prompt;
  return `${prompt.trim()}, ${fresh.join(', ')}`;
}
