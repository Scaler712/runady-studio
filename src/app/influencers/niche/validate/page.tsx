'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/app-layout';
import { NicheValidator, type ValidationResult } from '@/components/niche-validator';
import { ArrowLeft, Target, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { createNicheValidation } from '@/lib/supabase/influencers';

export default function NicheValidateWizardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Save validation to Supabase
  const handleSave = useCallback(
    async (result: ValidationResult) => {
      if (!user) {
        setSaveError('You must be logged in to save validations');
        return;
      }

      setIsSaving(true);
      setSaveError(null);

      try {
        // Map the validation result to our database schema
        const validation = await createNicheValidation({
          user_id: user.id,
          workspace_id: workspaceId ?? undefined,
          niche_idea: result.nicheIdea,
          category: result.category,
          specific_transformation_score: result.criteria?.specificTransformation?.score ?? null,
          daily_pain_score: result.criteria?.dailyPainPoints?.score ?? null,
          age_demographic_score: result.criteria?.demographicFit?.score ?? null,
          monetization_score: result.criteria?.monetizationPath?.score ?? null,
          offer_fit_score: result.criteria?.naturalOfferFit?.score ?? null,
          overall_score: result.overallScore,
          strengths: result.strengths || [],
          weaknesses: result.weaknesses || [],
          opportunities: result.opportunities || [],
          competitor_analysis: result.competitors?.map((c: { name: string; platform?: string; followers?: string | number; description?: string; strengths?: string[]; weaknesses?: string[]; contentStyle?: string }) => ({
            name: c.name,
            niche: result.category,
            followers: typeof c.followers === 'string' ? parseInt(c.followers.replace(/[^0-9]/g, '')) || 0 : c.followers,
            content_style: c.contentStyle,
            strengths: c.strengths,
            weaknesses: c.weaknesses,
          })) || [],
          recommended_angles: result.angles || [],
          ai_feedback: result.summary,
          status: result.verdict === 'excellent' || result.verdict === 'good' ? 'validated' : 'pending',
        });

        if (validation) {
          // Navigate back to hub
          router.push('/influencers/niche');
        } else {
          setSaveError('Failed to save validation. Please try again.');
        }
      } catch (err) {
        console.error('Failed to save validation:', err);
        setSaveError(err instanceof Error ? err.message : 'Failed to save validation');
      } finally {
        setIsSaving(false);
      }
    },
    [router, user]
  );

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Link
              href="/influencers/niche"
              className="p-2 hover:bg-[#F3F4F6] rounded-lg transition-all"
            >
              <ArrowLeft className="h-5 w-5 text-[#374151]" />
            </Link>
            <h1 className="text-3xl font-semibold text-[#171717] tracking-tight">
              Validate New Niche
            </h1>
          </div>
          <p className="text-[#374151] ml-11">
            Test your niche idea against 5 proven validation criteria
          </p>
        </div>

        {/* Wizard */}
        <NicheValidator
          onValidationComplete={(result) => {
            console.log('Validation complete:', result);
          }}
          onSave={handleSave}
        />

        {/* Help Section */}
        <div className="mt-12 grid md:grid-cols-3 gap-4">
          <div className="bg-[#F3F4F6] rounded-xl p-5 border border-[rgba(34,42,53,0.06)]">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
                <span className="text-green-600 font-bold text-sm">1</span>
              </div>
              <h3 className="font-semibold text-[#171717] text-sm">Be Specific</h3>
            </div>
            <p className="text-xs text-[#374151]">
              "Weight loss" is too broad. "Weight loss for busy moms over 40 using 15-minute home workouts" is specific and validatable.
            </p>
          </div>

          <div className="bg-[#F3F4F6] rounded-xl p-5 border border-[rgba(34,42,53,0.06)]">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                <span className="text-blue-600 font-bold text-sm">2</span>
              </div>
              <h3 className="font-semibold text-[#171717] text-sm">Focus on Transformation</h3>
            </div>
            <p className="text-xs text-[#374151]">
              Your niche should promise a clear before/after transformation. People pay for results, not information.
            </p>
          </div>

          <div className="bg-[#F3F4F6] rounded-xl p-5 border border-[rgba(34,42,53,0.06)]">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] flex items-center justify-center">
                <span className="text-[#374151] font-bold text-sm">3</span>
              </div>
              <h3 className="font-semibold text-[#171717] text-sm">Target Buyers</h3>
            </div>
            <p className="text-xs text-[#374151]">
              Adults 30+ with disposable income are ideal. They have money and are willing to invest in solving their problems.
            </p>
          </div>
        </div>

        {/* Example Niches */}
        <div className="mt-8 p-6 bg-white rounded-xl border border-[rgba(34,42,53,0.06)]">
          <h3 className="font-semibold text-[#171717] text-sm mb-4 flex items-center gap-2">
            <Target className="h-4 w-4 text-[#374151]" />
            Example High-Scoring Niches
          </h3>
          <div className="grid md:grid-cols-2 gap-3">
            {[
              {
                niche: 'Helping corporate professionals manage anxiety through 5-minute mindfulness exercises',
                category: 'Spiritual/Wellness',
                whyGood: 'Specific transformation, daily pain, 30+ demographic with money',
              },
              {
                niche: 'Teaching women over 45 to rebuild confidence after divorce through daily affirmations',
                category: 'Relationships',
                whyGood: 'Clear transformation, intense pain point, high willingness to pay',
              },
              {
                niche: 'Helping remote workers create productive home office routines in 30 days',
                category: 'Personal Development',
                whyGood: 'Measurable outcome, daily struggle, professional demographic',
              },
              {
                niche: 'Guiding new investors over 35 to build their first $10K portfolio',
                category: 'Business/Money',
                whyGood: 'Specific goal, recurring interest, clear monetization path',
              },
            ].map((example, i) => (
              <div key={i} className="p-4 bg-[#F3F4F6] rounded-lg">
                <p className="text-sm text-[#171717] font-medium mb-1">{example.niche}</p>
                <p className="text-[10px] text-[#9CA3AF] mb-2">{example.category}</p>
                <p className="text-xs text-green-600">{example.whyGood}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
