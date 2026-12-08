'use client';

import { DragEvent, useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  ImagePlus,
  MessageSquare,
  Sparkles,
  Video,
  Mic,
  AudioLines,
  Download,
  Save,
  Loader2,
  ArrowLeft,
  Copy,
  ClipboardPaste,
  X,
  Zap,
  FileText,
  Layers,
  Film,
  Clapperboard,
  UserRound,
  LayoutTemplate,
  Maximize2,
  ScanFace,
  Link,
  StickyNote,
  RefreshCw,
  UserCheck,
  MessagesSquare,
  PlayCircle,
  ChevronDown,
  Globe,
  FileUp,
  Group,
  History,
  Square,
  Repeat,
  GitBranch,
  Share2,
  Bot,
  Palette,
  Undo2,
  Redo2,
  ScanSearch,
  Variable,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useShallow } from 'zustand/react/shallow';
import { useWorkflowStore } from '@/lib/workflows/store';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import type { WorkflowNodeType, ContentReferenceNodeConfig, RunnerNodeConfig } from '@/lib/workflows/types';
import { executeWorkflow, abortableSleep } from '@/lib/workflows/executor';
import { validateDAG } from '@/lib/workflows/dag';
import { saveWorkflowRun } from '@/lib/supabase/workflows';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { WorkflowTemplatesDialog } from './workflow-templates-dialog';
import { WorkflowRunHistory } from './workflow-run-history';
import { WorkflowVersionHistory } from './workflow-version-history';
import { WorkflowShareDialog } from './workflow-share-dialog';
import { WorkflowInputsDialog } from './workflow-inputs-dialog';
import { DeconstructVideoDialog } from './deconstruct-video-dialog';
import { autoLayout } from '@/lib/workflows/auto-layout';

const ICON_MAP: Record<string, LucideIcon> = {
  Play,
  ImagePlus,
  MessageSquare,
  Sparkles,
  Video,
  Mic,
  AudioLines,
  Download,
  FileText,
  Layers,
  Film,
  Clapperboard,
  UserRound,
  Maximize2,
  ScanFace,
  Link,
  StickyNote,
  Copy: Copy,
  RefreshCw,
  UserCheck,
  Zap,
  MessagesSquare,
  Globe,
  FileUp,
  Group,
  Repeat,
  Bot,
  Palette,
  ScanSearch,
};

// Short display-name overrides for toolbar items (AI Flow Chat style)
const TOOLBAR_ALIASES: Partial<Record<WorkflowNodeType, string>> = {
  runner: 'Play',
  panel: 'Group',
  text_note: 'Text',
  llm: 'Prompt',
  image_generation: 'Image',
  video_generation: 'Video',
  audio_generation: 'Audio',
  chat: 'Chat',
  media: 'Media',
  export: 'Export',
};

// Primary visible items per category
const PALETTE_MAIN: { label: string; types: WorkflowNodeType[] }[] = [
  {
    label: 'STRUCTURE',
    types: ['runner', 'panel', 'text_note'],
  },
  {
    label: 'AI GENERATORS',
    types: ['llm', 'image_generation', 'video_generation', 'audio_generation', 'chat'],
  },
  {
    label: 'DATA & OUTPUT',
    types: ['media', 'export'],
  },
];

// Overflow items in "More" dropdown under AI GENERATORS
const MORE_GENERATORS: WorkflowNodeType[] = [
  'script_generator', 'smart_ads_generator', 'influencer',
  'video_remake', 'influencer_swap', 'image_deconstruction',
];

// Overflow items in "Processing" dropdown
const PROCESSING_NODES: WorkflowNodeType[] = [
  'lipsync', 'face_swap',
  'upscaler', 'video_clone',
];

// Web scraper sub-options for content_reference
const WEB_OPTIONS: { label: string; platform: string; icon: LucideIcon }[] = [
  { label: 'YouTube', platform: 'youtube', icon: Video },
  { label: 'TikTok', platform: 'tiktok', icon: Film },
  { label: 'Instagram', platform: 'instagram', icon: ImagePlus },
  { label: 'Web Page', platform: 'web', icon: Globe },
];

interface WorkflowToolbarProps {
  position?: 'top' | 'bottom';
}

