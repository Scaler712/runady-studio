// Room-tone + voice direction helpers for the video prompt builder.
// Modern video models can generate dialogue and ambient audio natively, so
// an acoustic description keyed to the scene makes the output sound like
// a real person filmed this on their phone in that space.

type LocationKey =
  | "bathroom"
  | "kitchen"
  | "car"
  | "bedroom"
  | "living-room"
  | "office"
  | "outdoor"
  | "coffee-shop"
  | "gym"
  | "store";

export const ROOM_TONE_BY_LOCATION: Record<LocationKey, string> = {
  bathroom:
    "Slight reverb from tiled walls, close mic, hard-surface acoustics, subtle water-pipe hum",
  kitchen:
    "Open-space acoustics, subtle ambient hum, faint appliance rumble, warm room tone",
  car:
    "Muffled close acoustics, low engine/road hum, occasional blinker or seatbelt click",
  bedroom:
    "Soft close acoustics, carpeted room, minimal echo, quiet domestic ambience",
  "living-room":
    "Warm room tone, furnished space, soft close acoustics, minimal reverb",
  office:
    "Clean close acoustics, subtle computer fan hum, quiet professional ambience",
  outdoor:
    "Natural outdoor ambience, slight wind on mic, distant birds or traffic, open air",
  "coffee-shop":
    "Low background murmur, occasional cup clink and espresso hiss, mid-range ambience",
  gym:
    "Open hard-floor acoustics, faint equipment clinks, low background music bed",
  store:
    "Mid-range indoor ambience, faint HVAC hum, occasional distant voices",
};

// Order matters: more specific / indoor patterns come first, so a string
// like "urban loft" resolves to indoor (living-room) rather than outdoor.
const LOCATION_ALIASES: Array<[RegExp, LocationKey]> = [
  [/\bbathroom|washroom|restroom|vanity|bathtub|shower\b/, "bathroom"],
  [/\bkitchen|countertop|counter|stove|fridge\b/, "kitchen"],
  [/\bcar|vehicle|driver\s?seat|passenger\s?seat|driving\b/, "car"],
  [/\bbedroom|bed\b/, "bedroom"],
  [/\bcoffee\s?shop|cafe|café|coffeehouse\b/, "coffee-shop"],
  [/\bgym|workout|fitness\b/, "gym"],
  [/\boffice|home\s?office|workspace|study\b|\bdesk\b/, "office"],
  [/\bliving\s?room|lounge|couch|sofa|apartment|loft|flat\b/, "living-room"],
  [/\bstore|aisle|shop\b/, "store"],
  [/\boutdoor|outside|park|street|sidewalk|nature|backdrop|golden\s?hour\b/, "outdoor"],
];

const FALLBACK_ROOM_TONE =
  "Natural room tone matching the space, subtle ambience, close iPhone mic";

/**
 * Matches free-text setting description against location keywords and
 * returns a room-tone line. Falls back to a generic line if nothing matches.
 */
export function getRoomTone(settingText: string): string {
  if (!settingText) return FALLBACK_ROOM_TONE;
  const haystack = settingText.toLowerCase();
  for (const [pattern, key] of LOCATION_ALIASES) {
    if (pattern.test(haystack)) return ROOM_TONE_BY_LOCATION[key];
  }
  return FALLBACK_ROOM_TONE;
}

const AGE_PATTERNS: Array<[RegExp, string]> = [
  [/early\s?20s|young(er)?|gen-?z|20-24/i, "early-20s"],
  [/mid-?20s|25-?29/i, "mid-20s"],
  [/late\s?20s/i, "late-20s"],
  [/early\s?30s|30-?34/i, "early-30s"],
  [/mid-?30s/i, "mid-30s"],
  [/late\s?30s|40s/i, "40s"],
];

function inferAge(description: string): string {
  for (const [pattern, age] of AGE_PATTERNS) {
    if (pattern.test(description)) return age;
  }
  return "casual age-appropriate";
}

function inferGender(description: string): "male" | "female" | "neutral" {
  if (/\bwoman|female|girl|she\b|her\b/i.test(description)) return "female";
  if (/\bman|male|guy|he\b|his\b/i.test(description)) return "male";
  return "neutral";
}

/**
 * Builds a one-line voice direction derived from the influencer's character
 * description. Keeps it UGC-authentic (not a narrator).
 */
export function getVoiceDirection(characterDescription: string): string {
  if (!characterDescription) {
    return "Natural, conversational voice — genuine, not performative";
  }
  const age = inferAge(characterDescription);
  const gender = inferGender(characterDescription);
  const genderWord =
    gender === "female" ? "female" : gender === "male" ? "male" : "";
  const voice = genderWord ? `${genderWord} voice` : "voice";
  return `Natural ${age} ${voice}, casual and genuine — talking to a friend, not a narrator`;
}

/**
 * Composes the AUDIO DIRECTION block spliced into the prompt.
 */
export function buildAudioDirection(
  settingText: string,
  characterDescription: string,
): string {
  const roomTone = getRoomTone(settingText);
  const voice = getVoiceDirection(characterDescription);
  return [
    "AUDIO DIRECTION:",
    `- Voice: ${voice}`,
    `- Room tone: ${roomTone}`,
    "- Speech pattern: Natural rhythm with pauses, contractions, and filler words (\"like\", \"honestly\", \"so basically\") — not a scripted read",
    "- Lipsync: Native dialogue generation, no voiceover in post",
  ].join("\n");
}
