'use client';

import { useMemo } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface CriteriaScore {
  score: number;
  analysis: string;
}

interface NicheScoreCardProps {
  overallScore: number;
  verdict: 'excellent' | 'good' | 'needs_work' | 'risky';
  criteria: {
    specificTransformation: CriteriaScore & { examples: string[] };
    dailyPainPoints: CriteriaScore & { examples: string[] };
    demographicFit: CriteriaScore & { targetAge: string; hasMoney: boolean };
    monetizationPath: CriteriaScore & { paths: string[] };
    naturalOfferFit: CriteriaScore & { offerIdeas: string[] };
  };
}

const criteriaLabels = {
  specificTransformation: 'Specific Transformation',
  dailyPainPoints: 'Daily Pain Points',
  demographicFit: '30+ Demographics',
  monetizationPath: 'Monetization Path',
  naturalOfferFit: 'Natural Offer Fit',
};

const criteriaIcons = {
  specificTransformation: '🎯',
  dailyPainPoints: '😰',
  demographicFit: '💰',
  monetizationPath: '📈',
  naturalOfferFit: '🤝',
};

function getScoreColor(score: number): string {
  if (score >= 8) return 'text-green-600';
  if (score >= 5) return 'text-yellow-600';
  return 'text-red-500';
}

function getScoreBgColor(score: number): string {
  if (score >= 8) return 'bg-green-500';
  if (score >= 5) return 'bg-yellow-500';
  return 'bg-red-500';
}

function getScoreLightBgColor(score: number): string {
  if (score >= 8) return 'bg-green-50 border-green-200';
  if (score >= 5) return 'bg-yellow-50 border-yellow-200';
  return 'bg-red-50 border-red-200';
}

