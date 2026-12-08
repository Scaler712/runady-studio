'use client';

import { ReactNode, useState, useRef, useCallback } from 'react';
import { Handle, Position, NodeResizer } from '@xyflow/react';
import { Check, X, Loader2, Play, ChevronsRight, ChevronDown, ChevronRight, AlertTriangle, RotateCw, SkipForward, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWorkflowStore } from '@/lib/workflows/store';
import { NODE_COLORS } from '@/lib/workflows/constants';
import type { WorkflowNodeType, NodeInputSlot, NodeOutputSlot, NodeDataType } from '@/lib/workflows/types';
import { InputSlotRow, useSlotConnections } from './input-slot';
import { HANDLE_CLASS, HANDLE_STYLE, getSlotHandleClass, getHandleColorStyle, getHandleLabelColor } from './handle-styles';

interface TargetHandle {
  id: string;
  label: string;
}

interface BaseNodeProps {
  type: WorkflowNodeType;
  selected: boolean;
  label: string;
  icon: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  hasTarget?: boolean;
  hasSource?: boolean;
  previewUrl?: string;
  previewType?: 'image' | 'video';
  isConfigured?: boolean;
  /** Multiple named target handles (overrides hasTarget if provided) */
  targetHandles?: TargetHandle[];
  /** Node ID for looking up execution state */
  nodeId?: string;
  /** Named input slots with connection pills */
  inputSlots?: NodeInputSlot[];
  /** Always-visible content body (full prompt text + execution outputs) */
  content?: ReactNode;
  /** Callback when per-node Play button is clicked */
  onPlay?: () => void;
  /** Callback when run-downstream button is clicked */
  onRunDownstream?: () => void;
  /** Show spinning loader instead of play icon */
  isRunning?: boolean;
  /** Output badges to render below the node */
  outputBadges?: ReactNode;
  /** Default width for this node (default: 320) */
  defaultWidth?: number;
  /** Preview size: 'small' (96px fixed) or 'large' (auto height, max 240px) */
  previewSize?: 'small' | 'large';
  /** Whether the node is collapsed (header-only) */
  isCollapsed?: boolean;
  /** Callback to toggle collapse state */
  onToggleCollapse?: () => void;
  /** Clickable model chip in header — renders as a small dropdown */
  modelSelector?: ReactNode;
  /** Token usage badge in header — shows after execution */
  tokenBadge?: ReactNode;
  /** Multiple named output handles (overrides hasSource if provided) */
  outputSlots?: NodeOutputSlot[];
  /** Whether the node can be resized (default: true) */
  resizable?: boolean;
  /** Hide input slot labels/pills while keeping the handles for edge connections */
  hideSlotLabels?: boolean;
  /** Force auto-height instead of h-full (use for nodes whose content changes dynamically) */
  autoHeight?: boolean;
}


