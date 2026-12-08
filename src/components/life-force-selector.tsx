'use client';

import {
  Heart,
  Sparkles,
  Bird,
  HeartHandshake,
  Home,
  Trophy,
  Shield,
  Users,
  Check,
  Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { LIFE_FORCE_8, getLifeForceForNiche } from '@/lib/copywriting-engine';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

// ============================================================================
// Types
// ============================================================================

interface LifeForceSelectorProps {
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  nicheCategory?: string;
  maxSelections?: number;
  className?: string;
}

// ============================================================================
// Icon Map
// ============================================================================

const ICON_MAP: Record<string, React.ElementType> = {
  survival_life_extension: Heart,
  food_beverages: Sparkles,
  freedom_from_fear: Bird,
  sexual_companionship: HeartHandshake,
  comfortable_living: Home,
  superiority_winning: Trophy,
  care_protection_loved_ones: Shield,
  social_approval: Users,
};

// ============================================================================
// Component
// ============================================================================

export function LifeForceSelector({
  selectedIds,
  onSelectionChange,
  nicheCategory,
  maxSelections = 3,
  className,
}: LifeForceSelectorProps) {
  // Get recommended Life Forces for the niche
  const recommendedLifeForces = nicheCategory
    ? getLifeForceForNiche(nicheCategory).map((lf) => lf.id)
    : [];

  const handleToggle = (id: string) => {
    if (selectedIds.includes(id)) {
      onSelectionChange(selectedIds.filter((s) => s !== id));
    } else if (selectedIds.length < maxSelections) {
      onSelectionChange([...selectedIds, id]);
    }
  };

  return (
    <TooltipProvider delayDuration={300}>
      <div className={cn('space-y-4', className)}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-medium text-[#1A1A1A]">
              Life-Force 8 Desires
            </h3>
            <p className="text-xs text-[#6B6B6B] mt-0.5">
              Select the core desires your content will tap into
            </p>
          </div>
          <span className="text-xs text-[#ABABAB]">
            {selectedIds.length}/{maxSelections} selected
          </span>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {LIFE_FORCE_8.map((lifeForce) => {
            const Icon = ICON_MAP[lifeForce.id] || Heart;
            const isSelected = selectedIds.includes(lifeForce.id);
            const isRecommended = recommendedLifeForces.includes(lifeForce.id);
            const isDisabled = !isSelected && selectedIds.length >= maxSelections;

            return (
              <Tooltip key={lifeForce.id}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => handleToggle(lifeForce.id)}
                    disabled={isDisabled}
                    className={cn(
                      'relative p-4 rounded-xl border-2 text-left transition-all',
                      isSelected
                        ? 'border-[#1A1A1A] bg-[#F8F8F7]'
                        : isDisabled
                          ? 'border-[#EBEBEB] bg-[#F8F8F7] opacity-50 cursor-not-allowed'
                          : 'border-[#EBEBEB] hover:border-[#DCDCDC] hover:bg-[#FAFAFA]'
                    )}
                  >
                    {/* Recommended Badge */}
                    {isRecommended && !isSelected && (
                      <div className="absolute -top-2 -right-2 px-1.5 py-0.5 bg-gray-100 text-gray-800 text-[10px] font-medium rounded-full flex items-center gap-0.5">
                        <Sparkles className="h-2.5 w-2.5" />
                        Rec
                      </div>
                    )}

                    {/* Selected Check */}
                    {isSelected && (
                      <div className="absolute -top-2 -right-2 w-5 h-5 bg-[#1A1A1A] rounded-full flex items-center justify-center">
                        <Check className="h-3 w-3 text-white" />
                      </div>
                    )}

                    {/* Icon */}
                    <div
                      className={cn(
                        'w-10 h-10 rounded-xl flex items-center justify-center mb-3 transition-all',
                        isSelected
                          ? 'bg-[#1A1A1A] text-white'
                          : isRecommended
                            ? 'bg-gray-100 text-gray-700'
                            : 'bg-[#EBEBEB] text-[#6B6B6B]'
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    {/* Name */}
                    <p
                      className={cn(
                        'text-sm font-medium leading-tight',
                        isSelected ? 'text-[#1A1A1A]' : 'text-[#6B6B6B]'
                      )}
                    >
                      {lifeForce.name}
                    </p>
                  </button>
                </TooltipTrigger>
                <TooltipContent
                  side="bottom"
                  align="center"
                  className="max-w-xs p-3"
                >
                  <div className="space-y-2">
                    <p className="font-medium text-sm">{lifeForce.name}</p>
                    <p className="text-xs text-[#6B6B6B]">
                      {lifeForce.description}
                    </p>
                    <div>
                      <p className="text-xs font-medium text-[#1A1A1A] mb-1">
                        Triggers:
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {lifeForce.triggers.slice(0, 4).map((trigger, i) => (
                          <span
                            key={i}
                            className="text-[10px] px-1.5 py-0.5 bg-[#F8F8F7] rounded text-[#6B6B6B]"
                          >
                            {trigger}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        {/* Help Text */}
        <div className="flex items-start gap-2 p-3 bg-[#F8F8F7] rounded-lg">
          <Info className="h-4 w-4 text-[#ABABAB] flex-shrink-0 mt-0.5" />
          <p className="text-xs text-[#6B6B6B]">
            These 8 desires are biologically hardwired into every human. When
            your content taps into these desires, viewers respond instinctively.
            {nicheCategory && recommendedLifeForces.length > 0 && (
              <span className="text-gray-700 font-medium">
                {' '}
                Purple badges indicate recommended desires for your niche.
              </span>
            )}
          </p>
        </div>
      </div>
    </TooltipProvider>
  );
}

export default LifeForceSelector;
