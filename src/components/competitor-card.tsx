'use client';

import { useState } from 'react';
import {
  Users,
  ChevronDown,
  ChevronUp,
  Instagram,
  Youtube,
  Twitter,
  Globe,
  CheckCircle,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

interface CompetitorAnalysis {
  name: string;
  platform: string;
  followers: string;
  description: string;
  strengths: string[];
  weaknesses: string[];
  contentStyle: string;
}

interface CompetitorCardProps {
  competitor: CompetitorAnalysis;
  index: number;
}

function getPlatformIcon(platform: string) {
  const platformLower = platform.toLowerCase();
  if (platformLower.includes('instagram')) return <Instagram className="h-4 w-4" />;
  if (platformLower.includes('youtube')) return <Youtube className="h-4 w-4" />;
  if (platformLower.includes('twitter') || platformLower.includes('x')) return <Twitter className="h-4 w-4" />;
  if (platformLower.includes('tiktok')) return <span className="text-sm">🎵</span>;
  return <Globe className="h-4 w-4" />;
}

function getPlatformColor(platform: string): string {
  const platformLower = platform.toLowerCase();
  if (platformLower.includes('instagram')) return 'bg-gradient-to-r from-gray-700 to-pink-500';
  if (platformLower.includes('youtube')) return 'bg-red-500';
  if (platformLower.includes('twitter') || platformLower.includes('x')) return 'bg-black';
  if (platformLower.includes('tiktok')) return 'bg-gradient-to-r from-cyan-500 to-pink-500';
  return 'bg-[#6B7280]';
}

export function CompetitorCard({ competitor, index }: CompetitorCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-white rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden hover:shadow-sm transition-all">
      {/* Header */}
      <div
        className="p-4 cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {/* Avatar placeholder */}
            <div className={`w-10 h-10 rounded-full ${getPlatformColor(competitor.platform)} flex items-center justify-center text-white font-bold text-sm`}>
              {competitor.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h4 className="font-medium text-[#171717] truncate">{competitor.name}</h4>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F9FAFB] rounded text-[10px] text-[#6B7280]">
                  {getPlatformIcon(competitor.platform)}
                  {competitor.platform}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <Users className="h-3 w-3 text-[#9CA3AF]" />
                <span className="text-xs text-[#6B7280]">{competitor.followers}</span>
              </div>
            </div>
          </div>
          <button className="p-1 hover:bg-[#F9FAFB] rounded-lg transition-all">
            {isExpanded ? (
              <ChevronUp className="h-4 w-4 text-[#9CA3AF]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#9CA3AF]" />
            )}
          </button>
        </div>

        <p className="text-xs text-[#6B7280] mt-2 line-clamp-2">{competitor.description}</p>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-[rgba(34,42,53,0.06)] pt-4">
          {/* Content Style */}
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Sparkles className="h-3.5 w-3.5 text-[#6B7280]" />
              <span className="text-xs font-medium text-[#171717]">Content Style</span>
            </div>
            <p className="text-xs text-[#6B7280] bg-[#F9FAFB] rounded-lg p-2.5">
              {competitor.contentStyle}
            </p>
          </div>

          {/* Strengths & Weaknesses */}
          <div className="grid grid-cols-2 gap-3">
            {/* Strengths */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                <span className="text-xs font-medium text-[#171717]">Strengths</span>
              </div>
              <ul className="space-y-1.5">
                {competitor.strengths.map((strength, i) => (
                  <li
                    key={i}
                    className="text-[10px] text-[#6B7280] flex items-start gap-1.5"
                  >
                    <span className="text-green-500 mt-0.5">+</span>
                    <span>{strength}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Weaknesses */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <AlertCircle className="h-3.5 w-3.5 text-red-500" />
                <span className="text-xs font-medium text-[#171717]">Gaps</span>
              </div>
              <ul className="space-y-1.5">
                {competitor.weaknesses.map((weakness, i) => (
                  <li
                    key={i}
                    className="text-[10px] text-[#6B7280] flex items-start gap-1.5"
                  >
                    <span className="text-red-500 mt-0.5">-</span>
                    <span>{weakness}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Grid of competitor cards
export function CompetitorGrid({ competitors }: { competitors: CompetitorAnalysis[] }) {
  if (!competitors || competitors.length === 0) {
    return (
      <div className="text-center py-8 bg-[#F9FAFB] rounded-xl">
        <Users className="h-8 w-8 mx-auto text-[#9CA3AF] mb-2" />
        <p className="text-sm text-[#6B7280]">No competitors analyzed yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {competitors.map((competitor, index) => (
        <CompetitorCard key={index} competitor={competitor} index={index} />
      ))}
    </div>
  );
}

export default CompetitorCard;
