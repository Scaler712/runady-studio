'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Target,
  Users,
  FileText,
  Mic,
  Video,
  Check,
  ChevronRight,
  Sparkles,
  ArrowRight,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  icon: typeof Target;
  href: string;
  isOptional?: boolean;
}

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'niche',
    title: 'Validate Your Niche',
    description: 'Test your niche idea against 5 proven validation criteria',
    icon: Target,
    href: '/influencers/niche/validate',
    isOptional: true,
  },
  {
    id: 'character',
    title: 'Create Your Character',
    description: 'Design an AI influencer persona with unique visual style and personality',
    icon: Users,
    href: '/influencers/characters/new',
  },
  {
    id: 'script',
    title: 'Write Scripts',
    description: 'Generate AI-powered scripts optimized for engagement',
    icon: FileText,
    href: '/influencers/scripts/generate',
  },
  {
    id: 'voice',
    title: 'Set Up Voice',
    description: 'Create a unique AI voice using ElevenLabs or MiniMax',
    icon: Mic,
    href: '/influencers/voice/create',
  },
  {
    id: 'produce',
    title: 'Produce Video',
    description: 'Combine everything to generate your first AI influencer video',
    icon: Video,
    href: '/influencers/produce/new',
  },
];

interface InfluencerOnboardingProps {
  completedSteps?: string[];
  onDismiss?: () => void;
  showDismiss?: boolean;
}

