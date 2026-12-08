'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { BaseEdge, getBezierPath, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import { X } from 'lucide-react';
import { useWorkflowStore } from '@/lib/workflows/store';

export function AnimatedEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
}: EdgeProps) {
  const [hovered, setHovered] = useState(false);
  const hoverTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  // Timeout-based hover to prevent delete button from disappearing
  // when cursor moves from SVG path to the portal-rendered button
  const enterHover = useCallback(() => {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
    setHovered(true);
  }, []);

  const leaveHover = useCallback(() => {
    hoverTimeout.current = setTimeout(() => setHovered(false), 300);
  }, []);

  const onDelete = useCallback(() => {
    useWorkflowStore.getState().onEdgesChange([{ type: 'remove', id }]);
  }, [id]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
    };
  }, []);

  const isRunning = style?.stroke === '#22c55e' && style?.strokeDasharray;
  const isCompleted = style?.stroke === '#22c55e' && !style?.strokeDasharray;
  const isFailed = style?.stroke === '#ef4444';

  // Default: use data-type color from style prop, full opacity
  const baseStroke = (style?.stroke as string) || '#6b7280';
  const defaultStyle = {
    stroke: baseStroke,
    strokeWidth: 2,
    strokeOpacity: 1,
    ...style,
    ...(hovered ? { strokeWidth: 2.5, filter: 'brightness(1.3)' } : {}),
  };

  return (
    <>
      {/* Invisible wider interaction path for easier hover/click targeting */}
      <path
        d={edgePath}
        fill="none"
        strokeWidth={24}
        stroke="transparent"
        onMouseEnter={enterHover}
        onMouseLeave={leaveHover}
        style={{ cursor: 'pointer' }}
      />
      {/* Glow effect for active edges */}
      {(isRunning || isCompleted) && (
        <BaseEdge
          id={`${id}-glow`}
          path={edgePath}
          style={{
            stroke: '#22c55e',
            strokeWidth: 6,
            strokeOpacity: isRunning ? 0.25 : 0.12,
            filter: 'blur(3px)',
            strokeDasharray: undefined,
          }}
        />
      )}
      {isFailed && (
        <BaseEdge
          id={`${id}-glow`}
          path={edgePath}
          style={{
            stroke: '#ef4444',
            strokeWidth: 6,
            strokeOpacity: 0.15,
            filter: 'blur(3px)',
          }}
        />
      )}
      {/* Main edge */}
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={
          isRunning || isCompleted || isFailed
            ? { ...style, strokeDasharray: isRunning ? '6 3' : undefined }
            : defaultStyle
        }
      />
      {/* Animated particle for running state */}
      {isRunning && (
        <circle r="2.5" fill="#22c55e" filter="drop-shadow(0 0 3px #22c55e)">
          <animateMotion dur="1.5s" repeatCount="indefinite" path={edgePath} />
        </circle>
      )}
      {/* Delete button at edge midpoint on hover */}
      {hovered && (
        <EdgeLabelRenderer>
          <div
            onMouseEnter={enterHover}
            onMouseLeave={leaveHover}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'all',
              zIndex: 1000,
            }}
          >
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="w-5 h-5 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center shadow-lg transition-all border-2 border-[#0f0f0f] cursor-pointer hover:scale-110"
            >
              <X className="w-2.5 h-2.5 text-white" />
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
