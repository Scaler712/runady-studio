// Character storage and management
// For MVP, uses localStorage. Later: migrate to database

export interface Character {
  id: string;
  name: string;
  imageUrl: string;
  thumbnailUrl?: string;
  prompt: string;
  category: string;
  attributes: {
    age?: string;
    ethnicity?: string;
    gender?: string;
    hairColor?: string;
    hairStyle?: string;
    outfit?: string;
    setting?: string;
    lighting?: string;
    expression?: string;
  };
  characterPrompt?: string; // For video generation
  // Character registration fields
  characterId?: string; // Character ID
  characterClipUrl?: string; // URL of the animated character clip
  characterVideoModel?: string; // Model used for video generation
  createdAt: string;
  usageCount: number;
}

const STORAGE_KEY = 'runady_characters';

export function getCharacters(): Character[] {
  if (typeof window === 'undefined') return [];
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export function getCharacterById(id: string): Character | undefined {
  const characters = getCharacters();
  return characters.find(c => c.id === id);
}

export function saveCharacter(character: Omit<Character, 'id' | 'createdAt' | 'usageCount'>): Character {
  const characters = getCharacters();
  
  const newCharacter: Character = {
    ...character,
    id: `char_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    createdAt: new Date().toISOString(),
    usageCount: 0,
  };
  
  characters.unshift(newCharacter);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(characters));
  
  return newCharacter;
}

export function updateCharacter(id: string, updates: Partial<Character>): Character | undefined {
  const characters = getCharacters();
  const index = characters.findIndex(c => c.id === id);
  
  if (index === -1) return undefined;
  
  characters[index] = { ...characters[index], ...updates };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(characters));
  
  return characters[index];
}

export function deleteCharacter(id: string): boolean {
  const characters = getCharacters();
  const filtered = characters.filter(c => c.id !== id);
  
  if (filtered.length === characters.length) return false;
  
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  return true;
}

export function incrementUsage(id: string): void {
  const characters = getCharacters();
  const character = characters.find(c => c.id === id);
  
  if (character) {
    character.usageCount += 1;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(characters));
  }
}

export function buildVideoPromptForCharacter(character: Character): string {
  const attrs = character.attributes;
  
  return `A ${attrs.age || '25-30'} year old ${attrs.ethnicity || ''} ${attrs.gender || 'person'} content creator. ` +
    `${attrs.hairColor || ''} ${attrs.hairStyle || ''} hair. ` +
    `${attrs.expression || 'Friendly'} expression. ` +
    `Wearing ${attrs.outfit || 'casual'} outfit. ` +
    `Professional UGC creator delivering content naturally and authentically.`;
}
