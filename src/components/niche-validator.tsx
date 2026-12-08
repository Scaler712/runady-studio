'use client';

import { useState, useCallback } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Loader2,
  Check,
  Sparkles,
  Target,
  Users,
  Lightbulb,
  TrendingUp,
  AlertTriangle,
  Copy,
  Download,
  RefreshCw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { NicheScoreCard } from './niche-score-card';
import { CompetitorGrid } from './competitor-card';

// ============================================================================
// Types
// ============================================================================

interface NicheValidatorProps {
  onValidationComplete?: (result: ValidationResult) => void;
  onSave?: (result: ValidationResult) => void;
}

interface ValidationCriteria {
  specificTransformation: {
    score: number;
    analysis: string;
    examples: string[];
  };
  dailyPainPoints: {
    score: number;
    analysis: string;
    examples: string[];
  };
  demographicFit: {
    score: number;
    analysis: string;
    targetAge: string;
    hasMoney: boolean;
  };
  monetizationPath: {
    score: number;
    analysis: string;
    paths: string[];
  };
  naturalOfferFit: {
    score: number;
    analysis: string;
    offerIdeas: string[];
  };
}

interface CompetitorAnalysis {
  name: string;
  platform: string;
  followers: string;
  description: string;
  strengths: string[];
  weaknesses: string[];
  contentStyle: string;
}

export interface ValidationResult {
  nicheIdea: string;
  category: string;
  overallScore: number;
  verdict: 'excellent' | 'good' | 'needs_work' | 'risky';
  criteria: ValidationCriteria;
  competitors: CompetitorAnalysis[];
  angles: string[];
  positioning: string[];
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  summary: string;
}

// ============================================================================
// Constants
// ============================================================================

const NICHE_CATEGORIES = [
  {
    id: 'spiritual',
    name: 'Spiritual/Wellness',
    icon: '🧘',
    examples: ['meditation', 'mindfulness', 'inner peace', 'anxiety relief'],
    color: 'from-gray-700 to-gray-600',
  },
  {
    id: 'fitness',
    name: 'Fitness',
    icon: '💪',
    examples: ['weight loss 40+', 'home workouts', 'strength training'],
    color: 'from-orange-500 to-red-500',
  },
  {
    id: 'relationships',
    name: 'Relationships',
    icon: '💕',
    examples: ['dating after divorce', 'marriage advice', 'self-love'],
    color: 'from-pink-500 to-rose-500',
  },
  {
    id: 'business',
    name: 'Business/Money',
    icon: '💰',
    examples: ['side hustles', 'investing basics', 'career change'],
    color: 'from-green-500 to-emerald-500',
  },
  {
    id: 'health',
    name: 'Health',
    icon: '🏥',
    examples: ['sleep optimization', 'longevity', 'chronic pain'],
    color: 'from-teal-500 to-cyan-500',
  },
  {
    id: 'personal_dev',
    name: 'Personal Development',
    icon: '🚀',
    examples: ['productivity', 'confidence', 'habits'],
    color: 'from-blue-500 to-violet-500',
  },
];

const STEP_LABELS = ['Niche Idea', 'Analyzing', 'Competitors', 'Scoring', 'Positioning', 'Results'];

// ============================================================================
// Subcomponents
// ============================================================================

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  stepLabels: string[];
}

