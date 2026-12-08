'use client';

import {
  Check,
  X,
  AlertTriangle,
  Sparkles,
  Eye,
  RefreshCw,
  Heart,
  MessageCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';

// ============================================================================
// Types
// ============================================================================

export interface ValidationScores {
  hookStopsScroll: number; // 0-10
  mentalMoviesPresent: number; // 0-10
  containsReframe: number; // 0-10
  endsOnEmotion: number; // 0-10
  matchesCharacterVoice: number; // 0-10
}

export interface ValidationNote {
  criterion: string;
  feedback: string;
  suggestion?: string;
}

interface ScriptValidatorDisplayProps {
  scores: ValidationScores;
  notes?: ValidationNote[];
  className?: string;
}

// ============================================================================
// Criterion Config
// ============================================================================

interface CriterionConfig {
  id: keyof ValidationScores;
  label: string;
  description: string;
  icon: React.ElementType;
}

const CRITERIA: CriterionConfig[] = [
  {
    id: 'hookStopsScroll',
    label: 'Hook Stops Scroll',
    description: 'Does the opening 3 seconds grab attention?',
    icon: Eye,
  },
  {
    id: 'mentalMoviesPresent',
    label: 'Mental Movies',
    description: 'Does it paint vivid pictures in the viewer\'s mind?',
    icon: Sparkles,
  },
  {
    id: 'containsReframe',
    label: 'Contains Reframe',
    description: 'Does it shift perspective on the problem?',
    icon: RefreshCw,
  },
  {
    id: 'endsOnEmotion',
    label: 'Ends on Emotion',
    description: 'Does the close leave them feeling something?',
    icon: Heart,
  },
  {
    id: 'matchesCharacterVoice',
    label: 'Matches Voice',
    description: 'Does it sound like the character?',
    icon: MessageCircle,
  },
];

// ============================================================================
// Helper Functions
// ============================================================================

function getScoreColor(score: number): string {
  if (score >= 8) return 'text-green-600';
  if (score >= 6) return 'text-yellow-600';
  return 'text-red-600';
}

function getScoreBgColor(score: number): string {
  if (score >= 8) return 'bg-green-500';
  if (score >= 6) return 'bg-yellow-500';
  return 'bg-red-500';
}

function getScoreIcon(score: number) {
  if (score >= 8) return <Check className="h-4 w-4 text-green-600" />;
  if (score >= 6) return <AlertTriangle className="h-4 w-4 text-yellow-600" />;
  return <X className="h-4 w-4 text-red-600" />;
}

function getOverallScore(scores: ValidationScores): number {
  const values = Object.values(scores);
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

function getOverallVerdict(score: number): {
  label: string;
  color: string;
  bg: string;
} {
  if (score >= 8) return { label: 'Excellent', color: 'text-green-700', bg: 'bg-green-100' };
  if (score >= 6) return { label: 'Good', color: 'text-yellow-700', bg: 'bg-yellow-100' };
  if (score >= 4) return { label: 'Needs Work', color: 'text-orange-700', bg: 'bg-orange-100' };
  return { label: 'Weak', color: 'text-red-700', bg: 'bg-red-100' };
}

// ============================================================================
// Component
// ============================================================================

export function ScriptValidatorDisplay({
  scores,
  notes = [],
  className,
}: ScriptValidatorDisplayProps) {
  const overallScore = getOverallScore(scores);
  const verdict = getOverallVerdict(overallScore);

  return (
    <div className={cn('space-y-4', className)}>
      {/* Overall Score */}
      <div className="flex items-center justify-between p-4 bg-[#F8F8F7] rounded-xl">
        <div>
          <p className="text-sm font-medium text-[#1A1A1A]">Script Score</p>
          <p className="text-xs text-[#6B6B6B] mt-0.5">
            Based on 5 validation criteria
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={cn(
              'text-2xl font-bold',
              getScoreColor(overallScore)
            )}
          >
            {overallScore}/10
          </span>
          <span
            className={cn(
              'px-3 py-1 rounded-full text-sm font-medium',
              verdict.bg,
              verdict.color
            )}
          >
            {verdict.label}
          </span>
        </div>
      </div>

      {/* Individual Criteria */}
      <div className="space-y-3">
        {CRITERIA.map((criterion) => {
          const score = scores[criterion.id];
          const Icon = criterion.icon;

          return (
            <div
              key={criterion.id}
              className="p-3 bg-white border border-[#EBEBEB] rounded-xl"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      'w-8 h-8 rounded-lg flex items-center justify-center',
                      score >= 8
                        ? 'bg-green-100'
                        : score >= 6
                          ? 'bg-yellow-100'
                          : 'bg-red-100'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4',
                        score >= 8
                          ? 'text-green-600'
                          : score >= 6
                            ? 'text-yellow-600'
                            : 'text-red-600'
                      )}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#1A1A1A]">
                      {criterion.label}
                    </p>
                    <p className="text-[10px] text-[#ABABAB]">
                      {criterion.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn('text-sm font-semibold', getScoreColor(score))}
                  >
                    {score}/10
                  </span>
                  {getScoreIcon(score)}
                </div>
              </div>
              <Progress
                value={score * 10}
                className="h-1.5"
              />
            </div>
          );
        })}
      </div>

      {/* Notes */}
      {notes.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-[#1A1A1A]">
            Validation Notes
          </h4>
          <div className="space-y-2">
            {notes.map((note, i) => (
              <div
                key={i}
                className="p-3 bg-[#F8F8F7] rounded-lg text-sm"
              >
                <p className="font-medium text-[#1A1A1A]">{note.criterion}</p>
                <p className="text-[#6B6B6B] mt-1">{note.feedback}</p>
                {note.suggestion && (
                  <p className="text-gray-700 mt-1 text-xs">
                    Suggestion: {note.suggestion}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Compact Version
// ============================================================================

export function ScriptValidatorCompact({
  scores,
  className,
}: {
  scores: ValidationScores;
  className?: string;
}) {
  const overallScore = getOverallScore(scores);
  const verdict = getOverallVerdict(overallScore);

  return (
    <div
      className={cn(
        'flex items-center gap-3 p-3 bg-[#F8F8F7] rounded-xl',
        className
      )}
    >
      <div
        className={cn(
          'w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg',
          verdict.bg,
          verdict.color
        )}
      >
        {overallScore}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <span className={cn('text-sm font-medium', verdict.color)}>
            {verdict.label}
          </span>
        </div>
        <div className="flex gap-1">
          {CRITERIA.map((criterion) => {
            const score = scores[criterion.id];
            return (
              <div
                key={criterion.id}
                className={cn(
                  'w-2 h-2 rounded-full',
                  getScoreBgColor(score)
                )}
                title={`${criterion.label}: ${score}/10`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default ScriptValidatorDisplay;
