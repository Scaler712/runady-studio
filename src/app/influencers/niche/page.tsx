'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/app-layout';
import { ValidationHistory, type ValidationHistoryItem } from '@/components/validation-history';
import { NicheScoreCard } from '@/components/niche-score-card';
import { CompetitorGrid } from '@/components/competitor-card';
import {
  Target,
  Plus,
  ArrowLeft,
  X,
  Download,
  Lightbulb,
  TrendingUp,
  Users,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { getNicheValidations, getNicheValidation, deleteNicheValidation, type NicheValidation } from '@/lib/supabase/influencers';

// Type for full validation data
interface FullValidation extends ValidationHistoryItem {
  criteria: {
    specificTransformation: { score: number; analysis: string; examples: string[] };
    dailyPainPoints: { score: number; analysis: string; examples: string[] };
    demographicFit: { score: number; analysis: string; targetAge: string; hasMoney: boolean };
    monetizationPath: { score: number; analysis: string; paths: string[] };
    naturalOfferFit: { score: number; analysis: string; offerIdeas: string[] };
  };
  competitors: {
    name: string;
    platform: string;
    followers: string;
    description: string;
    strengths: string[];
    weaknesses: string[];
    contentStyle: string;
  }[];
  angles: string[];
  positioning: string[];
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  summary: string;
}

const NICHE_CATEGORIES = [
  { id: 'spiritual', name: 'Spiritual/Wellness' },
  { id: 'fitness', name: 'Fitness' },
  { id: 'relationships', name: 'Relationships' },
  { id: 'business', name: 'Business/Money' },
  { id: 'health', name: 'Health' },
  { id: 'personal_dev', name: 'Personal Development' },
];

// Convert NicheValidation from DB to ValidationHistoryItem for display
function mapToHistoryItem(v: NicheValidation): ValidationHistoryItem {
  const verdict = v.overall_score && v.overall_score >= 80 ? 'excellent'
    : v.overall_score && v.overall_score >= 60 ? 'good'
    : v.overall_score && v.overall_score >= 40 ? 'needs_work'
    : 'risky';

  return {
    id: v.id,
    nicheIdea: v.niche_idea,
    category: v.category || 'other',
    overallScore: v.overall_score || 0,
    verdict,
    createdAt: v.created_at,
  };
}

// Convert NicheValidation to FullValidation for detail view
function mapToFullValidation(v: NicheValidation): FullValidation {
  const verdict = v.overall_score && v.overall_score >= 80 ? 'excellent'
    : v.overall_score && v.overall_score >= 60 ? 'good'
    : v.overall_score && v.overall_score >= 40 ? 'needs_work'
    : 'risky';

  return {
    id: v.id,
    nicheIdea: v.niche_idea,
    category: v.category || 'other',
    overallScore: v.overall_score || 0,
    verdict,
    createdAt: v.created_at,
    criteria: {
      specificTransformation: {
        score: v.specific_transformation_score || 0,
        analysis: '',
        examples: [],
      },
      dailyPainPoints: {
        score: v.daily_pain_score || 0,
        analysis: '',
        examples: [],
      },
      demographicFit: {
        score: v.age_demographic_score || 0,
        analysis: '',
        targetAge: '30+',
        hasMoney: (v.age_demographic_score || 0) >= 7,
      },
      monetizationPath: {
        score: v.monetization_score || 0,
        analysis: '',
        paths: [],
      },
      naturalOfferFit: {
        score: v.offer_fit_score || 0,
        analysis: '',
        offerIdeas: [],
      },
    },
    competitors: v.competitor_analysis?.map(c => ({
      name: c.name,
      platform: 'Social Media',
      followers: c.followers?.toString() || '0',
      description: '',
      strengths: c.strengths || [],
      weaknesses: c.weaknesses || [],
      contentStyle: c.content_style || '',
    })) || [],
    angles: v.recommended_angles || [],
    positioning: [],
    strengths: v.strengths || [],
    weaknesses: v.weaknesses || [],
    opportunities: v.opportunities || [],
    summary: v.ai_feedback || '',
  };
}

export default function NicheValidationHubPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [validations, setValidations] = useState<ValidationHistoryItem[]>([]);
  const [dbValidations, setDbValidations] = useState<NicheValidation[]>([]);
  const [selectedValidation, setSelectedValidation] = useState<FullValidation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>('angles');

  // Load validations from Supabase
  const loadValidations = useCallback(async () => {
    if (!user || !workspaceId) return;

    setIsLoading(true);
    try {
      const data = await getNicheValidations(workspaceId);
      setDbValidations(data);
      setValidations(data.map(mapToHistoryItem));
    } catch (err) {
      console.error('Failed to load validations:', err);
    } finally {
      setIsLoading(false);
    }
  }, [user, workspaceId]);

  useEffect(() => {
    if (user && workspaceId) {
      loadValidations();
    }
  }, [user, workspaceId, loadValidations]);

  // Handle selecting a validation to view details
  const handleSelectValidation = (validation: ValidationHistoryItem) => {
    const dbValidation = dbValidations.find(v => v.id === validation.id);
    if (dbValidation) {
      setSelectedValidation(mapToFullValidation(dbValidation));
    }
  };

  // Handle deleting a validation
  const handleDeleteValidation = async (id: string) => {
    try {
      const success = await deleteNicheValidation(id);
      if (success) {
        setDbValidations(prev => prev.filter(v => v.id !== id));
        setValidations(prev => prev.filter(v => v.id !== id));
        if (selectedValidation?.id === id) {
          setSelectedValidation(null);
        }
      }
    } catch (err) {
      console.error('Failed to delete validation:', err);
    }
  };

  // Export validation report
  const handleExport = (validation: FullValidation) => {
    const content = `NICHE VALIDATION REPORT
========================

Niche: ${validation.nicheIdea}
Category: ${NICHE_CATEGORIES.find((c) => c.id === validation.category)?.name || validation.category}
Overall Score: ${validation.overallScore}/100
Verdict: ${validation.verdict.toUpperCase()}

SUMMARY
-------
${validation.summary}

CRITERIA SCORES
---------------
1. Specific Transformation: ${validation.criteria.specificTransformation.score}/10
   ${validation.criteria.specificTransformation.analysis}

2. Daily Pain Points: ${validation.criteria.dailyPainPoints.score}/10
   ${validation.criteria.dailyPainPoints.analysis}

3. 30+ Demographics: ${validation.criteria.demographicFit.score}/10
   ${validation.criteria.demographicFit.analysis}

4. Monetization Path: ${validation.criteria.monetizationPath.score}/10
   ${validation.criteria.monetizationPath.analysis}

5. Natural Offer Fit: ${validation.criteria.naturalOfferFit.score}/10
   ${validation.criteria.naturalOfferFit.analysis}

RECOMMENDED ANGLES
------------------
${validation.angles.map((a, i) => `${i + 1}. ${a}`).join('\n')}

POSITIONING STRATEGIES
----------------------
${validation.positioning.map((p, i) => `${i + 1}. ${p}`).join('\n')}

STRENGTHS
---------
${validation.strengths.map((s) => `• ${s}`).join('\n')}

WEAKNESSES
----------
${validation.weaknesses.map((w) => `• ${w}`).join('\n')}

OPPORTUNITIES
-------------
${validation.opportunities.map((o) => `• ${o}`).join('\n')}
`;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `niche-validation-${validation.nicheIdea.toLowerCase().replace(/\s+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Link
                href="/influencers"
                className="p-2 hover:bg-[#F3F4F6] rounded-lg transition-all"
              >
                <ArrowLeft className="h-5 w-5 text-[#374151]" />
              </Link>
              <h1 className="text-3xl font-semibold text-[#171717] tracking-tight">
                Niche Validation
              </h1>
            </div>
            <p className="text-[#374151] ml-11">
              Validate niche ideas for your AI influencer based on proven criteria
            </p>
          </div>
          <Link
            href="/influencers/niche/validate"
            className="px-5 py-3 bg-[#171717] text-white rounded-xl text-sm font-medium hover:bg-[#2a2a2a] transition-all flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            New Validation
          </Link>
        </div>

        {/* Main Content */}
        {selectedValidation ? (
          // Detail View
          <div className="space-y-6">
            {/* Back button and header */}
            <div className="flex items-center justify-between">
              <button
                onClick={() => setSelectedValidation(null)}
                className="flex items-center gap-2 text-[#374151] hover:text-[#171717] transition-all"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to validations
              </button>
              <button
                onClick={() => handleExport(selectedValidation)}
                className="flex items-center gap-2 px-4 py-2 border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#374151] hover:text-[#171717] hover:border-[rgba(34,42,53,0.12)] transition-all"
              >
                <Download className="h-4 w-4" />
                Export Report
              </button>
            </div>

            {/* Summary Header */}
            <div className="text-center p-6 bg-[#F3F4F6] rounded-xl">
              <h2 className="text-lg font-semibold text-[#171717] mb-2">
                {selectedValidation.nicheIdea}
              </h2>
              <p className="text-sm text-[#374151]">
                {NICHE_CATEGORIES.find((c) => c.id === selectedValidation.category)?.name}
              </p>
              <p className="text-[#374151] mt-4 max-w-2xl mx-auto">
                {selectedValidation.summary}
              </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Left: Score Card */}
              <div>
                <NicheScoreCard
                  overallScore={selectedValidation.overallScore}
                  verdict={selectedValidation.verdict as 'excellent' | 'good' | 'needs_work' | 'risky'}
                  criteria={selectedValidation.criteria}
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
                      <span className="text-xs px-2 py-0.5 bg-[#F3F4F6] rounded-full text-[#374151]">
                        {selectedValidation.angles?.length || 0}
                      </span>
                    </span>
                    {expandedSection === 'angles' ? (
                      <ChevronUp className="h-4 w-4 text-[#9CA3AF]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#9CA3AF]" />
                    )}
                  </button>
                  {expandedSection === 'angles' && selectedValidation.angles && (
                    <div className="px-5 pb-5">
                      <ul className="space-y-2">
                        {selectedValidation.angles.map((angle, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-sm text-[#374151] p-3 bg-[#F3F4F6] rounded-lg"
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
                  {expandedSection === 'positioning' && selectedValidation.positioning && (
                    <div className="px-5 pb-5">
                      <ul className="space-y-2">
                        {selectedValidation.positioning.map((pos, i) => (
                          <li
                            key={i}
                            className="text-sm text-[#374151] p-3 bg-[#F3F4F6] rounded-lg flex items-start gap-2"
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
                          {selectedValidation.strengths?.map((s, i) => (
                            <li key={i} className="text-xs text-[#374151] flex items-start gap-1.5">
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
                          {selectedValidation.weaknesses?.map((w, i) => (
                            <li key={i} className="text-xs text-[#374151] flex items-start gap-1.5">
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
                          {selectedValidation.opportunities?.map((o, i) => (
                            <li key={i} className="text-xs text-[#374151] flex items-start gap-1.5">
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
                      <Users className="h-4 w-4 text-[#6B7280]" />
                      Competitor Analysis
                      <span className="text-xs px-2 py-0.5 bg-[#F3F4F6] rounded-full text-[#374151]">
                        {selectedValidation.competitors?.length || 0}
                      </span>
                    </span>
                    {expandedSection === 'competitors' ? (
                      <ChevronUp className="h-4 w-4 text-[#9CA3AF]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#9CA3AF]" />
                    )}
                  </button>
                  {expandedSection === 'competitors' && selectedValidation.competitors && (
                    <div className="px-5 pb-5">
                      <CompetitorGrid competitors={selectedValidation.competitors} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          // List View
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Left: History List (2 cols) */}
            <div className="lg:col-span-2">
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-[#171717]" />
                </div>
              ) : (
                <ValidationHistory
                  validations={validations}
                  onSelect={handleSelectValidation}
                  onDelete={handleDeleteValidation}
                  onNewValidation={() => router.push('/influencers/niche/validate')}
                />
              )}
            </div>

            {/* Right: Tips Sidebar (1 col) */}
            <div className="space-y-4">
              <div className="bg-gradient-to-br from-[#F9FAFB] to-[#F3F4F6] rounded-2xl p-5 border border-[rgba(34,42,53,0.06)]">
                <h3 className="font-semibold text-[#171717] text-sm mb-3 flex items-center gap-2">
                  <Target className="h-4 w-4" />
                  Validation Criteria
                </h3>
                <ul className="text-xs text-[#374151] space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="font-bold">1.</span>
                    <div>
                      <strong>Specific Transformation</strong>
                      <p className="text-[#374151]">Not vague "better life" - measurable results</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold">2.</span>
                    <div>
                      <strong>Daily Pain Points</strong>
                      <p className="text-[#374151]">Recurring struggles they feel often</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold">3.</span>
                    <div>
                      <strong>30+ Demographics</strong>
                      <p className="text-[#374151]">Has money to invest in solutions</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold">4.</span>
                    <div>
                      <strong>Clear Monetization</strong>
                      <p className="text-[#374151]">Courses, coaching, community</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold">5.</span>
                    <div>
                      <strong>Natural Offer Fit</strong>
                      <p className="text-[#374151]">Paid solution feels expected</p>
                    </div>
                  </li>
                </ul>
              </div>

              <div className="bg-[#F3F4F6] rounded-2xl p-5 border border-[rgba(34,42,53,0.06)]">
                <h3 className="font-semibold text-[#171717] text-sm mb-3">Pro Tips</h3>
                <ul className="text-xs text-[#374151] space-y-1.5">
                  <li>- Be specific: "anxiety" is too broad, "sleep anxiety for new moms" is better</li>
                  <li>- Test multiple angles within one niche</li>
                  <li>- High-scoring niches (80+) are rare but very profitable</li>
                  <li>- Scores 60-79 can work with strong positioning</li>
                </ul>
              </div>

              <div className="bg-[#F3F4F6] rounded-2xl p-5 border border-[rgba(34,42,53,0.06)]">
                <h3 className="font-semibold text-[#171717] text-sm mb-3">Next Steps</h3>
                <ul className="text-xs text-[#374151] space-y-1.5">
                  <li>1. Validate 3-5 niche ideas</li>
                  <li>2. Pick the one with highest score</li>
                  <li>3. Research avatar in Avatar Lab</li>
                  <li>4. Build your AI influencer profile</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