export function BaseNode({
  type,
  selected,
  label,
  icon,
  subtitle,
  children,
  hasTarget = true,
  hasSource = true,
  previewUrl,
  previewType = 'image',
  isConfigured,
  targetHandles,
  nodeId,
  inputSlots,
  content,
  onPlay,
  onRunDownstream,
  isRunning,
  outputBadges,
  defaultWidth = 420,
  previewSize = 'small',
  isCollapsed,
  onToggleCollapse,
  outputSlots,
  modelSelector,
  tokenBadge,
  resizable = true,
  hideSlotLabels = false,
  autoHeight = false,
}: BaseNodeProps) {
  const colors = NODE_COLORS[type];
  const hasPreview = !!previewUrl;

  // Slot connections (pills)
  const slotConnections = useSlotConnections(nodeId || '', inputSlots);
  const hasInputSlots = inputSlots && inputSlots.length > 0;

  // Custom label state
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [labelDraft, setLabelDraft] = useState('');
  const labelInputRef = useRef<HTMLInputElement>(null);
  const customLabel = useWorkflowStore(
    (s) => nodeId ? s.nodes.find((n) => n.id === nodeId)?.data.customLabel : undefined,
  );
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);

  const handleStartEditLabel = useCallback(() => {
    setLabelDraft(customLabel || '');
    setIsEditingLabel(true);
    setTimeout(() => labelInputRef.current?.focus(), 0);
  }, [customLabel]);

  const handleSaveLabel = useCallback(() => {
    setIsEditingLabel(false);
    if (nodeId) {
      const trimmed = labelDraft.trim();
      updateNodeData(nodeId, { customLabel: trimmed || undefined });
    }
  }, [nodeId, labelDraft, updateNodeData]);

  const handleLabelKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveLabel();
    } else if (e.key === 'Escape') {
      setIsEditingLabel(false);
    }
  }, [handleSaveLabel]);

  // Execution status from store
  const nodeStatus = useWorkflowStore(
    (s) => nodeId ? s.execution?.nodeStates?.[nodeId]?.status : undefined,
  );
  const nodeError = useWorkflowStore(
    (s) => nodeId ? s.execution?.nodeStates?.[nodeId]?.error : undefined,
  );

  // Collapse state — read from store if nodeId provided and no explicit prop
  const storeCollapsed = useWorkflowStore(
    (s) => nodeId ? s.nodes.find((n) => n.id === nodeId)?.data.isCollapsed : undefined,
  );
  const toggleNodeCollapse = useWorkflowStore((s) => s.toggleNodeCollapse);
  const collapsed = isCollapsed ?? storeCollapsed ?? false;
  const handleToggleCollapse = onToggleCollapse ?? (nodeId ? () => toggleNodeCollapse(nodeId) : undefined);
  const hasCollapsibleContent = !!content || hasInputSlots || hasPreview;

  return (
    <>
      {/* Resizer — visible when selected, only for resizable nodes */}
      {resizable && (
        <NodeResizer
          isVisible={!!selected}
          minWidth={260}
          minHeight={72}
          lineClassName="!border-[#444]"
          handleClassName="!w-2.5 !h-2.5 !bg-[#9CA3AF] !border-2 !border-[#0f0f0f] !rounded-full"
        />
      )}

      {/* Input handle LABELS — above the dot, right-aligned to dot center */}
      {hasInputSlots && inputSlots!.map((slot, index) => {
        const totalSlots = inputSlots!.length;
        const topPercent = ((index + 1) / (totalSlots + 1)) * 100;
        const slotConns = slotConnections.get(slot.id) || [];
        const isConnected = slotConns.length > 0;
        const primaryType = (slot.accepts[0] || 'any') as NodeDataType;
        const labelColor = getHandleLabelColor(primaryType, isConnected);
        return (
          <div
            key={`label-${slot.id}`}
            className="absolute pointer-events-none text-right"
            style={{
              right: `calc(100% + 9px)`,
              top: `${topPercent}%`,
              transform: 'translateY(calc(-100% - 8px))',
            }}
          >
            <span
              className="text-[10px] font-semibold uppercase tracking-[0.03em] whitespace-nowrap"
              style={{ color: labelColor }}
            >
              {slot.label}
            </span>
          </div>
        );
      })}

      <div
        className={cn(
          'group relative rounded-xl transition-all w-full flex flex-col',
          type === 'panel' ? colors.bg : type === 'text_note' ? colors.bg : 'bg-[#1e1e22]',
          selected
            ? 'border border-solid border-[#555]'
            : 'border border-dashed border-[#333] hover:border-[#444]',
        )}
        style={{
          width: `${defaultWidth}px`,
          minHeight: collapsed ? undefined : '420px',
        }}
      >
        {/* Target handles (left) — dots only, labels rendered outside card */}
        {hasInputSlots ? (
          inputSlots!.map((slot, index) => {
            const totalSlots = inputSlots!.length;
            const topPercent = ((index + 1) / (totalSlots + 1)) * 100;
            const slotConns = slotConnections.get(slot.id) || [];
            const isConnected = slotConns.length > 0;
            const primaryType = (slot.accepts[0] || 'any') as NodeDataType;
            return (
              <Handle
                key={slot.id}
                type="target"
                position={Position.Left}
                id={slot.id}
                className={getSlotHandleClass(primaryType, isConnected, !slot.optional)}
                style={{ ...HANDLE_STYLE, ...getHandleColorStyle(primaryType, isConnected), top: `${topPercent}%` }}
              />
            );
          })
        ) : targetHandles ? (
          targetHandles.map((handle, index) => {
            const totalHandles = targetHandles.length;
            const topPercent = ((index + 1) / (totalHandles + 1)) * 100;
            return (
              <Handle
                key={handle.id}
                type="target"
                position={Position.Left}
                id={handle.id}
                className={HANDLE_CLASS}
                style={{ ...HANDLE_STYLE, top: `${topPercent}%` }}
              />
            );
          })
        ) : hasTarget ? (
          <Handle
            type="target"
            position={Position.Left}
            id="target"
            className={HANDLE_CLASS}
            style={HANDLE_STYLE}
          />
        ) : null}

        {/* Preview media — full aspect ratio, no max-height cap */}
        {!collapsed && hasPreview && (
          <div className="w-full overflow-hidden rounded-t-xl">
            {previewType === 'video' ? (
              <video
                src={`${previewUrl}#t=0.5`}
                muted
                playsInline
                preload="metadata"
                className="w-full h-auto object-contain"
              />
            ) : (
              <img
                src={previewUrl}
                alt=""
                loading="lazy"
                className="w-full h-auto object-contain"
              />
            )}
          </div>
        )}

        {/* Header — icon + label (uppercase, white) + "..." menu */}
        <div className={cn('flex items-center gap-2 px-3.5 py-2.5', hasPreview && 'pt-2.5')}>
          {/* Node icon — small, muted */}
          <div className="shrink-0 text-[#666]">
            <div className="[&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</div>
          </div>

          {/* Label — uppercase white */}
          <div className="flex flex-col min-w-0 flex-1">
            {isEditingLabel ? (
              <input
                ref={labelInputRef}
                value={labelDraft}
                onChange={(e) => setLabelDraft(e.target.value)}
                onBlur={handleSaveLabel}
                onKeyDown={handleLabelKeyDown}
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                className="text-[12px] font-semibold text-white uppercase tracking-[0.04em] truncate leading-tight bg-transparent border-b border-[#C15F3C] outline-none px-1 -mx-1"
                placeholder={label}
                maxLength={30}
              />
            ) : (
              <span
                onDoubleClick={(e) => {
                  if (nodeId) {
                    e.stopPropagation();
                    handleStartEditLabel();
                  }
                }}
                className={cn(
                  "text-[12px] font-semibold text-white uppercase tracking-[0.04em] truncate leading-tight",
                  nodeId && "cursor-text"
                )}
              >
                {customLabel || label}
              </span>
            )}
            {subtitle && (
              <span className="text-[10px] text-[#666] tracking-[-0.01em] truncate leading-tight">{subtitle}</span>
            )}
          </div>

          {/* "..." menu button */}
          {handleToggleCollapse && hasCollapsibleContent && (
            <button
              onClick={(e) => { e.stopPropagation(); handleToggleCollapse(); }}
              className="shrink-0 text-[#555] hover:text-[#aaa] transition-colors"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Inline error banner — shows when node execution failed */}
        {!collapsed && nodeStatus === 'failed' && nodeError && (
          <div className="mx-3 mb-1.5 mt-1 rounded-md bg-red-950/30 border border-red-800/40 px-2.5 py-2 flex items-start gap-2 overflow-hidden max-w-full">
            <AlertTriangle className="h-3.5 w-3.5 text-red-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-red-300 leading-snug overflow-hidden text-ellipsis min-w-0 flex-1" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{nodeError}</p>
          </div>
        )}

        {/* Inner content area — dark rounded rectangle */}
        {!collapsed ? (
          <div className="mx-3 mb-3 mt-1 flex-1 rounded-xl bg-[#151517] border border-[#2a2a2e] overflow-hidden min-h-[220px]">
            {content ? (
              <div className="p-3 h-full overflow-y-auto nodrag nowheel nopan">
                {content}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Extra content overlay */}
        {!collapsed && children}

        {/* Footer bar — model chip + Run button — always at BOTTOM */}
        {!collapsed && (modelSelector || onPlay || onRunDownstream) && (
          <div className="border-t border-white/[0.08] px-3 py-1.5 flex items-center justify-between gap-2 bg-transparent rounded-b-2xl">
            {/* Left side: model selector + token indicator */}
            <div className="flex items-center gap-1.5 min-w-0">
              {modelSelector}
              {tokenBadge}
            </div>

            {/* Right side: downstream + Run */}
            <div className="flex items-center gap-1 shrink-0">
              {onRunDownstream && (
                <button
                  onClick={(e) => { e.stopPropagation(); onRunDownstream(); }}
                  disabled={isRunning}
                  className="w-5 h-5 rounded-md flex items-center justify-center text-[#666] hover:text-[#aaa] hover:bg-[#2a2a2a] transition-colors disabled:opacity-50"
                  title="Run from here downstream"
                >
                  <ChevronsRight className="h-3 w-3" />
                </button>
              )}
              {onPlay && (
                <button
                  onClick={(e) => { e.stopPropagation(); onPlay(); }}
                  disabled={isRunning}
                  className={cn(
                    'h-6 rounded-lg flex items-center justify-center gap-1 px-2.5 text-[10px] font-medium tracking-[-0.01em] transition-all disabled:opacity-50',
                    isRunning
                      ? 'bg-[#2a2a2a] text-[#888]'
                      : 'bg-[#C15F3C] text-white hover:bg-[#A8512F] shadow-none',
                  )}
                  title="Run this node"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                      <span>Running</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-2.5 w-2.5 fill-current" />
                      <span>Run</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Source handle(s) (right) — hollow circles, no labels */}
        {outputSlots && outputSlots.length > 0 ? (
          outputSlots.map((slot, index) => {
            const totalSlots = outputSlots.length;
            const topPercent = ((index + 1) / (totalSlots + 1)) * 100;
            return (
              <Handle
                key={slot.id}
                type="source"
                position={Position.Right}
                id={slot.id}
                className={HANDLE_CLASS}
                style={{ ...HANDLE_STYLE, top: `${topPercent}%` }}
              />
            );
          })
        ) : hasSource ? (
          <Handle
            type="source"
            position={Position.Right}
            id="circle-handle"
            className={HANDLE_CLASS}
            style={HANDLE_STYLE}
          />
        ) : null}
      </div>

      {/* Execution status badge — outside overflow-hidden container so it's not clipped */}
      {nodeStatus && nodeStatus !== 'pending' && (
        <div
          className={cn(
            'absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center shadow-sm border-2 border-[#0f0f0f] z-20',
            nodeStatus === 'completed' && 'bg-emerald-500',
            nodeStatus === 'failed' && 'bg-red-500',
            (nodeStatus === 'running' || nodeStatus === 'polling') && 'bg-[#C15F3C]',
            nodeStatus === 'retrying' && 'bg-amber-500',
            nodeStatus === 'skipped' && 'bg-[#9CA3AF]',
          )}
        >
          {nodeStatus === 'completed' && <Check className="h-3 w-3 text-white" />}
          {nodeStatus === 'failed' && <X className="h-3 w-3 text-white" />}
          {(nodeStatus === 'running' || nodeStatus === 'polling') && (
            <Loader2 className="h-3 w-3 text-white animate-spin" />
          )}
          {nodeStatus === 'retrying' && <RotateCw className="h-3 w-3 text-white animate-spin" />}
          {nodeStatus === 'skipped' && <SkipForward className="h-3 w-3 text-white" />}
        </div>
      )}

      {/* Output badges — positioned BELOW the node */}
      {outputBadges && (
        <div className="absolute -bottom-7 left-2 flex gap-1.5 z-10">
          {outputBadges}
        </div>
      )}
    </>
  );
}
