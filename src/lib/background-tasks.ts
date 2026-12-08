/**
 * Background generation tasks — persisted in localStorage so they survive navigation.
 * A global poller component picks these up and completes them.
 */

export interface BackgroundTask {
  id: string;
  taskId: string;
  provider: 'kie' | 'wavespeed';
  type: 'identity-swap' | 'image';
  prompt: string;
  sourceUrl?: string;
  config?: Record<string, unknown>;
  userId: string;
  createdAt: number;
  status: 'polling' | 'completed' | 'failed';
  imageUrl?: string;
  error?: string;
}

const STORAGE_KEY = 'runady_bg_tasks';

export function getBgTasks(): BackgroundTask[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const tasks: BackgroundTask[] = JSON.parse(raw);
    // Clean up tasks older than 30 minutes
    const cutoff = Date.now() - 30 * 60 * 1000;
    return tasks.filter(t => t.createdAt > cutoff);
  } catch {
    return [];
  }
}

export function addBgTask(task: BackgroundTask): void {
  const tasks = getBgTasks();
  tasks.push(task);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  // Dispatch event so the poller picks it up immediately
  window.dispatchEvent(new CustomEvent('bg-task-added'));
}

export function updateBgTask(id: string, updates: Partial<BackgroundTask>): void {
  const tasks = getBgTasks();
  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return;
  tasks[idx] = { ...tasks[idx], ...updates };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

export function removeBgTask(id: string): void {
  const tasks = getBgTasks().filter(t => t.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

export function getPollingTasks(): BackgroundTask[] {
  return getBgTasks().filter(t => t.status === 'polling');
}
