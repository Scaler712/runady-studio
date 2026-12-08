'use client';

import { useRouter } from 'next/navigation';
import { Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export const WIZARD_STEPS = [
  { path: '/create/product', label: 'Product', step: 1 },
  { path: '/create/settings', label: 'Settings', step: 2 },
  { path: '/create/script', label: 'Script', step: 3 },
  { path: '/create/avatar', label: 'Avatar', step: 4 },
  { path: '/create/review', label: 'Review', step: 5 },
];

interface StepTrackerProps {
  currentStep?: number;
  status?: 'generating' | 'completed' | 'failed';
}

export function StepTracker({ currentStep = 1, status }: StepTrackerProps) {
  const router = useRouter();
  const currentIndex = currentStep - 1;

  return (
    <div className="mb-8">
      <div className="flex items-center gap-2">
        {WIZARD_STEPS.map((step, index) => {
          const isCompleted = index < currentIndex || status === 'completed';
          const isCurrent = index === currentIndex;
          const isGenerating = status === 'generating' && isCurrent;
          const isClickable = index < currentIndex;

          return (
            <div key={step.path} className="flex items-center flex-1 last:flex-none">
              <button
                onClick={() => isClickable && router.push(step.path)}
                disabled={!isClickable}
                className={cn(
                  'flex items-center justify-center w-10 h-10 rounded-full text-sm font-medium transition-all',
                  isCompleted
                    ? 'bg-[#C15F3C] text-white'
                    : isCurrent
                    ? 'bg-[#C15F3C] text-white ring-4 ring-[#C15F3C]/20'
                    : 'bg-gray-200 text-[#9CA3AF]',
                  isClickable && 'cursor-pointer hover:bg-[#A04E30]'
                )}
              >
                {isCompleted && !isCurrent ? (
                  <Check className="h-5 w-5" />
                ) : isGenerating ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  step.step
                )}
              </button>

              {index < WIZARD_STEPS.length - 1 && (
                <div
                  className={cn(
                    'flex-1 h-1 mx-2 rounded-full',
                    index < currentIndex ? 'bg-[#C15F3C]' : 'bg-gray-200'
                  )}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2 mt-2">
        {WIZARD_STEPS.map((step, index) => {
          const isCompleted = index < currentIndex || status === 'completed';
          const isCurrent = index === currentIndex;

          return (
            <div key={`label-${step.path}`} className="flex-1 last:flex-none">
              <span
                className={cn(
                  'text-xs font-medium block text-center',
                  isCompleted ? 'text-[#C15F3C]' : isCurrent ? 'text-[#171717]' : 'text-[#9CA3AF]'
                )}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
