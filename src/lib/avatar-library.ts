// ---------------------------------------------------------------------------
// Stock Avatar Library — types, filters, and data loader
// ---------------------------------------------------------------------------

export interface StockAvatar {
  id: number;
  gender: string;
  ageGroup: string;
  skinTone: string | null;
  hairColor: string | null;
  emotion: string;
  setting: string;
  shotType: string;
  lighting: string;
  prompt: string;
  imageUrl: string | null;
  thumbnailUrl?: string | null;
}

export interface AvatarFilterCategory {
  key: keyof Pick<StockAvatar, 'gender' | 'ageGroup' | 'emotion' | 'setting' | 'shotType' | 'lighting'>;
  label: string;
  values: string[];
}

export const AVATAR_FILTERS: AvatarFilterCategory[] = [
  {
    key: 'gender',
    label: 'Gender',
    values: ['Female', 'Male'],
  },
  {
    key: 'ageGroup',
    label: 'Age',
    values: ['Adult', 'Senior', 'Young Adult'],
  },
  {
    key: 'emotion',
    label: 'Emotion',
    values: ['Calm', 'Enthusiastic', 'Excited', 'Frustrated', 'Smiling'],
  },
  {
    key: 'setting',
    label: 'Setting',
    values: [
      'Balcony', 'Bathroom', 'Beach', 'Bedroom', 'Coffee Shop',
      'Hallway', 'Hotel', 'Industrial', 'Kitchen', 'Laundromat',
      'Living Room', 'Nature', 'Office', 'Studio/Minimal',
    ],
  },
  {
    key: 'shotType',
    label: 'Shot Type',
    values: ['Close-Up', 'Environmental', 'Headshot', 'Medium', 'Medium-Wide', 'POV Selfie', 'Shoulders-Up'],
  },
  {
    key: 'lighting',
    label: 'Lighting',
    values: ['Bright', 'Cool', 'Natural', 'Ring Light', 'Soft/Cinematic', 'Studio', 'Warm/Sunset'],
  },
];

export type AvatarFilters = Record<string, Set<string>>;

let cachedLibrary: StockAvatar[] | null = null;

export async function loadAvatarLibrary(): Promise<StockAvatar[]> {
  if (cachedLibrary) return cachedLibrary;

  const res = await fetch('/data/avatar-library.json');
  if (!res.ok) throw new Error('Failed to load avatar library');
  // Entries without an image are skipped. Run scripts/generate-avatar-images.ts
  // to fill imageUrl for your own storage.
  cachedLibrary = ((await res.json()) as StockAvatar[]).filter((a) => !!a.imageUrl);
  return cachedLibrary!;
}

export function filterAvatars(
  avatars: StockAvatar[],
  filters: AvatarFilters,
  search: string,
): StockAvatar[] {
  return avatars.filter((avatar) => {
    // Apply each active filter category (AND across categories)
    for (const [key, values] of Object.entries(filters)) {
      if (values.size === 0) continue;
      const avatarValue = avatar[key as keyof StockAvatar];
      if (typeof avatarValue !== 'string') continue;
      if (!values.has(avatarValue)) return false;
    }

    // Search across metadata fields
    if (search) {
      const q = search.toLowerCase();
      const searchable = [
        avatar.gender,
        avatar.ageGroup,
        avatar.emotion,
        avatar.setting,
        avatar.shotType,
        avatar.lighting,
        avatar.hairColor,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(q)) return false;
    }

    return true;
  });
}

/** Generate a display name from avatar metadata */
export function getAvatarDisplayName(avatar: StockAvatar): string {
  return `${avatar.gender} ${avatar.ageGroup} — ${avatar.emotion}`;
}
