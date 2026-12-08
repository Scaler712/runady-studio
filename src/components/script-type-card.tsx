'use client';

import {
  BookOpen,
  Target,
  AlertCircle,
  Lightbulb,
  ArrowRightLeft,
  Tag,
  Check,
  Clock,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SCRIPT_TYPES, type ScriptTypeId } from '@/lib/copywriting-engine';

// ============================================================================
// Types
// ============================================================================

interface ScriptTypeCardProps {
  typeId: ScriptTypeId;
  isSelected: boolean;
  onSelect: () => void;
  disabled?: boolean;
  showDetails?: boolean;
  className?: string;
}

interface ScriptTypeGridProps {
  selectedTypes: ScriptTypeId[];
  onSelectionChange: (types: ScriptTypeId[]) => void;
  multiSelect?: boolean;
  maxSelections?: number;
  className?: string;
}

// ============================================================================
// Icon Map
// ============================================================================

const ICON_MAP: Record<string, React.ElementType> = {
  affirmation_vision: Sparkles,
  problem_solution: Target,
  quiet_truth: BookOpen,
  pattern_interrupt: AlertCircle,
  story_based: BookOpen,
  soft_bridge: Lightbulb,
  testimonial_bridge: ArrowRightLeft,
  direct_ask: Tag,
};

// ============================================================================
// Conversion Level Badge
// ============================================================================

function ConversionBadge({ level }: { level?: 1 | 2 | 3 }) {
  if (!level) return null;

  const config = {
    1: { label: 'Soft Sell', color: 'bg-green-100 text-green-700' },
    2: { label: 'Medium', color: 'bg-yellow-100 text-yellow-700' },
    3: { label: 'Direct', color: 'bg-orange-100 text-orange-700' },
  };

  const { label, color } = config[level];

  return (
    <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-medium', color)}>
      {label}
    </span>
  );
}

// ============================================================================
// Script Type Card
// ============================================================================

