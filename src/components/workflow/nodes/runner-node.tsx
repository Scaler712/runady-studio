'use client';

import { useState, useEffect, useCallback } from 'react';
import { type Node, type NodeProps } from '@xyflow/react';
import { Play, Calendar } from 'lucide-react';
import type { WorkflowNodeData, RunnerNodeConfig } from '@/lib/workflows/types';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';

export function RunnerNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as RunnerNodeConfig;
  const workflowId = useWorkflowStore((s) => s.workflowId);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isExecuting = useWorkflowStore((s) => s.isExecuting);
  const [scheduleActive, setScheduleActive] = useState(false);

  // Check schedule status when in scheduled mode
  const checkSchedule = useCallback(async () => {
    if (config.mode !== 'scheduled' || !workflowId) {
      setScheduleActive(false);
      return;
    }
    try {
      const res = await fetch(`/api/workflows/schedules?workflowId=${workflowId}`);
      const data = await res.json();
      if (data.schedule) {
        setScheduleActive(data.schedule.is_active);
      } else {
        setScheduleActive(false);
      }
    } catch {
      setScheduleActive(false);
    }
  }, [config.mode, workflowId]);

  useEffect(() => {
    checkSchedule();
  }, [checkSchedule]);

  // Re-check when the config panel saves (listen for custom event)
  useEffect(() => {
    const handler = () => checkSchedule();
    window.addEventListener('schedule-updated', handler);
    return () => window.removeEventListener('schedule-updated', handler);
  }, [checkSchedule]);

  const isScheduledLive = config.mode === 'scheduled' && scheduleActive;

  const subtitle = config.mode === 'continuous'
    ? `Continuous · ${config.maxIterations}x`
    : config.mode === 'scheduled'
    ? (
        <span className="flex items-center gap-1">
          Scheduled
          {scheduleActive && (
            <>
              <span className="text-[8px] text-[#666] mx-0.5">·</span>
              <span className="relative flex items-center gap-1">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                </span>
                <span className="text-green-600 font-medium">Live</span>
              </span>
            </>
          )}
        </span>
      )
    : 'Manual';

  return (
    <BaseNode
      type="runner"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={config.mode === 'scheduled' ? <Calendar className="h-5 w-5" /> : <Play className="h-5 w-5" />}
      hasTarget={false}
      hasSource={true}
      resizable={false}
      nodeId={id}
      content={<NodeExpandedContent nodeId={id} type="runner" config={config} />}
      onPlay={() => executeFromNode(id)}
      isRunning={isExecuting}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