export function WorkflowToolbar({ position = 'top' }: WorkflowToolbarProps) {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const router = useRouter();
  const {
    workflowName,
    isDirty,
    isSaving,
    nodes,
    edges,
    isExecuting,
    execution,
    canUndo,
    canRedo,
  } = useWorkflowStore(useShallow((s) => ({
    workflowName: s.workflowName,
    isDirty: s.isDirty,
    isSaving: s.isSaving,
    nodes: s.nodes,
    edges: s.edges,
    isExecuting: s.isExecuting,
    execution: s.execution,
    canUndo: s.past.length > 0,
    canRedo: s.future.length > 0,
  })));
  const setWorkflowName = useWorkflowStore((s) => s.setWorkflowName);
  const saveCurrentWorkflow = useWorkflowStore((s) => s.saveCurrentWorkflow);
  const importFromJSON = useWorkflowStore((s) => s.importFromJSON);
  const exportToJSON = useWorkflowStore((s) => s.exportToJSON);
  const addNode = useWorkflowStore((s) => s.addNode);
  const cancelExecution = useWorkflowStore((s) => s.cancelExecution);
  const undo = useWorkflowStore((s) => s.undo);
  const redo = useWorkflowStore((s) => s.redo);

  const [isEditingName, setIsEditingName] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [showTemplatesDialog, setShowTemplatesDialog] = useState(false);
  const [showDeconstructDialog, setShowDeconstructDialog] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showInputs, setShowInputs] = useState(false);
  const [importJSON, setImportJSON] = useState('');

  // Bottom bar dropdown states (must be declared before any conditional returns — Rules of Hooks)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        dropdownRef.current && !dropdownRef.current.contains(target) &&
        portalRef.current && !portalRef.current.contains(target)
      ) {
        setOpenDropdown(null);
      }
    };
    if (openDropdown) {
      document.addEventListener('mousedown', handleClick);
      return () => document.removeEventListener('mousedown', handleClick);
    }
  }, [openDropdown]);

  const toggleDropdown = useCallback((id: string, e: React.MouseEvent) => {
    if (openDropdown === id) {
      setOpenDropdown(null);
      return;
    }
    const btn = e.currentTarget as HTMLElement;
    const rect = btn.getBoundingClientRect();
    setDropdownPos({ x: rect.left + rect.width / 2, y: rect.top });
    setOpenDropdown(id);
  }, [openDropdown]);

  // ── Warn before closing tab with unsaved changes ──
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (useWorkflowStore.getState().isDirty) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  // ── Auto-save when dirty (5s delay, runs even during execution) ──
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (isDirty && user && !isSaving) {
      autoSaveTimer.current = setTimeout(async () => {
        const id = await saveCurrentWorkflow(user.id, workspaceId || undefined);
        if (id && window.location.pathname === '/workflows/new') {
          window.history.replaceState(null, '', `/workflows/${id}`);
        }
      }, 5_000);
      return () => { if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current); };
    }
  }, [isDirty, user, isSaving, saveCurrentWorkflow, workspaceId]);

  const handleRun = async () => {
    if (nodes.length === 0) {
      toast.error('Add some nodes before running');
      return;
    }

    // Validate DAG before execution
    const dagResult = validateDAG(nodes, edges);
    if (!dagResult.valid) {
      for (const err of dagResult.errors) toast.error(err);
      return;
    }
    for (const warn of dagResult.warnings) toast.warning(warn);

    // Read Runner node config to determine continuous mode
    const runnerNode = nodes.find((n) => n.data.type === 'runner');
    const runnerConfig = runnerNode?.data.config as RunnerNodeConfig | undefined;
    const isContinuous = runnerConfig?.mode === 'continuous';
    const totalIterations = isContinuous ? (runnerConfig?.maxIterations || 1) : 1;
    const delaySeconds = runnerConfig?.delayBetweenRuns ?? 5;
    const stopOnFailure = !(runnerConfig?.retryOnFailure ?? false);

    // Create AbortController to allow cancellation of polling loops
    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    let completedIterations = 0;

    try {
      for (let iteration = 1; iteration <= totalIterations; iteration++) {
        if (signal.aborted) break;

        // Re-read fresh nodes from store (critical for dedup URLs to carry across iterations)
        const freshNodes = useWorkflowStore.getState().nodes;

        // Reset all node states to pending for this iteration
        const initNodeStates: Record<string, { nodeId: string; status: string }> = {};
        for (const n of freshNodes) {
          initNodeStates[n.id] = { nodeId: n.id, status: 'pending' };
        }
        useWorkflowStore.setState({
          isExecuting: true,
          execution: {
            id: `exec-${Date.now()}`,
            workflowId: '',
            userId: '',
            status: 'running',
            nodeStates: initNodeStates as any,
            iteration,
            startedAt: new Date().toISOString(),
          },
        });

        if (isContinuous) {
          toast.info(`Iteration ${iteration}/${totalIterations}...`);
        } else {
          toast.info('Running workflow...');
        }

        const result = await executeWorkflow(freshNodes, edges, (nodeId, status, output, error) => {
          // Stop updating UI if execution was cancelled
          if (!useWorkflowStore.getState().isExecuting) return;
          const currentExecution = useWorkflowStore.getState().execution;
          if (currentExecution) {
            const updatedStates = { ...currentExecution.nodeStates };
            updatedStates[nodeId] = {
              nodeId,
              status,
              ...(output && { output }),
              ...(error && { error }),
            };
            useWorkflowStore.setState({
              execution: { ...currentExecution, nodeStates: updatedStates },
            });
          }

          if (status === 'running') {
            const stepDetail = output?.step ? ` — ${output.step}` : '';
            toast.loading(`Running: ${freshNodes.find((n) => n.id === nodeId)?.data.label}${stepDetail}...`, { id: nodeId });
          } else if (status === 'polling') {
            toast.loading(`Waiting for image: ${freshNodes.find((n) => n.id === nodeId)?.data.label}...`, { id: nodeId });
          } else if (status === 'retrying') {
            toast.loading(`Retrying: ${freshNodes.find((n) => n.id === nodeId)?.data.label}...`, { id: nodeId });
          } else if (status === 'skipped') {
            toast.warning(`Skipped: ${freshNodes.find((n) => n.id === nodeId)?.data.label} (upstream failed)`, { id: nodeId });
          } else if (status === 'completed') {
            toast.success(`Done: ${freshNodes.find((n) => n.id === nodeId)?.data.label}`, { id: nodeId });
            // Persist used source URLs for Identity Swap dedup across runs
            if (output && Array.isArray(output._usedSourceUrls)) {
              const node = freshNodes.find((n) => n.id === nodeId);
              if (node?.data.type === 'influencer_swap') {
                const cfg = node.data.config as { previouslyUsedUrls?: string[] };
                const prev = cfg.previouslyUsedUrls || [];
                const updated = [...new Set([...prev, ...(output._usedSourceUrls as string[])])];
                useWorkflowStore.getState().updateNodeConfig(nodeId, { previouslyUsedUrls: updated });
              }
            }
          } else if (status === 'failed') {
            toast.error(`Failed: ${freshNodes.find((n) => n.id === nodeId)?.data.label}: ${error}`, { id: nodeId });
          }
        }, { workflowName, userId: user?.id }, signal);

        // Update execution state with result
        useWorkflowStore.setState({ execution: result });

        // Auto-save execution history per iteration (fire-and-forget)
        const workflowId = useWorkflowStore.getState().workflowId;
        if (workflowId && user?.id) {
          const nodeLabels: Record<string, { label: string; type: string }> = {};
          for (const n of freshNodes) {
            nodeLabels[n.id] = { label: n.data.label || n.data.type, type: n.data.type };
          }
          saveWorkflowRun(result, workflowId, user.id, nodeLabels).then((runId) => {
            if (runId) console.log(`[Workflow] Iteration ${iteration} saved:`, runId);
          }).catch((err) => {
            console.error(`[Workflow] Failed to save iteration ${iteration}:`, err);
          });
        }

        if (result.status === 'completed') {
          completedIterations++;
        } else if (result.status === 'failed' && stopOnFailure) {
          toast.error(`Iteration ${iteration} failed — stopping (retryOnFailure is off)`);
          break;
        }

        // Delay between iterations (skip after the last one)
        if (iteration < totalIterations && !signal.aborted) {
          try {
            await abortableSleep(delaySeconds * 1000, signal);
          } catch {
            // Aborted during sleep — exit cleanly
            break;
          }
        }
      }

      // Final summary
      const wasNotCancelled = useWorkflowStore.getState().isExecuting;
      useWorkflowStore.setState({ isExecuting: false, isDirty: true });

      if (wasNotCancelled) {
        if (isContinuous) {
          toast.success(`Completed ${completedIterations}/${totalIterations} iterations`);
        } else {
          const lastExec = useWorkflowStore.getState().execution;
          if (lastExec?.status === 'completed') {
            toast.success('Workflow completed successfully!');
          } else if (lastExec?.status === 'failed') {
            toast.error(`Workflow failed: ${lastExec.error}`);
          }
        }
      }

      // Immediately save after execution to prevent state loss
      if (user?.id) {
        saveCurrentWorkflow(user.id, workspaceId || undefined).catch((err) =>
          console.error('[Workflow] Post-execution save failed:', err),
        );
      }
    } catch (err) {
      // If aborted by user cancel, don't show error
      if (err instanceof DOMException && err.name === 'AbortError') {
        useWorkflowStore.setState({ isExecuting: false, isDirty: true });
        if (user?.id) saveCurrentWorkflow(user.id, workspaceId || undefined).catch(() => {});
        return;
      }
      useWorkflowStore.setState({ isExecuting: false, isDirty: true });
      toast.error(`Workflow error: ${err instanceof Error ? err.message : String(err)}`);
      // Save even on failure to preserve node outputs collected so far
      if (user?.id) saveCurrentWorkflow(user.id, workspaceId || undefined).catch(() => {});
    }
  };

  const handleSave = async () => {
    if (!user) return;
    const id = await saveCurrentWorkflow(user.id, workspaceId || undefined);
    if (id) {
      toast.success('Workflow saved');
      if (window.location.pathname === '/workflows/new') {
        window.history.replaceState(null, '', `/workflows/${id}`);
      }
    } else {
      toast.error('Failed to save workflow');
    }
  };

  const onDragStart = (event: DragEvent, nodeType: WorkflowNodeType) => {
    event.dataTransfer.setData('application/workflow-node', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  // ─── TOP BAR: name, save, actions, run ───
  if (position === 'top') {
    return (
      <>
        <div className="flex items-center gap-1.5 bg-[#1e1e1e] border border-[#333] rounded-2xl px-2.5 py-1.5" style={{ boxShadow: 'var(--shadow-card)' }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/workflows')}
            className="h-7 w-7 p-0 text-[#888] hover:text-white hover:bg-[#2a2a2a]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </Button>

          <div className="w-px h-4 bg-[#333]" />

          {isEditingName ? (
            <Input
              value={workflowName}
              onChange={(e) => setWorkflowName(e.target.value)}
              onBlur={() => setIsEditingName(false)}
              onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
              autoFocus
              className="h-6 w-36 bg-[#2a2a2a] border-[#444] text-[#e0e0e0] text-xs rounded-xl focus:border-[#C15F3C] focus:ring-[#C15F3C]/20"
            />
          ) : (
            <button
              onClick={() => setIsEditingName(true)}
              className="text-xs font-medium text-[#ccc] hover:text-white transition-colors truncate max-w-[140px]"
            >
              {workflowName}
            </button>
          )}

          {isDirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0" />}

          <div className="w-px h-4 bg-[#333]" />

          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="h-7 px-1.5 text-[#888] hover:text-white hover:bg-[#2a2a2a]"
                >
                  {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Save</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={undo}
                  disabled={!canUndo}
                  className="h-7 px-1.5 text-[#888] hover:text-white hover:bg-[#2a2a2a] disabled:opacity-30"
                >
                  <Undo2 className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Undo (⌘Z)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={redo}
                  disabled={!canRedo}
                  className="h-7 px-1.5 text-[#888] hover:text-white hover:bg-[#2a2a2a] disabled:opacity-30"
                >
                  <Redo2 className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Redo (⌘⇧Z)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const json = exportToJSON();
                    navigator.clipboard.writeText(json);
                    toast.success('Workflow JSON copied');
                  }}
                  className="h-7 px-1.5 text-[#888] hover:text-white hover:bg-[#2a2a2a]"
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Copy JSON</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowImportDialog(true)}
                  className="h-7 px-1.5 text-[#888] hover:text-white hover:bg-[#2a2a2a]"
                >
                  <ClipboardPaste className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Import JSON</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowTemplatesDialog(true)}
                  className="h-7 px-1.5 text-[#888] hover:text-white hover:bg-[#2a2a2a]"
                >
                  <LayoutTemplate className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Templates</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDeconstructDialog(true)}
                  className="h-7 px-1.5 text-[#888] hover:text-white hover:bg-[#2a2a2a]"
                >
                  <Film className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Video to Workflow</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const store = useWorkflowStore.getState();
                    store.pushHistory();
                    const { nodes, edges } = store;
                    const layoutNodes = nodes.map((n) => ({ id: n.id, type: (n.data as { type?: string }).type }));
                    const layoutEdges = edges.map((e) => ({ source: e.source, target: e.target }));
                    const positions = autoLayout(layoutNodes, layoutEdges);
                    const updatedNodes = nodes.map((n) => {
                      const pos = positions[n.id];
                      return pos ? { ...n, position: pos } : n;
                    });
                    useWorkflowStore.setState({ nodes: updatedNodes, isDirty: true, requestFitView: true });
                    toast.success('Workflow organized');
                  }}
                  className="h-7 px-1.5 text-[#888] hover:text-white hover:bg-[#2a2a2a]"
                >
                  <Layers className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Organize Layout</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setShowHistory(!showHistory); setShowVersions(false); }}
                  className={cn(
                    "h-7 px-1.5 text-[#6B7280] hover:text-[#e0e0e0] hover:bg-white/[0.08]",
                    showHistory && "text-white bg-[#2a2a2a]"
                  )}
                >
                  <History className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Run History</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setShowVersions(!showVersions); setShowHistory(false); }}
                  className={cn(
                    "h-7 px-1.5 text-[#6B7280] hover:text-[#e0e0e0] hover:bg-white/[0.08]",
                    showVersions && "text-white bg-[#2a2a2a]"
                  )}
                >
                  <GitBranch className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Versions</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowInputs(true)}
                  className="h-7 px-1.5 text-[#888] hover:text-white hover:bg-[#2a2a2a]"
                >
                  <Variable className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Workflow inputs</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowShare(true)}
                  className="h-7 px-1.5 text-[#888] hover:text-white hover:bg-[#2a2a2a]"
                >
                  <Share2 className="h-3 w-3" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px]">Share</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <div className="w-px h-4 bg-[#333]" />

          {isExecuting ? (
            <Button
              size="sm"
              onClick={() => {
                abortControllerRef.current?.abort();
                abortControllerRef.current = null;
                cancelExecution();
              }}
              className="h-7 px-3 bg-red-600 hover:bg-red-500 text-white text-[11px] font-medium rounded-md gap-1.5"
            >
              <Square className="h-3 w-3" />
              <span>Cancel</span>
            </Button>
          ) : (
            <>
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => useWorkflowStore.getState().executeChangedNodes()}
                      disabled={nodes.length === 0}
                      className="h-7 px-2.5 text-[#9ca3af] hover:text-white hover:bg-[#2a2a2a] text-[11px] font-medium rounded-md gap-1.5 disabled:opacity-40"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Run Changed</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-[10px]">
                    Run only nodes edited since their last output, plus everything downstream
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <Button
                size="sm"
                onClick={handleRun}
                disabled={nodes.length === 0}
                className="h-7 px-3 bg-green-600 hover:bg-green-500 text-white text-[11px] font-medium rounded-md gap-1.5 disabled:opacity-40"
              >
                <PlayCircle className="h-3 w-3" />
                <span>Run All</span>
              </Button>
            </>
          )}
        </div>

        {showImportDialog && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-[#1e1e1e] border border-[#333] rounded-2xl p-4 w-[500px] max-h-[80vh] flex flex-col gap-3" style={{ boxShadow: 'var(--shadow-card)' }}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-[#e0e0e0]">Import Workflow JSON</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setShowImportDialog(false); setImportJSON(''); }}
                  className="h-7 w-7 p-0 text-[#888] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <Textarea
                value={importJSON}
                onChange={(e) => setImportJSON(e.target.value)}
                placeholder={'Paste your workflow JSON here...\n{"nodes": [...], "edges": [...]}'}
                className="bg-[#2a2a2a] border-[#444] text-[#e0e0e0] min-h-[300px] text-xs font-mono rounded-xl focus:border-[#C15F3C] focus:ring-[#C15F3C]/20"
                rows={15}
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setShowImportDialog(false); setImportJSON(''); }}
                  className="text-[#888] hover:text-white"
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    const success = importFromJSON(importJSON);
                    if (success) {
                      toast.success('Workflow imported successfully');
                      setShowImportDialog(false);
                      setImportJSON('');
                    } else {
                      toast.error('Failed to import workflow. Check your JSON format.');
                    }
                  }}
                  disabled={!importJSON.trim()}
                  className="bg-[#e0e0e0] text-[#1a1a1a] hover:bg-white rounded-xl"
                >
                  Import
                </Button>
              </div>
            </div>
          </div>
        )}

        <WorkflowTemplatesDialog
          open={showTemplatesDialog}
          onOpenChange={setShowTemplatesDialog}
          onTemplateLoaded={async () => {
            if (!user) return;
            await new Promise((r) => setTimeout(r, 100));
            const id = await saveCurrentWorkflow(user.id, workspaceId || undefined);
            if (id && window.location.pathname === '/workflows/new') {
              window.history.replaceState(null, '', `/workflows/${id}`);
            }
          }}
        />

        <DeconstructVideoDialog
          open={showDeconstructDialog}
          onOpenChange={setShowDeconstructDialog}
          onWorkflowLoaded={async () => {
            if (!user) return;
            await new Promise((r) => setTimeout(r, 100));
            const id = await saveCurrentWorkflow(user.id, workspaceId || undefined);
            if (id && window.location.pathname === '/workflows/new') {
              window.history.replaceState(null, '', `/workflows/${id}`);
            }
          }}
        />

        {showHistory && (
          <WorkflowRunHistory onClose={() => setShowHistory(false)} onRerun={handleRun} />
        )}

        {showVersions && (
          <WorkflowVersionHistory onClose={() => setShowVersions(false)} />
        )}

        {showShare && user && (
          <WorkflowShareDialog
            open={showShare}
            onClose={() => setShowShare(false)}
            currentUserId={user.id}
          />
        )}

        {showInputs && <WorkflowInputsDialog onClose={() => setShowInputs(false)} />}
      </>
    );
  }

  // ─── BOTTOM BAR: Categorized node palette — AI Flow Chat style ───
  const catalogMap = new Map(NODE_CATALOG.map((n) => [n.type, n]));

  const renderNodeButton = (nodeType: WorkflowNodeType) => {
    const node = catalogMap.get(nodeType);
    if (!node) return null;
    const Icon = ICON_MAP[node.icon] || Sparkles;
    const displayName = TOOLBAR_ALIASES[nodeType] || node.label;
    return (
      <button
        key={node.type}
        draggable
        onDragStart={(e) => onDragStart(e, node.type)}
        onClick={() => {
          const reactFlowEl = document.querySelector('.react-flow');
          const rect = reactFlowEl?.getBoundingClientRect();
          const x = rect ? rect.width / 2 : 400;
          const y = rect ? rect.height / 2 : 300;
          addNode(nodeType, { x, y });
          toast.success(`Added ${displayName} node`);
        }}
        className={cn(
          'flex items-center gap-1.5 rounded-xl px-2 py-1 text-[11px] font-medium',
          'bg-[#2a2a2a] text-[#999] border border-[#3a3a3a]',
          'hover:bg-[#333] hover:text-[#e0e0e0] hover:border-[#444]',
          'cursor-grab active:cursor-grabbing active:scale-95 transition-all',
        )}
      >
        <Icon className="h-3.5 w-3.5" />
        <span>{displayName}</span>
      </button>
    );
  };

  const renderDropdownButton = (id: string, label: string, DropdownIcon: LucideIcon) => (
    <button
      key={id}
      onClick={(e) => toggleDropdown(id, e)}
      className={cn(
        'flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-medium',
        'bg-[#2a2a2a] text-[#999] border border-[#3a3a3a]',
        'hover:bg-[#333] hover:text-[#e0e0e0] hover:border-[#444]',
        'transition-all relative',
        openDropdown === id && 'bg-[#333] border-[#444]',
      )}
    >
      <DropdownIcon className="h-3.5 w-3.5" />
      <span>{label}</span>
      <ChevronDown className="h-2.5 w-2.5 ml-0.5" />
    </button>
  );

  // ─── compact bottom bar with icon buttons + dropdowns ───
  const BOTTOM_CATEGORIES: { id: string; icon: LucideIcon; label: string; types: WorkflowNodeType[] }[] = [
    { id: 'gen', icon: Sparkles, label: 'AI Generators', types: ['llm', 'image_generation', 'video_generation', 'audio_generation', 'chat', 'script_generator', 'smart_ads_generator', 'influencer', 'video_remake', 'influencer_swap', 'image_deconstruction'] },
    { id: 'media', icon: ImagePlus, label: 'Media & Input', types: ['media', 'text_note', 'runner', 'panel'] },
    { id: 'web', icon: Globe, label: 'Content Sources', types: ['content_reference', 'youtube_scraper', 'tiktok_scraper', 'instagram_scraper', 'web_scraper'] },
    { id: 'proc', icon: Zap, label: 'Processing', types: ['lipsync', 'face_swap', 'upscaler', 'video_clone', 'assembly', 'audio_video_merge', 'voice_isolate', 'voice_clone', 'video_extend', 'mirage', 'text_splitter', 'color_grade'] },
    { id: 'out', icon: Download, label: 'Output', types: ['export', 'webhook'] },
  ];

  const addNodeAtCenter = useCallback((nodeType: WorkflowNodeType) => {
    const reactFlowEl = document.querySelector('.react-flow');
    const rect = reactFlowEl?.getBoundingClientRect();
    const x = rect ? rect.width / 2 : 400;
    const y = rect ? rect.height / 2 : 300;
    addNode(nodeType, { x, y });
    setOpenDropdown(null);
    const node = catalogMap.get(nodeType);
    toast.success(`Added ${node?.label || nodeType} node`);
  }, [addNode, catalogMap]);

  return (
    <div ref={dropdownRef} className="relative flex items-center gap-1 bg-[#1e1e1e]/95 backdrop-blur-sm border border-[#333] rounded-2xl px-2 py-1.5">
      {/* Category icon buttons */}
      {BOTTOM_CATEGORIES.map((cat) => (
        <button
          key={cat.id}
          onClick={(e) => toggleDropdown(cat.id, e)}
          className={cn(
            'w-9 h-9 rounded-xl flex items-center justify-center transition-all',
            openDropdown === cat.id
              ? 'bg-[#333] text-white'
              : 'text-[#777] hover:bg-[#2a2a2a] hover:text-white',
          )}
          title={cat.label}
        >
          <cat.icon className="h-4 w-4" />
        </button>
      ))}

      <div className="w-px h-5 bg-[#333] mx-1" />

      {/* RUN button */}
      <button
        onClick={handleRun}
        disabled={isExecuting}
        className={cn(
          'flex items-center gap-1.5 px-3 h-9 rounded-xl text-[11px] font-semibold transition-all',
          isExecuting
            ? 'bg-[#333] text-[#888]'
            : 'bg-[#C15F3C] text-white hover:bg-[#A8512F]',
        )}
      >
        {isExecuting ? (
          <>
            <Square className="h-3 w-3" />
            <span>STOP</span>
          </>
        ) : (
          <>
            <Play className="h-3 w-3 fill-current" />
            <span>RUN</span>
          </>
        )}
      </button>

      {/* Dropdown panels rendered via portal */}
      {openDropdown && typeof document !== 'undefined' && createPortal(
        <div
          ref={portalRef}
          className="fixed z-[9999]"
          style={{ left: dropdownPos.x, top: dropdownPos.y, transform: 'translate(-50%, -100%)' }}
        >
          <div className="mb-2 bg-[#1e1e1e] border border-[#333] rounded-2xl p-2 min-w-[200px]" style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
            {BOTTOM_CATEGORIES.filter((c) => c.id === openDropdown).map((cat) => (
              <div key={cat.id}>
                {cat.types.map((nodeType) => {
                  const node = catalogMap.get(nodeType);
                  if (!node) return null;
                  const Icon = ICON_MAP[node.icon] || Sparkles;
                  return (
                    <button
                      key={nodeType}
                      draggable
                      onDragStart={(e) => { onDragStart(e, nodeType); setOpenDropdown(null); }}
                      onClick={() => addNodeAtCenter(nodeType)}
                      className="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-[12px] text-[#bbb] hover:bg-[#2a2a2a] hover:text-white transition-colors cursor-grab"
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="font-medium">{node.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
