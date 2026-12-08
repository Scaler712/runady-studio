import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

export interface NicheValidationCriteria {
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

export interface CompetitorAnalysis {
  name: string;
  platform: string;
  followers: string;
  description: string;
  strengths: string[];
  weaknesses: string[];
  contentStyle: string;
}

export interface NicheValidationResult {
  overallScore: number;
  verdict: 'excellent' | 'good' | 'needs_work' | 'risky';
  criteria: NicheValidationCriteria;
  competitors: CompetitorAnalysis[];
  angles: string[];
  positioning: string[];
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  summary: string;
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const userKeys = await getUserApiKeysFromDB(request.userId);
    const openaiResult = requireApiKey(userKeys, 'openai', 'OpenAI');
    if (!openaiResult.valid) {
      return NextResponse.json({ error: openaiResult.error }, { status: 400 });
    }
    const openai = new OpenAI({ apiKey: openaiResult.key });

    const body = await request.json();
    const { action, nicheIdea, category } = body;

    if (action === 'validate') {
    {
        return await validateNiche(openai, nicheIdea, category);
      }
    }

    if (action === 'analyze-competitors') {
    {
        return await analyzeCompetitors(openai, nicheIdea, category);
      }
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Niche validation error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Validation failed' },
      { status: 500 }
    );
  }
});

async function validateNiche(openai: OpenAI, nicheIdea: string, category: string): Promise<NextResponse> {
  const systemPrompt = `You are an expert AI influencer niche validator. Analyze niches for AI influencer potential based on these 5 critical criteria:

1. SPECIFIC TRANSFORMATION (not vague "better life")
   - Does this niche promise a clear, measurable transformation?
   - Can you track progress (lost 20lbs, saved $5000, found peace)?
   - Score 1-10 based on specificity

2. DAILY PAIN POINTS (recurring struggles)
   - Does the audience experience this problem daily or weekly?
   - Is the pain immediate and relatable?
   - Score 1-10 based on frequency and intensity

3. 30+ AGE DEMOGRAPHIC (has money to spend)
   - Is this primarily appealing to adults 30+ with disposable income?
   - Do they have money and willingness to pay for solutions?
   - Score 1-10 based on purchasing power

4. CLEAR MONETIZATION PATH
   - Can you sell courses, coaching, community memberships?
   - Are there proven monetization models in this space?
   - Score 1-10 based on revenue potential

5. NATURAL OFFER FIT
   - Does a paid offer feel natural in this niche?
   - Would the audience expect and welcome paid solutions?
   - Score 1-10 based on offer-market fit

Return your analysis as JSON with this exact structure:
{
  "overallScore": <number 1-100>,
  "verdict": "<excellent|good|needs_work|risky>",
  "criteria": {
    "specificTransformation": {
      "score": <1-10>,
      "analysis": "<detailed analysis>",
      "examples": ["<example transformation 1>", "<example transformation 2>"]
    },
    "dailyPainPoints": {
      "score": <1-10>,
      "analysis": "<detailed analysis>",
      "examples": ["<pain point 1>", "<pain point 2>"]
    },
    "demographicFit": {
      "score": <1-10>,
      "analysis": "<detailed analysis>",
      "targetAge": "<primary age range>",
      "hasMoney": <true|false>
    },
    "monetizationPath": {
      "score": <1-10>,
      "analysis": "<detailed analysis>",
      "paths": ["<monetization path 1>", "<monetization path 2>"]
    },
    "naturalOfferFit": {
      "score": <1-10>,
      "analysis": "<detailed analysis>",
      "offerIdeas": ["<offer idea 1>", "<offer idea 2>"]
    }
  },
  "angles": ["<positioning angle 1>", "<positioning angle 2>", "<positioning angle 3>"],
  "positioning": ["<unique positioning strategy 1>", "<unique positioning strategy 2>"],
  "strengths": ["<strength 1>", "<strength 2>"],
  "weaknesses": ["<weakness 1>", "<weakness 2>"],
  "opportunities": ["<opportunity 1>", "<opportunity 2>"],
  "summary": "<2-3 sentence summary of the niche's viability>"
}`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Validate this niche for an AI influencer:

Niche Idea: ${nicheIdea}
Category: ${category}

Analyze against all 5 criteria and provide a comprehensive validation report.`,
      },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.7,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('No response from AI');
  }

  const validation = JSON.parse(content) as NicheValidationResult;

  // Now get competitor analysis
  const competitorsResponse = await analyzeCompetitorsInternal(openai, nicheIdea, category);
  validation.competitors = competitorsResponse;

  return NextResponse.json(validation);
}

async function analyzeCompetitorsInternal(openai: OpenAI, nicheIdea: string, category: string): Promise<CompetitorAnalysis[]> {
  const systemPrompt = `You are an expert at analyzing the AI influencer landscape. Find and analyze potential competitors or similar AI influencers in a given niche.

Return your analysis as JSON with this exact structure:
{
  "competitors": [
    {
      "name": "<competitor name or archetype>",
      "platform": "<primary platform>",
      "followers": "<estimated follower range>",
      "description": "<brief description of their content>",
      "strengths": ["<strength 1>", "<strength 2>"],
      "weaknesses": ["<weakness 1>", "<weakness 2>"],
      "contentStyle": "<description of their content style>"
    }
  ]
}

If there are no direct AI influencer competitors, analyze:
1. Human influencers in the space that could be emulated
2. Content gaps that an AI influencer could fill
3. Emerging AI influencer archetypes in adjacent niches`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Find AI influencer competitors or similar content creators in this niche:

Niche: ${nicheIdea}
Category: ${category}

Identify 3-5 competitors or archetypes to analyze.`,
      },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.7,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    return [];
  }

  const result = JSON.parse(content);
  return result.competitors || [];
}

async function analyzeCompetitors(openai: OpenAI, nicheIdea: string, category: string): Promise<NextResponse> {
  const competitors = await analyzeCompetitorsInternal(openai, nicheIdea, category);
  return NextResponse.json({ competitors });
}
