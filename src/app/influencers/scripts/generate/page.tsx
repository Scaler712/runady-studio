'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Sparkles,
  Loader2,
  ChevronRight,
  Check,
  Lightbulb,
  Heart,
  Target,
  Copy,
  Save,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { getInfluencers, type Influencer } from '@/lib/supabase/influencers';
import {
  createScript,
  type ScriptType,
  type LifeForceDesire,
  type CreateScriptInput,
  SCRIPT_TYPE_INFO,
  LIFE_FORCE_INFO,
} from '@/lib/supabase/scripts';
import { LIFE_FORCE_8 } from '@/lib/script-psychology';

interface GeneratedScript {
  script_type: string;
  title: string;
  hook: string;
  body: string;
  close: string;
  full_script: string;
  life_force_appeals: string[];
  reframe_used: string;
  mental_movies: string[];
  validation_scores: {
    hook_score: number;
    mental_movie_score: number;
    reframe_score: number;
    emotion_score: number;
    voice_match_score: number;
  };
  notes: string;
  niche: string;
  topic: string;
  tone: string;
}

type ToneType = 'warm' | 'direct' | 'gentle' | 'authoritative';

export default function GenerateScriptPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [step, setStep] = useState(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generatedScripts, setGeneratedScripts] = useState<GeneratedScript[]>([]);
  const [influencers, setInfluencers] = useState<Influencer[]>([]);

  // Form state
  const [selectedInfluencer, setSelectedInfluencer] = useState<string | null>(null);
  const [niche, setNiche] = useState('');
  const [topic, setTopic] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<ScriptType[]>([]);
  const [selectedLifeForces, setSelectedLifeForces] = useState<LifeForceDesire[]>([]);
  const [tone, setTone] = useState<ToneType>('warm');
  const [additionalContext, setAdditionalContext] = useState('');

  useEffect(() => {
    if (user && workspaceId) {
      loadInfluencers();
    }
  }, [user, workspaceId]);

  const loadInfluencers = async () => {
    if (!user || !workspaceId) return;
    const data = await getInfluencers(workspaceId);
    setInfluencers(data);
  };

  const toggleScriptType = (typeId: ScriptType) => {
    if (selectedTypes.includes(typeId)) {
      setSelectedTypes(selectedTypes.filter((t) => t !== typeId));
    } else if (selectedTypes.length < 3) {
      setSelectedTypes([...selectedTypes, typeId]);
    }
  };

  const toggleLifeForce = (lfId: LifeForceDesire) => {
    if (selectedLifeForces.includes(lfId)) {
      setSelectedLifeForces(selectedLifeForces.filter((l) => l !== lfId));
    } else if (selectedLifeForces.length < 3) {
      setSelectedLifeForces([...selectedLifeForces, lfId]);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);

    try {
      const response = await fetch('/api/scripts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          influencer_id: selectedInfluencer || undefined,
          niche,
          topic,
          script_types: selectedTypes,
          life_force_appeals: selectedLifeForces,
          tone,
          additional_context: additionalContext || undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.error || `Request failed with status ${response.status}`;
        throw new Error(errorMessage);
      }

      const data = await response.json();
      setGeneratedScripts(data.scripts);
      setStep(4);
    } catch (error) {
      console.error('Error generating scripts:', error);
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      alert(`Failed to generate scripts: ${message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveScript = async (script: GeneratedScript) => {
    if (!user) return;

    setIsSaving(true);

    try {
      // Normalize life force appeals from display names to enum values
      const normalizedAppeals = normalizeLifeForceAppeals(script.life_force_appeals);

      const scriptData: CreateScriptInput = {
        user_id: user.id,
        workspace_id: workspaceId ?? undefined,
        influencer_id: selectedInfluencer || undefined,
        title: script.title,
        script_type: script.script_type as ScriptType,
        hook: script.hook,
        body: script.body,
        close: script.close,
        niche: script.niche || niche, // Use the niche from form state as fallback
        life_force_appeals: normalizedAppeals,
        reframe_used: script.reframe_used,
        mental_movies: script.mental_movies,
        status: 'draft',
      };

      const savedScript = await createScript(scriptData);

      if (savedScript) {
        router.push(`/influencers/scripts/${savedScript.id}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error saving script:', errorMessage, error);
      alert(`Failed to save script: ${errorMessage}`);
    } finally {
      setIsSaving(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const canProceed = () => {
    switch (step) {
      case 1:
        return niche.length > 0 && topic.length > 0;
      case 2:
        return selectedTypes.length > 0;
      case 3:
        return selectedLifeForces.length > 0;
      default:
        return false;
    }
  };

  const RECENT_TOPICS = [
    'Overcoming morning anxiety',
    'Building sustainable habits',
    'Finding purpose after burnout',
    'Money mindset transformation',
    'Healing relationship patterns',
    'Creating passive income streams',
  ];

  // Map life force display names and short IDs to the database enum format
  const LIFE_FORCE_DB_MAP: Record<string, LifeForceDesire> = {
    // Short IDs
    survival: 'survival_life_extension',
    food_drink: 'food_beverages',
    fear_free: 'freedom_from_fear',
    sexual: 'sexual_companionship',
    comfort: 'comfortable_living',
    superiority: 'superiority_winning',
    loved_ones: 'care_protection_loved_ones',
    approval: 'social_approval',
    // Display names (case-insensitive mapping handled separately)
    'Survival & Life Extension': 'survival_life_extension',
    'Enjoyment of Food & Beverages': 'food_beverages',
    'Freedom from Fear, Pain & Danger': 'freedom_from_fear',
    'Sexual Companionship': 'sexual_companionship',
    'Comfortable Living Conditions': 'comfortable_living',
    'Superiority & Winning': 'superiority_winning',
    'Care & Protection of Loved Ones': 'care_protection_loved_ones',
    'Social Approval': 'social_approval',
    // Already-correct enum values (pass through)
    survival_life_extension: 'survival_life_extension',
    food_beverages: 'food_beverages',
    freedom_from_fear: 'freedom_from_fear',
    sexual_companionship: 'sexual_companionship',
    comfortable_living: 'comfortable_living',
    superiority_winning: 'superiority_winning',
    care_protection_loved_ones: 'care_protection_loved_ones',
    social_approval: 'social_approval',
  };

  // Helper function to normalize life force values to enum format
  const normalizeLifeForceAppeals = (appeals: string[]): LifeForceDesire[] => {
    return appeals
      .map((appeal) => LIFE_FORCE_DB_MAP[appeal] || null)
      .filter((appeal): appeal is LifeForceDesire => appeal !== null);
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link
          href="/influencers/scripts"
          className="p-2 rounded-xl hover:bg-[#F3F4F6] transition-all"
        >
          <ArrowLeft className="h-5 w-5 text-[#374151]" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">
            Generate Script
          </h1>
          <p className="text-[#374151] mt-1">Create AI-powered scripts with psychology frameworks</p>
        </div>
      </div>

      {/* Progress */}
      {step < 4 && (
        <div className="flex items-center gap-2 mb-8">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  s === step
                    ? 'bg-[#171717] text-white'
                    : s < step
                    ? 'bg-green-500 text-white'
                    : 'bg-[#F3F4F6] text-[#9CA3AF]'
                }`}
              >
                {s < step ? <Check className="h-4 w-4" /> : s}
              </div>
              {s < 3 && (
                <div className={`w-12 h-0.5 ${s < step ? 'bg-green-500' : 'bg-[#E5E7EB]'}`} />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Step 1: Topic & Niche */}
      {step === 1 && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h2 className="text-lg font-semibold text-[#171717] mb-4">What's the script about?</h2>

            {/* Influencer Selection */}
            {influencers.length > 0 && (
              <div className="mb-6">
                <label className="block text-sm font-medium text-[#171717] mb-2">
                  Select Influencer (Optional)
                </label>
                <select
                  value={selectedInfluencer || ''}
                  onChange={(e) => {
                    setSelectedInfluencer(e.target.value || null);
                    const inf = influencers.find((i) => i.id === e.target.value);
                    if (inf) setNiche(inf.niche);
                  }}
                  className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
                >
                  <option value="">No influencer (general script)</option>
                  {influencers.map((inf) => (
                    <option key={inf.id} value={inf.id}>
                      {inf.name} - {inf.niche}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Niche */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-[#171717] mb-2">Niche</label>
              <input
                type="text"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="e.g., Personal development, Fitness, Relationships"
                className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
              />
            </div>

            {/* Topic */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-[#171717] mb-2">Topic</label>
              <textarea
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="What specific topic or pain point should the script address?"
                rows={3}
                className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20 resize-none"
              />
            </div>

            {/* Recent Topics */}
            <div>
              <p className="text-xs text-[#9CA3AF] mb-2">Topic ideas:</p>
              <div className="flex flex-wrap gap-2">
                {RECENT_TOPICS.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTopic(t)}
                    className="px-3 py-1.5 bg-[#F3F4F6] hover:bg-[#F3F4F6] text-xs text-[#374151] rounded-lg transition-all"
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Tips */}
          <div className="bg-amber-50 rounded-2xl border border-amber-200 p-5">
            <div className="flex items-start gap-3">
              <Lightbulb className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-medium text-amber-900 mb-1">Tip: Be Specific</h3>
                <p className="text-sm text-amber-700">
                  The more specific your topic, the better the script. Instead of "anxiety help",
                  try "overcoming morning anxiety as a busy parent".
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Script Types */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h2 className="text-lg font-semibold text-[#171717] mb-2">
              Choose script type(s)
            </h2>
            <p className="text-sm text-[#374151] mb-6">
              Select up to 3 types to generate different variations
            </p>

            <div className="grid grid-cols-2 gap-3">
              {Object.entries(SCRIPT_TYPE_INFO).map(([typeId, info]) => {
                const isSelected = selectedTypes.includes(typeId as ScriptType);
                const isDisabled = !isSelected && selectedTypes.length >= 3;

                return (
                  <button
                    key={typeId}
                    onClick={() => toggleScriptType(typeId as ScriptType)}
                    disabled={isDisabled}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      isSelected
                        ? 'border-[#171717] bg-[#171717]/5'
                        : isDisabled
                        ? 'border-[rgba(34,42,53,0.06)] bg-[#F3F4F6] opacity-50 cursor-not-allowed'
                        : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-medium text-[#171717] mb-1">{info.name}</h3>
                        <p className="text-xs text-[#374151] line-clamp-2">
                          {info.description}
                        </p>
                      </div>
                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-[#171717] flex items-center justify-center flex-shrink-0">
                          <Check className="h-3 w-3 text-white" />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Life Forces & Tone */}
      {step === 3 && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h2 className="text-lg font-semibold text-[#171717] mb-2">
              Select psychological appeals
            </h2>
            <p className="text-sm text-[#374151] mb-6">
              Choose up to 3 Life Force appeals to tap into (these drive human behavior)
            </p>

            <div className="grid grid-cols-2 gap-3 mb-8">
              {LIFE_FORCE_8.map((lf) => {
                const dbId = LIFE_FORCE_DB_MAP[lf.id];
                const isSelected = selectedLifeForces.includes(dbId);
                const isDisabled = !isSelected && selectedLifeForces.length >= 3;

                return (
                  <button
                    key={lf.id}
                    onClick={() => toggleLifeForce(dbId)}
                    disabled={isDisabled}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      isSelected
                        ? 'border-[#171717] bg-[#F9FAFB]'
                        : isDisabled
                        ? 'border-[rgba(34,42,53,0.06)] bg-[#F3F4F6] opacity-50 cursor-not-allowed'
                        : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-medium text-[#171717] mb-1 text-sm">{lf.name}</h3>
                        <p className="text-xs text-[#374151] line-clamp-2">{lf.description}</p>
                      </div>
                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-[#171717] flex items-center justify-center flex-shrink-0">
                          <Check className="h-3 w-3 text-white" />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Tone Selection */}
            <div className="border-t border-[rgba(34,42,53,0.06)] pt-6">
              <h3 className="font-medium text-[#171717] mb-4">Tone</h3>
              <div className="grid grid-cols-4 gap-3">
                {[
                  { id: 'warm', label: 'Warm', desc: 'Friendly, supportive' },
                  { id: 'direct', label: 'Direct', desc: 'No-nonsense' },
                  { id: 'gentle', label: 'Gentle', desc: 'Soft, nurturing' },
                  { id: 'authoritative', label: 'Authoritative', desc: 'Expert confidence' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTone(t.id as ToneType)}
                    className={`p-3 rounded-xl border-2 text-center transition-all ${
                      tone === t.id
                        ? 'border-[#171717] bg-[#171717]/5'
                        : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    }`}
                  >
                    <p className="font-medium text-sm text-[#171717]">{t.label}</p>
                    <p className="text-xs text-[#9CA3AF]">{t.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Additional Context */}
            <div className="border-t border-[rgba(34,42,53,0.06)] pt-6 mt-6">
              <label className="block text-sm font-medium text-[#171717] mb-2">
                Additional Context (Optional)
              </label>
              <textarea
                value={additionalContext}
                onChange={(e) => setAdditionalContext(e.target.value)}
                placeholder="Any specific requirements, audience details, or notes for the AI..."
                rows={3}
                className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20 resize-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Results */}
      {step === 4 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-[#171717]">
              Generated Scripts ({generatedScripts.length})
            </h2>
            <button
              onClick={() => {
                setGeneratedScripts([]);
                setStep(1);
              }}
              className="text-sm text-[#374151] hover:text-[#171717] flex items-center gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Start Over
            </button>
          </div>

          {generatedScripts.map((script, index) => {
            const avgScore = Math.round(
              ((script.validation_scores.hook_score +
                script.validation_scores.mental_movie_score +
                script.validation_scores.reframe_score +
                script.validation_scores.emotion_score +
                script.validation_scores.voice_match_score) /
                5) *
                10
            ) / 10;

            const typeInfo = SCRIPT_TYPE_INFO[script.script_type as ScriptType];

            return (
              <div
                key={index}
                className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden"
              >
                <div className="p-6 border-b border-[rgba(34,42,53,0.06)]">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <span className="px-2 py-1 bg-[#F3F4F6] text-[#374151] text-xs font-medium rounded-lg">
                        {typeInfo?.name || script.script_type}
                      </span>
                      <h3 className="text-lg font-semibold text-[#171717] mt-2">{script.title}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 bg-amber-100 text-amber-700 text-sm font-medium rounded-lg">
                        Score: {avgScore}/10
                      </span>
                    </div>
                  </div>

                  {/* Scores */}
                  <div className="grid grid-cols-5 gap-2 mb-4">
                    {[
                      { label: 'Hook', score: script.validation_scores.hook_score },
                      { label: 'Mental Movie', score: script.validation_scores.mental_movie_score },
                      { label: 'Reframe', score: script.validation_scores.reframe_score },
                      { label: 'Emotion', score: script.validation_scores.emotion_score },
                      { label: 'Voice', score: script.validation_scores.voice_match_score },
                    ].map((s) => (
                      <div key={s.label} className="text-center">
                        <p className="text-xs text-[#9CA3AF]">{s.label}</p>
                        <p className="text-sm font-semibold text-[#171717]">{s.score}</p>
                      </div>
                    ))}
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-2">
                    {script.life_force_appeals.map((lf) => {
                      const info = LIFE_FORCE_INFO[lf as LifeForceDesire];
                      return (
                        <span
                          key={lf}
                          className="px-2 py-1 bg-[#F3F4F6] text-[#374151] text-xs rounded-lg"
                        >
                          <Heart className="h-3 w-3 inline mr-1" />
                          {info?.name || lf}
                        </span>
                      );
                    })}
                    {script.mental_movies.map((mm, i) => (
                      <span
                        key={i}
                        className="px-2 py-1 bg-[#F3F4F6] text-[#374151] text-xs rounded-lg"
                      >
                        <Target className="h-3 w-3 inline mr-1" />
                        {mm}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Script Content */}
                <div className="p-6 bg-[#F9FAFB] space-y-4">
                  <div>
                    <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Hook
                    </p>
                    <p className="text-[#171717]">{script.hook}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Body
                    </p>
                    <p className="text-[#171717] whitespace-pre-wrap">{script.body}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Close
                    </p>
                    <p className="text-[#171717]">{script.close}</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="p-4 border-t border-[rgba(34,42,53,0.06)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => copyToClipboard(script.full_script)}
                      className="px-4 py-2 text-sm text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-lg transition-all flex items-center gap-2"
                    >
                      <Copy className="h-4 w-4" />
                      Copy Script
                    </button>
                  </div>
                  <button
                    onClick={() => handleSaveScript(script)}
                    disabled={isSaving}
                    className="px-5 py-2.5 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2 disabled:opacity-50"
                  >
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save Script
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Navigation */}
      {step < 4 && (
        <div className="flex items-center justify-between mt-8">
          <button
            onClick={() => setStep(step - 1)}
            disabled={step === 1}
            className="px-5 py-3 text-[#374151] hover:text-[#171717] text-sm font-medium rounded-xl transition-all disabled:opacity-50"
          >
            Back
          </button>

          {step < 3 ? (
            <button
              onClick={() => setStep(step + 1)}
              disabled={!canProceed()}
              className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 flex items-center gap-2"
            >
              Continue
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={handleGenerate}
              disabled={!canProceed() || isGenerating}
              className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Scripts
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
