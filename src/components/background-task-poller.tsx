'use client';

import { useEffect, useRef, useCallback } from 'react';
import { getPollingTasks, updateBgTask, getBgTasks, type BackgroundTask } from '@/lib/background-tasks';
import { createGeneration } from '@/lib/supabase/generations';
import { notifyGenerationComplete, notifyGenerationFailed } from '@/lib/supabase/notifications';

const POLL_INTERVAL = 3000;

/**
 * Global background task poller. Mounted once in AppLayout.
 * Polls pending image generation tasks and creates real notifications on completion.
 */
export function BackgroundTaskPoller() {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activePolls = useRef<Set<string>>(new Set());

  const pollTask = useCallback(async (task: BackgroundTask) => {
    if (activePolls.current.has(task.id)) return;
    activePolls.current.add(task.id);

    const statusUrl = task.provider === 'wavespeed'
      ? `/api/wavespeed/status?taskId=${task.taskId}`
      : `/api/image-status?taskId=${task.taskId}`;

    try {
      const res = await fetch(statusUrl);
      const data = await res.json();

      if ((data.status === 'completed' || data.status === 'success') && data.imageUrl) {
        // Re-check task status — in-page poll may have already handled this
        const freshTask = getBgTasks().find(t => t.id === task.id);
        if (freshTask?.status === 'completed') {
          console.log(`[BgTask] Task ${task.id} already completed by in-page poll, skipping`);
          return;
        }

        updateBgTask(task.id, { status: 'completed', imageUrl: data.imageUrl });

        // Save to library
        let generationId = '';
        try {
          const gen = await createGeneration({
            user_id: task.userId,
            type: 'image',
            prompt: `Identity Swap ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
            model: 'nano-banana-2',
            status: 'completed',
            output_url: data.imageUrl,
            config: { source: task.type, ...task.config, originalPrompt: task.prompt },
          });
          generationId = gen?.id || '';
        } catch (err) {
          console.error('[BgTask] Failed to save to library:', err);
        }

        // Create notification (shows in bell)
        try {
          await notifyGenerationComplete(task.userId, generationId, 'image');
        } catch (err) {
          console.error('[BgTask] Failed to create notification:', err);
        }
      } else if (data.status === 'failed' || data.status === 'fail') {
        const errorMsg = data.failMsg || 'Generation failed';
        updateBgTask(task.id, { status: 'failed', error: errorMsg });

        try {
          await notifyGenerationFailed(task.userId, task.taskId, errorMsg);
        } catch (err) {
          console.error('[BgTask] Failed to create notification:', err);
        }
      }
      // else still processing — leave as-is
    } catch (err) {
      console.error('[BgTask] Poll error:', err);
    } finally {
      activePolls.current.delete(task.id);
    }
  }, []);

  const pollAll = useCallback(() => {
    const tasks = getPollingTasks();
    for (const task of tasks) {
      pollTask(task);
    }
  }, [pollTask]);

  useEffect(() => {
    pollAll();
    intervalRef.current = setInterval(pollAll, POLL_INTERVAL);

    const handleNewTask = () => setTimeout(pollAll, 500);
    window.addEventListener('bg-task-added', handleNewTask);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      window.removeEventListener('bg-task-added', handleNewTask);
    };
  }, [pollAll]);

  return null;
}