function StepIndicator({ currentStep, totalSteps, stepLabels }: StepIndicatorProps) {
  return (
    <div className="flex items-center justify-center gap-1 mb-6">
      {Array.from({ length: totalSteps }, (_, i) => {
        const stepNum = i + 1;
        const isActive = stepNum === currentStep;
        const isCompleted = stepNum < currentStep;

        return (
          <div key={stepNum} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-[#C15F3C] text-white'
                    : isCompleted
                    ? 'bg-green-500 text-white'
                    : 'bg-[#FCFCFC] text-[#9CA3AF] border border-[rgba(34,42,53,0.06)]'
                }`}
              >
                {isCompleted ? <Check className="h-4 w-4" /> : stepNum}
              </div>
              <span
                className={`text-[10px] mt-1 max-w-[60px] text-center ${
                  isActive ? 'text-[#C15F3C] font-medium' : 'text-[#9CA3AF]'
                }`}
              >
                {stepLabels[i]}
              </span>
            </div>
            {stepNum < totalSteps && (
              <div
                className={`w-6 h-0.5 mx-0.5 mb-5 ${
                  isCompleted ? 'bg-green-500' : 'bg-[#EBEBEB]'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

interface CategoryCardProps {
  category: (typeof NICHE_CATEGORIES)[0];
  isSelected: boolean;
  onSelect: () => void;
}

function CategoryCard({ category, isSelected, onSelect }: CategoryCardProps) {
  return (
    <button
      onClick={onSelect}
      className={`p-4 rounded-xl border-2 text-left transition-all ${
        isSelected
          ? 'border-[#C15F3C] bg-[#C15F3C]/5 shadow-sm'
          : 'border-[rgba(34,42,53,0.06)] bg-white hover:border-[rgba(34,42,53,0.12)] hover:shadow-sm'
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`w-10 h-10 rounded-xl bg-gradient-to-br ${category.color} flex items-center justify-center text-lg`}
        >
          {category.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-medium text-[#171717]">{category.name}</h4>
            {isSelected && (
              <div className="p-0.5 bg-[#C15F3C] rounded-full">
                <Check className="h-3 w-3 text-white" />
              </div>
            )}
          </div>
          <p className="text-xs text-[#6B7280] mt-0.5 truncate">
            {category.examples.join(', ')}
          </p>
        </div>
      </div>
    </button>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function NicheValidator({ onValidationComplete, onSave }: NicheValidatorProps) {
  // Step state
  const [step, setStep] = useState(1);
  const totalSteps = 6;

  // Loading states
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Niche Input
  const [nicheIdea, setNicheIdea] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Validation result
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);

  // UI State
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>('angles');

  // ============================================================================
  // Handlers
  // ============================================================================

  const handleValidate = useCallback(async () => {
    if (!nicheIdea.trim() || !selectedCategory) return;

    setIsValidating(true);
    setError(null);
    setStep(2); // Move to analyzing step

    try {
      const response = await fetch('/api/validate-niche', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'validate',
          nicheIdea,
          category: selectedCategory,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Validation failed');
      }

      const data = await response.json();

      // Simulate step progression for better UX
      setStep(3); // Competitors
      await new Promise((r) => setTimeout(r, 800));
      setStep(4); // Scoring
      await new Promise((r) => setTimeout(r, 800));
      setStep(5); // Positioning
      await new Promise((r) => setTimeout(r, 800));
      setStep(6); // Results

      const result: ValidationResult = {
        nicheIdea,
        category: selectedCategory,
        ...data,
      };

      setValidationResult(result);
      onValidationComplete?.(result);
    } catch (err) {
      console.error('Validation failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to validate niche');
      setStep(1); // Go back to input
    } finally {
      setIsValidating(false);
    }
  }, [nicheIdea, selectedCategory, onValidationComplete]);

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleExport = () => {
    if (!validationResult) return;

    const content = `NICHE VALIDATION REPORT
========================

Niche: ${validationResult.nicheIdea}
Category: ${NICHE_CATEGORIES.find((c) => c.id === validationResult.category)?.name || validationResult.category}
Overall Score: ${validationResult.overallScore}/100
Verdict: ${validationResult.verdict.toUpperCase()}

SUMMARY
-------
${validationResult.summary}

CRITERIA SCORES
---------------
1. Specific Transformation: ${validationResult.criteria.specificTransformation.score}/10
   ${validationResult.criteria.specificTransformation.analysis}

2. Daily Pain Points: ${validationResult.criteria.dailyPainPoints.score}/10
   ${validationResult.criteria.dailyPainPoints.analysis}

3. 30+ Demographics: ${validationResult.criteria.demographicFit.score}/10
   ${validationResult.criteria.demographicFit.analysis}

4. Monetization Path: ${validationResult.criteria.monetizationPath.score}/10
   ${validationResult.criteria.monetizationPath.analysis}

5. Natural Offer Fit: ${validationResult.criteria.naturalOfferFit.score}/10
   ${validationResult.criteria.naturalOfferFit.analysis}

RECOMMENDED ANGLES
------------------
${validationResult.angles.map((a, i) => `${i + 1}. ${a}`).join('\n')}

POSITIONING STRATEGIES
----------------------
${validationResult.positioning.map((p, i) => `${i + 1}. ${p}`).join('\n')}

STRENGTHS
---------
${validationResult.strengths.map((s) => `• ${s}`).join('\n')}

WEAKNESSES
----------
${validationResult.weaknesses.map((w) => `• ${w}`).join('\n')}

OPPORTUNITIES
-------------
${validationResult.opportunities.map((o) => `• ${o}`).join('\n')}

COMPETITORS ANALYZED
--------------------
${validationResult.competitors.map((c) => `• ${c.name} (${c.platform}): ${c.description}`).join('\n')}
`;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `niche-validation-${nicheIdea.toLowerCase().replace(/\s+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleStartOver = () => {
    setStep(1);
    setValidationResult(null);
    setNicheIdea('');
    setSelectedCategory(null);
    setError(null);
  };

  const canProceed = () => {
    return nicheIdea.trim().length >= 5 && selectedCategory !== null;
  };

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className="w-full max-w-4xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#FCFCFC] rounded-full text-sm text-[#6B7280] mb-4">
          <Target className="h-4 w-4" />
          AI Influencer Niche Validation
        </div>
        <h1 className="text-2xl font-semibold text-[#171717]">Validate Your Niche Idea</h1>
        <p className="text-[#6B7280] mt-2">
          Check if your niche has profit potential for an AI influencer
        </p>
      </div>

      {/* Progress */}
      <StepIndicator currentStep={step} totalSteps={totalSteps} stepLabels={STEP_LABELS} />

      {/* Content */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
        {/* Step 1: Niche Input */}
        {step === 1 && (
          <div className="p-6 md:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-[#171717]">Describe your niche idea</h2>
              <p className="text-[#6B7280] mt-1">
                Be specific about the transformation you want to offer
              </p>
            </div>

            <div className="space-y-6 max-w-xl mx-auto">
              {/* Niche Idea Input */}
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Niche Idea <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={nicheIdea}
                  onChange={(e) => setNicheIdea(e.target.value)}
                  placeholder="Example: Helping busy moms over 35 lose weight through 15-minute home workouts and meal prep strategies"
                  rows={4}
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.07)] rounded-xl text-[#171717] placeholder:text-[#D1D5DB] focus:outline-none focus:border-[#C15F3C] transition-all resize-none"
                />
                <p className="text-xs text-[#9CA3AF] mt-2">
                  Tip: Include WHO you help, WHAT problem you solve, and HOW you solve it
                </p>
              </div>

              {/* Category Selection */}
              <div>
                <label className="block text-sm font-medium text-[#171717] mb-3">
                  Category <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {NICHE_CATEGORIES.map((category) => (
                    <CategoryCard
                      key={category.id}
                      category={category}
                      isSelected={selectedCategory === category.id}
                      onSelect={() => setSelectedCategory(category.id)}
                    />
                  ))}
                </div>
              </div>

              {/* Error display */}
              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  {error}
                </div>
              )}

              {/* Validate Button */}
              <button
                onClick={handleValidate}
                disabled={!canProceed() || isValidating}
                className="w-full px-6 py-4 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isValidating ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Validating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    Validate Niche
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Steps 2-5: Loading/Progress States */}
        {step >= 2 && step <= 5 && (
          <div className="p-8 md:p-12">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-6 bg-[#FCFCFC] rounded-full flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-[#171717]" />
              </div>
              <h2 className="text-xl font-semibold text-[#171717] mb-2">
                {step === 2 && 'Analyzing your niche...'}
                {step === 3 && 'Finding competitors...'}
                {step === 4 && 'Calculating scores...'}
                {step === 5 && 'Generating positioning...'}
              </h2>
              <p className="text-[#6B7280]">
                {step === 2 && 'Evaluating against 5 validation criteria'}
                {step === 3 && 'Searching for similar AI influencers'}
                {step === 4 && 'Scoring each criterion from 1-10'}
                {step === 5 && 'Creating recommended angles and strategies'}
              </p>

              {/* Progress bar */}
              <div className="max-w-xs mx-auto mt-6">
                <div className="h-2 bg-[#EBEBEB] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#171717] rounded-full transition-all duration-500"
                    style={{ width: `${((step - 1) / 5) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 6: Results */}
        {step === 6 && validationResult && (
          <div className="p-6 md:p-8">
            {/* Summary Header */}
            <div className="text-center mb-8 p-6 bg-[#FCFCFC] rounded-xl">
              <h2 className="text-lg font-semibold text-[#171717] mb-2">
                {validationResult.nicheIdea}
              </h2>
              <p className="text-sm text-[#6B7280]">
                {NICHE_CATEGORIES.find((c) => c.id === validationResult.category)?.name}
              </p>
              <p className="text-[#6B7280] mt-4 max-w-2xl mx-auto">
                {validationResult.summary}
              </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Left: Score Card */}
              <div>
                <NicheScoreCard
                  overallScore={validationResult.overallScore}
                  verdict={validationResult.verdict}
                  criteria={validationResult.criteria}
                />
              </div>

              {/* Right: Insights */}
              <div className="space-y-4">
                {/* Recommended Angles */}
                <div className="bg-white rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
                  <button
                    className="w-full px-5 py-4 flex items-center justify-between"
                    onClick={() =>
                      setExpandedSection(expandedSection === 'angles' ? null : 'angles')
                    }
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-[#171717]">
                      <Lightbulb className="h-4 w-4 text-yellow-500" />
                      Recommended Angles
                      <span className="text-xs px-2 py-0.5 bg-[#FCFCFC] rounded-full text-[#6B7280]">
                        {validationResult.angles.length}
                      </span>
                    </span>
                    {expandedSection === 'angles' ? (
                      <ChevronUp className="h-4 w-4 text-[#9CA3AF]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#9CA3AF]" />
                    )}
                  </button>
                  {expandedSection === 'angles' && (
                    <div className="px-5 pb-5">
                      <ul className="space-y-2">
                        {validationResult.angles.map((angle, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-sm text-[#6B7280] p-3 bg-[#FCFCFC] rounded-lg"
                          >
                            <span className="text-yellow-500 font-bold">{i + 1}.</span>
                            {angle}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Positioning Strategies */}
                <div className="bg-white rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
                  <button
                    className="w-full px-5 py-4 flex items-center justify-between"
                    onClick={() =>
                      setExpandedSection(expandedSection === 'positioning' ? null : 'positioning')
                    }
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-[#171717]">
                      <Target className="h-4 w-4 text-blue-500" />
                      Positioning Strategies
                    </span>
                    {expandedSection === 'positioning' ? (
                      <ChevronUp className="h-4 w-4 text-[#9CA3AF]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#9CA3AF]" />
                    )}
                  </button>
                  {expandedSection === 'positioning' && (
                    <div className="px-5 pb-5">
                      <ul className="space-y-2">
                        {validationResult.positioning.map((pos, i) => (
                          <li
                            key={i}
                            className="text-sm text-[#6B7280] p-3 bg-[#FCFCFC] rounded-lg flex items-start gap-2"
                          >
                            <Target className="h-4 w-4 text-blue-500 flex-shrink-0 mt-0.5" />
                            {pos}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* SWOT Analysis */}
                <div className="bg-white rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
                  <button
                    className="w-full px-5 py-4 flex items-center justify-between"
                    onClick={() => setExpandedSection(expandedSection === 'swot' ? null : 'swot')}
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-[#171717]">
                      <TrendingUp className="h-4 w-4 text-green-500" />
                      Strengths, Weaknesses & Opportunities
                    </span>
                    {expandedSection === 'swot' ? (
                      <ChevronUp className="h-4 w-4 text-[#9CA3AF]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#9CA3AF]" />
                    )}
                  </button>
                  {expandedSection === 'swot' && (
                    <div className="px-5 pb-5 space-y-4">
                      {/* Strengths */}
                      <div>
                        <h4 className="text-xs font-medium text-green-600 mb-2 flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" /> Strengths
                        </h4>
                        <ul className="space-y-1">
                          {validationResult.strengths.map((s, i) => (
                            <li key={i} className="text-xs text-[#6B7280] flex items-start gap-1.5">
                              <span className="text-green-500">+</span> {s}
                            </li>
                          ))}
                        </ul>
                      </div>
                      {/* Weaknesses */}
                      <div>
                        <h4 className="text-xs font-medium text-red-600 mb-2 flex items-center gap-1">
                          <AlertTriangle className="h-3.5 w-3.5" /> Weaknesses
                        </h4>
                        <ul className="space-y-1">
                          {validationResult.weaknesses.map((w, i) => (
                            <li key={i} className="text-xs text-[#6B7280] flex items-start gap-1.5">
                              <span className="text-red-500">-</span> {w}
                            </li>
                          ))}
                        </ul>
                      </div>
                      {/* Opportunities */}
                      <div>
                        <h4 className="text-xs font-medium text-blue-600 mb-2 flex items-center gap-1">
                          <TrendingUp className="h-3.5 w-3.5" /> Opportunities
                        </h4>
                        <ul className="space-y-1">
                          {validationResult.opportunities.map((o, i) => (
                            <li key={i} className="text-xs text-[#6B7280] flex items-start gap-1.5">
                              <span className="text-blue-500">*</span> {o}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>

                {/* Competitors */}
                <div className="bg-white rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
                  <button
                    className="w-full px-5 py-4 flex items-center justify-between"
                    onClick={() =>
                      setExpandedSection(expandedSection === 'competitors' ? null : 'competitors')
                    }
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-[#171717]">
                      <Users className="h-4 w-4 text-gray-600" />
                      Competitor Analysis
                      <span className="text-xs px-2 py-0.5 bg-[#FCFCFC] rounded-full text-[#6B7280]">
                        {validationResult.competitors.length}
                      </span>
                    </span>
                    {expandedSection === 'competitors' ? (
                      <ChevronUp className="h-4 w-4 text-[#9CA3AF]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#9CA3AF]" />
                    )}
                  </button>
                  {expandedSection === 'competitors' && (
                    <div className="px-5 pb-5">
                      <CompetitorGrid competitors={validationResult.competitors} />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between mt-8 pt-6 border-t border-[rgba(34,42,53,0.06)]">
              <button
                onClick={handleStartOver}
                className="px-4 py-2 text-[#6B7280] hover:text-[#171717] flex items-center gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                Start Over
              </button>
              <div className="flex gap-3">
                <button
                  onClick={handleExport}
                  className="px-5 py-3 border border-[rgba(34,42,53,0.06)] rounded-xl text-[#6B7280] hover:text-[#171717] hover:border-[#171717] transition-all flex items-center gap-2"
                >
                  <Download className="h-4 w-4" />
                  Export Report
                </button>
                {onSave && (
                  <button
                    onClick={() => onSave(validationResult)}
                    className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white font-medium rounded-xl transition-all flex items-center gap-2"
                  >
                    <Check className="h-4 w-4" />
                    Save Validation
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default NicheValidator;
