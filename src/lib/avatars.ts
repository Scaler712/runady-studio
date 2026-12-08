import { Avatar } from "@/types";

// Hardcoded avatars with detailed descriptions for video prompts
// Avatar images are in /public/avatars/

export const AVATARS: Avatar[] = [
  {
    id: "brunette-woman",
    name: "Sarah",
    imagePath: "/avatars/brunette-woman.png",
    description:
      "Young woman in her mid-20s with long brown hair, warm smile, casual modern style wearing a simple top, speaking directly to camera with natural hand gestures in a well-lit indoor setting with soft natural lighting, friendly and approachable demeanor",
  },
  {
    id: "blonde-woman",
    name: "Emma",
    imagePath: "/avatars/blonde-woman.png",
    description:
      "Energetic woman in her late 20s with blonde hair, bright smile, wearing casual attire, natural lighting, speaking enthusiastically to camera with animated expressions and gestures, warm and inviting presence",
  },
  {
    id: "asian-woman",
    name: "Lily",
    imagePath: "/avatars/asian-woman.png",
    description:
      "Stylish woman in her early 20s with dark hair, trendy fashion sense, modern aesthetic, speaking to camera with confidence and charisma, contemporary and cool vibe, professional yet approachable",
  },
  {
    id: "guy-outside",
    name: "Jake",
    imagePath: "/avatars/guy-outside.png",
    description:
      "Friendly man in his late 20s, casual outdoor style, natural outdoor setting, relaxed and authentic demeanor, speaking to camera with genuine enthusiasm, active lifestyle aesthetic",
  },
  {
    id: "guy-in-car",
    name: "Marcus",
    imagePath: "/avatars/guy-in-car.png",
    description:
      "Confident man in his early 30s, casual style, sitting in car setting, speaking directly to camera with natural conversational tone, relatable and down-to-earth presence, authentic vlog style",
  },
  {
    id: "matt",
    name: "Matt",
    imagePath: "/avatars/guy-with-mic-named-matt.png",
    description:
      "Professional content creator in his 30s with microphone setup, podcast or review style aesthetic, authoritative yet friendly presence, speaking to camera with expertise and enthusiasm, tech-savvy influencer vibe",
  },
];

export function getAvatarById(id: string): Avatar | undefined {
  return AVATARS.find((avatar) => avatar.id === id);
}