function getVerdictStyle(verdict: string): { bg: string; text: string; label: string } {
  switch (verdict) {
    case 'excellent':
      return { bg: 'bg-green-100', text: 'text-green-800', label: 'Excellent Opportunity' };
    case 'good':
      return { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Good Potential' };
    case 'needs_work':
      return { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Needs Refinement' };
    case 'risky':
      return { bg: 'bg-red-100', text: 'text-red-800', label: 'High Risk' };
    default:
      return { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Unknown' };
  }
}

export function NicheScoreCard({ overallScore, verdict, criteria }: NicheScoreCardProps) {
  const verdictStyle = getVerdictStyle(verdict);

  // Calculate radar chart points
  const radarData = useMemo(() => {
    const criteriaKeys = Object.keys(criteria) as (keyof typeof criteria)[];
    const centerX = 100;
    const centerY = 100;
    const maxRadius = 80;
    const angleStep = (2 * Math.PI) / criteriaKeys.length;

    // Points for the score polygon
    const scorePoints = criteriaKeys.map((key, index) => {
      const score = criteria[key].score;
      const radius = (score / 10) * maxRadius;
      const angle = index * angleStep - Math.PI / 2;
      return {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      };
    });

    // Points for the max polygon (background)
    const maxPoints = criteriaKeys.map((_, index) => {
      const angle = index * angleStep - Math.PI / 2;
      return {
        x: centerX + maxRadius * Math.cos(angle),
        y: centerY + maxRadius * Math.sin(angle),
      };
    });

    // Labels positions
    const labelPoints = criteriaKeys.map((key, index) => {
      const angle = index * angleStep - Math.PI / 2;
      const labelRadius = maxRadius + 25;
      return {
        x: centerX + labelRadius * Math.cos(angle),
        y: centerY + labelRadius * Math.sin(angle),
        key,
        score: criteria[key].score,
      };
    });

    return { scorePoints, maxPoints, labelPoints, centerX, centerY };
  }, [criteria]);

  const scorePolygonPath = radarData.scorePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';
  const maxPolygonPath = radarData.maxPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';

  return (
    <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
      {/* Header with Overall Score */}
      <div className="p-6 border-b border-[rgba(34,42,53,0.06)]">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-[#171717]">Niche Score</h3>
            <p className="text-sm text-[#6B7280]">Based on 5 validation criteria</p>
          </div>
          <div className="text-right">
            <div className={`text-4xl font-bold ${getScoreColor(overallScore / 10)}`}>
              {overallScore}
            </div>
            <div className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${verdictStyle.bg} ${verdictStyle.text} mt-1`}>
              {verdictStyle.label}
            </div>
          </div>
        </div>
      </div>

      {/* Radar Chart */}
      <div className="p-6 bg-[#FCFCFC]">
        <svg viewBox="0 0 200 200" className="w-full max-w-[280px] mx-auto">
          {/* Grid circles */}
          {[0.25, 0.5, 0.75, 1].map((ratio) => (
            <circle
              key={ratio}
              cx={radarData.centerX}
              cy={radarData.centerY}
              r={80 * ratio}
              fill="none"
              stroke="#E5E5E5"
              strokeWidth="1"
            />
          ))}

          {/* Grid lines */}
          {radarData.maxPoints.map((point, index) => (
            <line
              key={index}
              x1={radarData.centerX}
              y1={radarData.centerY}
              x2={point.x}
              y2={point.y}
              stroke="#E5E5E5"
              strokeWidth="1"
            />
          ))}

          {/* Max polygon background */}
          <path d={maxPolygonPath} fill="#F0F0F0" stroke="#DCDCDC" strokeWidth="1" />

          {/* Score polygon */}
          <path
            d={scorePolygonPath}
            fill="rgba(16, 185, 129, 0.2)"
            stroke="#10B981"
            strokeWidth="2"
          />

          {/* Score points */}
          {radarData.scorePoints.map((point, index) => (
            <circle
              key={index}
              cx={point.x}
              cy={point.y}
              r="4"
              fill="#10B981"
            />
          ))}

          {/* Labels */}
          {radarData.labelPoints.map((point) => (
            <g key={point.key}>
              <text
                x={point.x}
                y={point.y - 8}
                textAnchor="middle"
                className="text-[8px] font-medium fill-[#171717]"
              >
                {criteriaIcons[point.key]}
              </text>
              <text
                x={point.x}
                y={point.y + 6}
                textAnchor="middle"
                className={`text-[10px] font-semibold ${getScoreColor(point.score)}`}
                fill="currentColor"
              >
                {point.score}/10
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* Criteria Breakdown */}
      <div className="p-6 space-y-4">
        <h4 className="font-semibold text-[#171717] text-sm mb-3">Score Breakdown</h4>

        {(Object.keys(criteria) as (keyof typeof criteria)[]).map((key) => {
          const item = criteria[key];
          const score = item.score;

          return (
            <div
              key={key}
              className={`p-4 rounded-xl border ${getScoreLightBgColor(score)}`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{criteriaIcons[key]}</span>
                  <span className="font-medium text-sm text-[#171717]">
                    {criteriaLabels[key]}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-20 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${getScoreBgColor(score)}`}
                      style={{ width: `${score * 10}%` }}
                    />
                  </div>
                  <span className={`font-bold text-sm ${getScoreColor(score)}`}>
                    {score}/10
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#6B7280]">{item.analysis}</p>

              {/* Extra details based on criteria type */}
              {'examples' in item && item.examples && item.examples.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {item.examples.map((example, i) => (
                    <span
                      key={i}
                      className="inline-block px-2 py-0.5 bg-white/50 rounded text-[10px] text-[#6B7280]"
                    >
                      {example}
                    </span>
                  ))}
                </div>
              )}

              {'paths' in item && item.paths && item.paths.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {item.paths.map((path, i) => (
                    <span
                      key={i}
                      className="inline-block px-2 py-0.5 bg-white/50 rounded text-[10px] text-[#6B7280]"
                    >
                      {path}
                    </span>
                  ))}
                </div>
              )}

              {'offerIdeas' in item && item.offerIdeas && item.offerIdeas.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {item.offerIdeas.map((idea, i) => (
                    <span
                      key={i}
                      className="inline-block px-2 py-0.5 bg-white/50 rounded text-[10px] text-[#6B7280]"
                    >
                      {idea}
                    </span>
                  ))}
                </div>
              )}

              {'targetAge' in item && (
                <div className="mt-2 flex items-center gap-2 text-[10px] text-[#6B7280]">
                  <span>Target: {item.targetAge}</span>
                  <span className={item.hasMoney ? 'text-green-600' : 'text-red-500'}>
                    {item.hasMoney ? '💰 Has purchasing power' : '⚠️ Limited budget'}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Compact version for history lists
export function NicheScoreCardCompact({
  overallScore,
  verdict,
  nicheIdea,
  category,
  createdAt,
  onClick,
}: {
  overallScore: number;
  verdict: string;
  nicheIdea: string;
  category: string;
  createdAt: string;
  onClick?: () => void;
}) {
  const verdictStyle = getVerdictStyle(verdict);

  return (
    <button
      onClick={onClick}
      className="w-full p-4 bg-white rounded-xl border border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)] hover:shadow-sm transition-all text-left"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-[#171717] truncate">{nicheIdea}</h4>
          <p className="text-xs text-[#9CA3AF] mt-0.5">{category}</p>
        </div>
        <div className="text-right flex-shrink-0">
          <div className={`text-xl font-bold ${getScoreColor(overallScore / 10)}`}>
            {overallScore}
          </div>
          <div className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${verdictStyle.bg} ${verdictStyle.text}`}>
            {verdictStyle.label}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3 mt-3">
        <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${getScoreBgColor(overallScore / 10)}`}
            style={{ width: `${overallScore}%` }}
          />
        </div>
        <span className="text-[10px] text-[#9CA3AF] flex-shrink-0">{createdAt}</span>
      </div>
    </button>
  );
}

export default NicheScoreCard;
