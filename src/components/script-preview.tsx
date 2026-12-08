'use client';

import { useState } from 'react';
import {
  Copy,
  Check,
  Clock,
  FileText,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Brain,
  Edit,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  ScriptValidatorDisplay,
  ScriptValidatorCompact,
  type ValidationScores,
} from './script-validator-display';

// ============================================================================
// Types
// ============================================================================

export interface ScriptSection {
  label: string;
  content: string;
  timing?: string;
}

export interface GeneratedScript {
  id: string;
  hook: string;
  body: string;
  close: string;
  fullScript: string;
  wordCount: number;
  estimatedDuration: number; // in seconds
  scriptType: string;
  lifeForces?: string[];
  tone?: string;
  validationScores?: ValidationScores;
  psychologyNotes?: string[];
}

interface ScriptPreviewProps {
  script: GeneratedScript;
  onCopy?: () => void;
  onEdit?: () => void;
  onIterate?: (action: string) => void;
  showValidation?: boolean;
  showPsychology?: boolean;
  editable?: boolean;
  className?: string;
}

// ============================================================================
// Helper Functions
// ============================================================================

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// ============================================================================
// Section Component
// ============================================================================

function ScriptSectionDisplay({
  label,
  content,
  timing,
  labelColor,
}: {
  label: string;
  content: string;
  timing?: string;
  labelColor: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span
          className={cn(
            'text-xs font-semibold uppercase tracking-wider',
            labelColor
          )}
        >
          {label}
        </span>
        {timing && (
          <span className="text-[10px] text-[#ABABAB] flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {timing}
          </span>
        )}
      </div>
      <p className="text-sm text-[#1A1A1A] leading-relaxed whitespace-pre-wrap">
        {content}
      </p>
    </div>
  );
}

// ============================================================================
// Component
// ============================================================================