export function ScriptTypeCard({
  typeId,
  isSelected,
  onSelect,
  disabled = false,
  showDetails = false,
  className,
}: ScriptTypeCardProps) {
  const config = SCRIPT_TYPES[typeId];
  if (!config) return null;

  const Icon = ICON_MAP[typeId] || BookOpen;
  const conversionLevel = 'conversionLevel' in config ? config.conversionLevel : undefined;
  const isConversionType = conversionLevel !== undefined;

  return (
    <button
      onClick={onSelect}
      disabled={disabled}
      className={cn(
        'relative p-4 rounded-xl border-2 text-left transition-all w-full',
        isSelected
          ? 'border-[#1A1A1A] bg-[#F8F8F7] shadow-sm'
          : disabled
            ? 'border-[#EBEBEB] bg-[#F8F8F7] opacity-50 cursor-not-allowed'
            : 'border-[#EBEBEB] hover:border-[#DCDCDC] hover:bg-[#FAFAFA]',
        className
      )}
    >
      {/* Selected Check */}
      {isSelected && (
        <div className="absolute -top-2 -right-2 w-5 h-5 bg-[#1A1A1A] rounded-full flex items-center justify-center">
          <Check className="h-3 w-3 text-white" />
        </div>
      )}

      {/* Header */}
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
            isSelected
              ? 'bg-[#1A1A1A] text-white'
              : isConversionType
                ? 'bg-orange-100 text-orange-600'
                : 'bg-gray-100 text-gray-700'
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4
              className={cn(
                'font-medium',
                isSelected ? 'text-[#1A1A1A]' : 'text-[#333]'
              )}
            >
              {config.name}
            </h4>
            <ConversionBadge level={conversionLevel as 1 | 2 | 3 | undefined} />
          </div>
          <p className="text-xs text-[#6B6B6B] mt-1 line-clamp-2">
            {config.description}
          </p>
        </div>
      </div>

      {/* Details */}
      {showDetails && (
        <div className="mt-4 pt-3 border-t border-[#EBEBEB] space-y-3">
          {/* Best For */}
          <div>
            <p className="text-[10px] font-medium text-[#ABABAB] uppercase tracking-wide mb-1.5">
              Best For
            </p>
            <div className="flex flex-wrap gap-1">
              {config.bestFor.map((tag, i) => (
                <span
                  key={i}
                  className="text-[10px] px-2 py-0.5 bg-[#F8F8F7] rounded-full text-[#6B6B6B] border border-[#EBEBEB]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Duration */}
          <div className="flex items-center gap-1.5 text-xs text-[#6B6B6B]">
            <Clock className="h-3.5 w-3.5" />
            <span>{config.length}</span>
          </div>

          {/* Emotion Flow */}
          <div className="flex items-center gap-1.5 text-xs text-[#6B6B6B]">
            <Sparkles className="h-3.5 w-3.5" />
            <span className="italic">{config.emotionFlow}</span>
          </div>
        </div>
      )}

      {/* Quick Info Footer (when not showing details) */}
      {!showDetails && (
        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] text-[#ABABAB]">
            <Clock className="h-3 w-3" />
            <span>{config.length}</span>
          </div>
          <div className="flex gap-1">
            {config.bestFor.slice(0, 2).map((tag, i) => (
              <span
                key={i}
                className="text-[10px] px-1.5 py-0.5 bg-[#F8F8F7] rounded text-[#ABABAB]"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}
    </button>
  );
}

// ============================================================================
// Script Type Grid
// ============================================================================

export function ScriptTypeGrid({
  selectedTypes,
  onSelectionChange,
  multiSelect = false,
  maxSelections = 3,
  className,
}: ScriptTypeGridProps) {
  const scriptTypeIds = Object.keys(SCRIPT_TYPES) as ScriptTypeId[];

  // Separate value content types from conversion types
  const valueTypes = scriptTypeIds.filter(
    (id) => !('conversionLevel' in SCRIPT_TYPES[id])
  );
  const conversionTypes = scriptTypeIds.filter(
    (id) => 'conversionLevel' in SCRIPT_TYPES[id]
  );

  const handleSelect = (typeId: ScriptTypeId) => {
    if (!multiSelect) {
      onSelectionChange([typeId]);
      return;
    }

    if (selectedTypes.includes(typeId)) {
      onSelectionChange(selectedTypes.filter((t) => t !== typeId));
    } else if (selectedTypes.length < maxSelections) {
      onSelectionChange([...selectedTypes, typeId]);
    }
  };

  const isDisabled = (typeId: ScriptTypeId) => {
    return (
      multiSelect &&
      !selectedTypes.includes(typeId) &&
      selectedTypes.length >= maxSelections
    );
  };

  return (
    <div className={cn('space-y-6', className)}>
      {/* Value Content Types */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-medium text-[#1A1A1A]">Value Content</h3>
            <p className="text-xs text-[#6B6B6B]">
              Build trust and engagement with your audience
            </p>
          </div>
          {multiSelect && (
            <span className="text-xs text-[#ABABAB]">
              {selectedTypes.length}/{maxSelections} selected
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {valueTypes.map((typeId) => (
            <ScriptTypeCard
              key={typeId}
              typeId={typeId}
              isSelected={selectedTypes.includes(typeId)}
              onSelect={() => handleSelect(typeId)}
              disabled={isDisabled(typeId)}
            />
          ))}
        </div>
      </div>

      {/* Conversion Types */}
      <div>
        <div className="mb-3">
          <h3 className="text-sm font-medium text-[#1A1A1A]">
            Conversion Content
          </h3>
          <p className="text-xs text-[#6B6B6B]">
            Move your audience toward action
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {conversionTypes.map((typeId) => (
            <ScriptTypeCard
              key={typeId}
              typeId={typeId}
              isSelected={selectedTypes.includes(typeId)}
              onSelect={() => handleSelect(typeId)}
              disabled={isDisabled(typeId)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default ScriptTypeCard;