export function InfluencerOnboarding({
  completedSteps = [],
  onDismiss,
  showDismiss = true,
}: InfluencerOnboardingProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Find the first incomplete step
  useEffect(() => {
    const firstIncompleteIndex = ONBOARDING_STEPS.findIndex(
      (step) => !completedSteps.includes(step.id) && !step.isOptional
    );
    if (firstIncompleteIndex !== -1) {
      setCurrentStepIndex(firstIncompleteIndex);
    }
  }, [completedSteps]);

  const allRequiredComplete = ONBOARDING_STEPS.filter(s => !s.isOptional)
    .every(s => completedSteps.includes(s.id));

  if (allRequiredComplete) {
    return null;
  }

  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6 mb-10 relative" style={{ boxShadow: 'var(--shadow-card)' }}>
      {/* Dismiss button */}
      {showDismiss && onDismiss && (
        <button
          onClick={onDismiss}
          className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-600 transition-colors rounded-lg hover:bg-gray-100"
        >
          <X className="h-5 w-5" />
        </button>
      )}

      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-[#C15F3C]/10 flex items-center justify-center">
          <Sparkles className="h-5 w-5 text-[#C15F3C]" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-[#171717]">Get Started with AI Influencers</h2>
          <p className="text-sm text-[#6B7280]">Follow these steps to create your first video</p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="flex items-center gap-2 mb-6">
        {ONBOARDING_STEPS.map((step, index) => {
          const isComplete = completedSteps.includes(step.id);
          const isCurrent = index === currentStepIndex;

          return (
            <div key={step.id} className="flex items-center">
              <div
                className={cn(
                  'h-2 rounded-full transition-all',
                  index === 0 ? 'w-8' : 'w-6',
                  isComplete ? 'bg-green-500' : isCurrent ? 'bg-[#C15F3C]' : 'bg-gray-200'
                )}
              />
              {index < ONBOARDING_STEPS.length - 1 && (
                <div className="w-1 h-1 rounded-full bg-gray-200 mx-1" />
              )}
            </div>
          );
        })}
        <span className="text-sm text-[#6B7280] ml-2">
          {completedSteps.length} of {ONBOARDING_STEPS.length} complete
        </span>
      </div>

      {/* Steps */}
      <div className="grid md:grid-cols-5 gap-3">
        {ONBOARDING_STEPS.map((step, index) => {
          const Icon = step.icon;
          const isComplete = completedSteps.includes(step.id);
          const isCurrent = index === currentStepIndex;
          const isLocked = !isComplete && index > currentStepIndex && !step.isOptional;

          return (
            <Link
              key={step.id}
              href={isLocked ? '#' : step.href}
              className={cn(
                'p-4 rounded-xl transition-all',
                isComplete
                  ? 'bg-green-50 border border-green-200'
                  : isCurrent
                  ? 'bg-[#C15F3C]/5 border-2 border-[#C15F3C]'
                  : isLocked
                  ? 'bg-gray-50 border border-[rgba(34,42,53,0.06)] cursor-not-allowed opacity-50'
                  : 'bg-gray-50 border border-[rgba(34,42,53,0.06)] hover:border-[#C15F3C]/40'
              )}
              onClick={(e) => isLocked && e.preventDefault()}
            >
              <div className="flex items-center justify-between mb-2">
                <div
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center',
                    isComplete
                      ? 'bg-green-100'
                      : isCurrent
                      ? 'bg-[#C15F3C]/20'
                      : 'bg-gray-100'
                  )}
                >
                  {isComplete ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <Icon
                      className={cn(
                        'h-4 w-4',
                        isCurrent ? 'text-[#C15F3C]' : 'text-[#6B7280]'
                      )}
                    />
                  )}
                </div>
                <span className="text-xs text-gray-400">
                  {step.isOptional ? 'Optional' : `Step ${index + 1}`}
                </span>
              </div>

              <h3
                className={cn(
                  'font-medium text-sm mb-1',
                  isComplete ? 'text-green-700' : isCurrent ? 'text-[#171717]' : 'text-[#374151]'
                )}
              >
                {step.title}
              </h3>

              <p className="text-xs text-[#6B7280] line-clamp-2">{step.description}</p>

              {isCurrent && !isComplete && (
                <div className="flex items-center gap-1 mt-3 text-xs text-[#C15F3C] font-medium">
                  Start here
                  <ArrowRight className="h-3 w-3" />
                </div>
              )}
            </Link>
          );
        })}
      </div>

      {/* Quick start button */}
      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-[#6B7280]">
          {currentStepIndex === 0
            ? 'Start by validating your niche idea or jump straight to character creation'
            : `Continue with: ${ONBOARDING_STEPS[currentStepIndex]?.title}`}
        </p>
        <Link
          href={ONBOARDING_STEPS[currentStepIndex]?.href || '/influencers/characters/new'}
          className="px-5 py-2.5 bg-[#C15F3C] hover:bg-[#A04E30] text-white text-sm font-medium rounded-full transition-all flex items-center gap-2"
        >
          {currentStepIndex === 0 ? 'Get Started' : 'Continue'}
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

// Mini version for sidebar or smaller spaces
export function InfluencerOnboardingMini({
  completedSteps = [],
  className,
}: {
  completedSteps?: string[];
  className?: string;
}) {
  const nextStep = ONBOARDING_STEPS.find(
    (step) => !completedSteps.includes(step.id) && !step.isOptional
  );

  if (!nextStep) return null;

  const Icon = nextStep.icon;
  const progress = (completedSteps.length / ONBOARDING_STEPS.length) * 100;

  return (
    <div className={cn('bg-white border border-[rgba(34,42,53,0.06)] rounded-xl p-4', className)}>
      <div className="flex items-center gap-3 mb-3">
        <div className="w-8 h-8 rounded-lg bg-[#C15F3C]/10 flex items-center justify-center">
          <Icon className="h-4 w-4 text-[#C15F3C]" />
        </div>
        <div className="flex-1">
          <p className="text-xs text-[#9CA3AF]">Next Step</p>
          <p className="text-sm font-medium text-[#171717]">{nextStep.title}</p>
        </div>
      </div>

      <div className="h-1.5 bg-gray-100 rounded-full mb-3">
        <div
          className="h-full bg-[#C15F3C] rounded-full transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      <Link
        href={nextStep.href}
        className="w-full px-4 py-2 bg-[#C15F3C] hover:bg-[#A04E30] text-white text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2"
      >
        Continue
        <ChevronRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

export default InfluencerOnboarding;
