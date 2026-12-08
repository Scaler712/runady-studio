const STORAGE_KEY = 'runady_recent_tools';
const MAX_RECENT = 3;

export function addRecentTool(toolId: string): void {
  try {
    const recent = getRecentTools();
    const filtered = recent.filter(id => id !== toolId);
    filtered.unshift(toolId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered.slice(0, MAX_RECENT)));
  } catch {
    // localStorage not available
  }
}

export function getRecentTools(): string[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // localStorage not available
  }
  return [];
}