export function ScriptPreview({
  script,
  onCopy,
  onEdit,
  onIterate,
  showValidation = true,
  showPsychology = true,
  editable = false,
  className,
}: ScriptPreviewProps) {
  const [copied, setCopied] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(script.fullScript);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onCopy?.();
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <div className={cn('bg-white rounded-xl border border-[#EBEBEB]', className)}>
      {/* Header */}
      <div className="p-4 border-b border-[#EBEBEB]">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm font-medium text-[#1A1A1A] capitalize">
                {script.scriptType.replace(/_/g, ' ')}
              </span>
              {script.tone && (
                <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-800 rounded-full">
                  {script.tone}
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 text-xs text-[#6B6B6B]">
              <span className="flex items-center gap-1">
                <FileText className="h-3.5 w-3.5" />
                {script.wordCount} words
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                ~{formatDuration(script.estimatedDuration)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editable && onEdit && (
              <button
                onClick={onEdit}
                className="p-2 text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-lg transition-all"
                title="Edit script"
              >
                <Edit className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-lg transition-all"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-green-600" />
                  <span className="text-green-600">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>

        {/* Compact Validation Score */}
        {showValidation && script.validationScores && (
          <div className="mt-3">
            <ScriptValidatorCompact scores={script.validationScores} />
          </div>
        )}
      </div>

      {/* Script Content */}
      <div className="p-4 space-y-6">
        <ScriptSectionDisplay
          label="Hook"
          content={script.hook}
          timing="0-5s"
          labelColor="text-red-600"
        />
        <ScriptSectionDisplay
          label="Body"
          content={script.body}
          timing="5-45s"
          labelColor="text-blue-600"
        />
        <ScriptSectionDisplay
          label="Close"
          content={script.close}
          timing="45-60s"
          labelColor="text-green-600"
        />
      </div>

      {/* Expandable Sections */}
      <div className="border-t border-[#EBEBEB]">
        {/* Full Script */}
        <button
          onClick={() =>
            setExpandedSection(expandedSection === 'full' ? null : 'full')
          }
          className="w-full px-4 py-3 flex items-center justify-between hover:bg-[#FAFAFA] transition-all"
        >
          <span className="text-sm font-medium text-[#6B6B6B]">
            View Full Script
          </span>
          {expandedSection === 'full' ? (
            <ChevronUp className="h-4 w-4 text-[#ABABAB]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#ABABAB]" />
          )}
        </button>
        {expandedSection === 'full' && (
          <div className="px-4 pb-4">
            <div className="p-4 bg-[#F8F8F7] rounded-lg">
              <p className="text-sm text-[#1A1A1A] leading-relaxed whitespace-pre-wrap">
                {script.fullScript}
              </p>
            </div>
          </div>
        )}

        {/* Validation Details */}
        {showValidation && script.validationScores && (
          <>
            <button
              onClick={() =>
                setExpandedSection(
                  expandedSection === 'validation' ? null : 'validation'
                )
              }
              className="w-full px-4 py-3 flex items-center justify-between border-t border-[#EBEBEB] hover:bg-[#FAFAFA] transition-all"
            >
              <span className="text-sm font-medium text-[#6B6B6B] flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Validation Details
              </span>
              {expandedSection === 'validation' ? (
                <ChevronUp className="h-4 w-4 text-[#ABABAB]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#ABABAB]" />
              )}
            </button>
            {expandedSection === 'validation' && (
              <div className="px-4 pb-4">
                <ScriptValidatorDisplay scores={script.validationScores} />
              </div>
            )}
          </>
        )}

        {/* Psychology Notes */}
        {showPsychology && script.psychologyNotes && script.psychologyNotes.length > 0 && (
          <>
            <button
              onClick={() =>
                setExpandedSection(
                  expandedSection === 'psychology' ? null : 'psychology'
                )
              }
              className="w-full px-4 py-3 flex items-center justify-between border-t border-[#EBEBEB] hover:bg-[#FAFAFA] transition-all"
            >
              <span className="text-sm font-medium text-[#6B6B6B] flex items-center gap-2">
                <Brain className="h-4 w-4" />
                Psychology Notes
              </span>
              {expandedSection === 'psychology' ? (
                <ChevronUp className="h-4 w-4 text-[#ABABAB]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#ABABAB]" />
              )}
            </button>
            {expandedSection === 'psychology' && (
              <div className="px-4 pb-4">
                <div className="space-y-2">
                  {script.psychologyNotes.map((note, i) => (
                    <div
                      key={i}
                      className="p-3 bg-gray-50 rounded-lg text-sm text-gray-800"
                    >
                      {note}
                    </div>
                  ))}
                </div>
                {script.lifeForces && script.lifeForces.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="text-xs text-[#6B6B6B]">
                      Life Forces Used:
                    </span>
                    {script.lifeForces.map((lf, i) => (
                      <span
                        key={i}
                        className="text-xs px-2 py-0.5 bg-[#F8F8F7] rounded-full text-[#6B6B6B] capitalize"
                      >
                        {lf.replace(/_/g, ' ')}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Iteration Actions */}
      {onIterate && (
        <div className="p-4 border-t border-[#EBEBEB] bg-[#FAFAFA]">
          <p className="text-xs text-[#6B6B6B] mb-3">Iterate on this script:</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onIterate('adjust_tone')}
              className="px-3 py-1.5 text-xs font-medium text-[#6B6B6B] bg-white border border-[#EBEBEB] rounded-lg hover:border-[#1A1A1A] hover:text-[#1A1A1A] transition-all"
            >
              Adjust Tone
            </button>
            <button
              onClick={() => onIterate('new_hook')}
              className="px-3 py-1.5 text-xs font-medium text-[#6B6B6B] bg-white border border-[#EBEBEB] rounded-lg hover:border-[#1A1A1A] hover:text-[#1A1A1A] transition-all"
            >
              Different Hook
            </button>
            <button
              onClick={() => onIterate('new_type')}
              className="px-3 py-1.5 text-xs font-medium text-[#6B6B6B] bg-white border border-[#EBEBEB] rounded-lg hover:border-[#1A1A1A] hover:text-[#1A1A1A] transition-all"
            >
              Different Type
            </button>
            <button
              onClick={() => onIterate('punch_up')}
              className="px-3 py-1.5 text-xs font-medium text-[#6B6B6B] bg-white border border-[#EBEBEB] rounded-lg hover:border-[#1A1A1A] hover:text-[#1A1A1A] transition-all"
            >
              Punch Up Mental Movies
            </button>
            <button
              onClick={() => onIterate('regenerate')}
              className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-50 border border-gray-300 rounded-lg hover:bg-gray-100 transition-all"
            >
              Regenerate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Script Preview List (for multiple scripts)
// ============================================================================

export function ScriptPreviewList({
  scripts,
  onSelectScript,
  selectedScriptId,
  className,
}: {
  scripts: GeneratedScript[];
  onSelectScript?: (script: GeneratedScript) => void;
  selectedScriptId?: string;
  className?: string;
}) {
  return (
    <div className={cn('space-y-3', className)}>
      {scripts.map((script) => (
        <button
          key={script.id}
          onClick={() => onSelectScript?.(script)}
          className={cn(
            'w-full p-4 rounded-xl border-2 text-left transition-all',
            selectedScriptId === script.id
              ? 'border-[#1A1A1A] bg-[#F8F8F7]'
              : 'border-[#EBEBEB] hover:border-[#DCDCDC]'
          )}
        >
          <div className="flex items-start justify-between mb-2">
            <span className="text-sm font-medium text-[#1A1A1A] capitalize">
              {script.scriptType.replace(/_/g, ' ')}
            </span>
            {script.validationScores && (
              <ScriptValidatorCompact scores={script.validationScores} />
            )}
          </div>
          <p className="text-sm text-[#6B6B6B] line-clamp-2">{script.hook}</p>
          <div className="flex items-center gap-4 mt-2 text-xs text-[#ABABAB]">
            <span>{script.wordCount} words</span>
            <span>~{formatDuration(script.estimatedDuration)}</span>
          </div>
        </button>
      ))}
    </div>
  );
}

export default ScriptPreview;
