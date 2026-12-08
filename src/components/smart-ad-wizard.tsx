'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Loader2,
  Check,
  Sparkles,
  Target,
  Palette,
  Lightbulb,
  Copy,
  Download,
  Plus,
  Minus,
  Globe,
  RefreshCw,
  Image as ImageIcon,
  X,
  Info,
  ChevronDown,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CORE_ANGLES, type AnglePattern } from '@/lib/knowledge/angles';
import { VISUAL_STYLES, type VisualStyle } from '@/lib/knowledge/styles';
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/context/workspace-context";
import { createGeneration } from '@/lib/supabase/generations';

// ============================================================================
// Types
// ============================================================================

interface SmartAdWizardProps {
  onCreativesGenerated?: (creatives: GeneratedCreative[]) => void;
  campaignName?: string;
  campaignColor?: string;
  onCampaignClear?: () => void;
  initialUrl?: string;
}

export interface GeneratedCreative {
  id: string;
  angle: string;
  style: string;
  headline: string;
  headlineVariations: string[];
  primaryText: string;
  primaryTextVariations: string[];
  cta: string;
  ctaVariations: string[];
  visualDescription: string;
  imageUrl?: string;
  imageTaskId?: string;
  imageStatus?: 'pending' | 'generating' | 'completed' | 'failed';
}

interface ProductInput {
  url: string;
  description: string;
  industry: Industry;
  targetAudience: string;
  brandVoice: string;
}

interface AnalysisResult {
  productSummary: string;
  keyBenefits: string[];
  targetAudienceInsights: string;
  suggestedAngles: string[];
  suggestedStyles: string[];
}

interface CreativeSelection {
  angles: AnglePattern[];
  styles: VisualStyle[];
  variationCount: number;
}

type Industry =
  | 'courses'
  | 'saas'
  | 'coaching'
  | 'health'
  | 'lifestyle'
  | 'b2b'
  | 'ecommerce'
  | 'local_services';

const INDUSTRIES: { id: Industry; label: string }[] = [
  { id: 'courses', label: 'Courses & Education' },
  { id: 'saas', label: 'SaaS & Software' },
  { id: 'coaching', label: 'Coaching & Consulting' },
  { id: 'health', label: 'Health & Wellness' },
  { id: 'lifestyle', label: 'Lifestyle & Personal' },
  { id: 'b2b', label: 'B2B Services' },
  { id: 'ecommerce', label: 'E-commerce' },
  { id: 'local_services', label: 'Local Services' },
];

// ============================================================================
// Subcomponents
// ============================================================================

interface CustomSelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  disabled?: boolean;
  className?: string;
  size?: 'sm' | 'md';
  dropUp?: boolean;
}

function CustomSelect({ value, onChange, options, disabled, className = '', size = 'md', dropUp = false }: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selectedLabel = options.find(o => o.value === value)?.label || value;

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const py = size === 'sm' ? 'py-1.5' : 'py-2';

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        className={`w-full flex items-center justify-between gap-2 px-3 ${py} text-[13px] bg-transparent text-[#171717] font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none transition-all`}
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-[#9CA3AF] flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className={`absolute left-0 right-0 z-50 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.08)] py-1 max-h-48 overflow-y-auto ${
          dropUp ? 'bottom-full mb-1' : 'top-full mt-1'
        }`}>
          {options.map(option => (
            <button
              key={option.value}
              type="button"
              onClick={() => { onChange(option.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-[13px] transition-colors ${
                option.value === value
                  ? 'bg-[#F3F4F6] text-[#171717] font-medium'
                  : 'text-[#6B7280] hover:bg-[#F9FAFB]'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Aspect ratio icon — proportional rectangle outline
function RatioIcon({ ratio, className = '' }: { ratio: string; className?: string }) {
  // Base size 20px, scale proportions accordingly
  const dims: Record<string, { w: number; h: number }> = {
    '1:1':  { w: 16, h: 16 },
    '4:5':  { w: 14, h: 17 },
    '9:16': { w: 11, h: 19 },
    '16:9': { w: 19, h: 11 },
    '2:3':  { w: 13, h: 19 },
  };
  const d = dims[ratio] || { w: 16, h: 16 };
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className={className}>
      <rect
        x={(20 - d.w) / 2}
        y={(20 - d.h) / 2}
        width={d.w}
        height={d.h}
        rx={2}
        stroke="currentColor"
        strokeWidth={1.5}
        fill="none"
      />
    </svg>
  );
}

const ASPECT_RATIOS = [
  { value: '1:1', label: '1:1' },
  { value: '9:16', label: '9:16' },
  { value: '16:9', label: '16:9' },
  { value: '4:5', label: '4:5' },
  { value: '2:3', label: '2:3' },
] as const;

interface AspectRatioSelectProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

function AspectRatioSelect({ value, onChange, disabled }: AspectRatioSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        className="flex items-center gap-2 px-3 py-1.5 text-[13px] bg-[#F3F4F6] rounded-full text-[#171717] hover:bg-[#E5E7EB] focus:outline-none transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <RatioIcon ratio={value} className="text-[#6B7280]" />
        <span>{value}</span>
        <ChevronDown className={`h-3 w-3 text-[#6B7280] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 bottom-full mb-1 z-50 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.06)] py-1.5 w-36">
          {ASPECT_RATIOS.map(option => (
            <button
              key={option.value}
              type="button"
              onClick={() => { onChange(option.value); setOpen(false); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] transition-colors ${
                option.value === value
                  ? 'text-[#171717] font-medium'
                  : 'text-[#6B7280] hover:bg-[#F9FAFB] hover:text-[#171717]'
              }`}
            >
              <RatioIcon ratio={option.value} className={option.value === value ? 'text-[#171717]' : 'text-[#9CA3AF]'} />
              <span>{option.label}</span>
              {option.value === value && <Check className="h-3.5 w-3.5 ml-auto text-[#171717]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  stepLabels: string[];
}

function StepIndicator({ currentStep, totalSteps, stepLabels }: StepIndicatorProps) {
  return (
    <div className="mb-8">
      {/* Step labels */}
      <div className="flex items-center justify-between mb-3">
        {stepLabels.map((label, i) => {
          const stepNum = i + 1;
          const isActive = stepNum === currentStep;
          const isCompleted = stepNum < currentStep;
          return (
            <span
              key={stepNum}
              className={`text-xs font-medium transition-colors ${
                isActive || isCompleted ? 'text-[#171717]' : 'text-[#D1D5DB]'
              }`}
            >
              {label}
            </span>
          );
        })}
      </div>
      {/* Segmented progress bar */}
      <div className="flex gap-1.5">
        {Array.from({ length: totalSteps }, (_, i) => {
          const stepNum = i + 1;
          const isFilled = stepNum <= currentStep;
          return (
            <div
              key={stepNum}
              className={`h-1 flex-1 rounded-full transition-colors ${
                isFilled ? 'bg-[#171717]' : 'bg-[#D1D5DB]'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}

interface MultiSelectCardProps {
  item: {
    id: string;
    name?: string;
    display_name?: string;
    description?: string;
    when_to_use?: string;
  };
  isSelected: boolean;
  onToggle: () => void;
  type: 'angle' | 'style';
  recommended?: boolean;
}

function MultiSelectCard({ item, isSelected, onToggle, type, recommended }: MultiSelectCardProps) {
  const name = item.name || item.display_name || item.id;
  const description = item.description || item.when_to_use || '';

  const icons = {
    angle: <Target className="h-4 w-4" />,
    style: <Palette className="h-4 w-4" />,
  };

  return (
    <button
      onClick={onToggle}
      className={`w-full p-3.5 rounded-xl text-left transition-all ${
        isSelected
          ? 'bg-[#171717] text-white'
          : 'bg-[#F3F4F6] hover:bg-[#E5E7EB]'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`p-1.5 rounded-lg transition-all ${
            isSelected
              ? 'bg-white/20 text-white'
              : 'bg-white text-[#6B7280]'
          }`}
        >
          {icons[type]}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className={`font-semibold truncate ${isSelected ? 'text-white' : 'text-[#171717]'}`}>{name}</h4>
            {recommended && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isSelected ? 'bg-white/20 text-white' : 'bg-green-100 text-green-700'}`}>
                AI Pick
              </span>
            )}
            {isSelected && (
              <div className="p-0.5 bg-white rounded-full">
                <Check className="h-3 w-3 text-[#171717]" />
              </div>
            )}
          </div>
          <p className={`text-sm mt-1 line-clamp-2 ${isSelected ? 'text-white/70' : 'text-[#6B7280]'}`}>{description}</p>
        </div>
      </div>
    </button>
  );
}


interface EditableCreativeCardProps {
  creative: GeneratedCreative;
  index: number;
  onCopy: (text: string, field: string) => void;
  copiedField: string | null;
  onUpdate: (updated: GeneratedCreative) => void;
}

function CreativeCard({ creative, index, onCopy, copiedField, onUpdate }: EditableCreativeCardProps) {
  const [showVariations, setShowVariations] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedCreative, setEditedCreative] = useState(creative);
  const copyId = `creative-${index}`;

  // Resolve raw IDs to human-readable display names
  const angleName = CORE_ANGLES.find(a => a.id === creative.angle)?.name || creative.angle.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const styleName = VISUAL_STYLES.find(s => s.id === creative.style)?.display_name || creative.style.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  const handleSave = () => {
    onUpdate(editedCreative);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedCreative(creative);
    setIsEditing(false);
  };

  return (
    <div className="p-5 bg-[#F9FAFB] rounded-xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-full bg-[#171717] text-white text-xs flex items-center justify-center font-medium">
            {index + 1}
          </span>
          <span className="text-[11px] text-[#9CA3AF] font-medium tracking-wide uppercase">
            {angleName} × {styleName}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {!isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="text-xs text-[#6B7280] hover:text-[#171717] flex items-center gap-1"
            >
              Edit
            </button>
          )}
          <button
            onClick={() => onCopy(
              `Headline: ${creative.headline}\n\nPrimary Text: ${creative.primaryText}\n\nCTA: ${creative.cta}\n\nVisual: ${creative.visualDescription}`,
              copyId
            )}
            className="text-xs text-[#6B7280] hover:text-[#171717] flex items-center gap-1"
          >
            {copiedField === copyId ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copiedField === copyId ? 'Copied!' : 'Copy All'}
          </button>
        </div>
      </div>

      {/* Headline */}
      <div>
        <p className="text-xs text-[#9CA3AF] mb-1">Headline</p>
        {isEditing ? (
          <input
            type="text"
            value={editedCreative.headline}
            onChange={(e) => setEditedCreative(prev => ({ ...prev, headline: e.target.value }))}
            className="w-full px-3 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-[#171717] font-semibold focus:outline-none focus:border-[#171717]"
          />
        ) : (
          <p className="font-semibold text-[#171717]">{creative.headline}</p>
        )}
        {creative.headlineVariations.length > 0 && showVariations && !isEditing && (
          <div className="mt-2 space-y-1">
            {creative.headlineVariations.map((v, i) => (
              <p key={i} className="text-xs text-[#6B7280] pl-2 border-l-2 border-[rgba(34,42,53,0.06)]">{v}</p>
            ))}
          </div>
        )}
      </div>

      {/* Primary Text */}
      <div>
        <p className="text-xs text-[#9CA3AF] mb-1">Primary Text</p>
        {isEditing ? (
          <textarea
            value={editedCreative.primaryText}
            onChange={(e) => setEditedCreative(prev => ({ ...prev, primaryText: e.target.value }))}
            rows={3}
            className="w-full px-3 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-sm text-[#171717] focus:outline-none focus:border-[#171717] resize-none"
          />
        ) : (
          <p className="text-sm text-[#6B7280]">{creative.primaryText}</p>
        )}
        {creative.primaryTextVariations.length > 0 && showVariations && !isEditing && (
          <div className="mt-2 space-y-2">
            {creative.primaryTextVariations.map((v, i) => (
              <p key={i} className="text-xs text-[#6B7280] pl-2 border-l-2 border-[rgba(34,42,53,0.06)]">{v}</p>
            ))}
          </div>
        )}
      </div>

      {/* CTA */}
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <p className="text-xs text-[#9CA3AF] mb-1">CTA</p>
          {isEditing ? (
            <input
              type="text"
              value={editedCreative.cta}
              onChange={(e) => setEditedCreative(prev => ({ ...prev, cta: e.target.value }))}
              className="px-3 py-1.5 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-sm text-[#171717] focus:outline-none focus:border-[#171717]"
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              <span className="inline-block px-4 py-2 bg-[#171717] text-white rounded-full text-[13px] font-medium">
                {creative.cta}
              </span>
              {creative.ctaVariations.length > 0 && showVariations && (
                creative.ctaVariations.map((v, i) => (
                  <span key={i} className="inline-block px-4 py-2 bg-[#F3F4F6] text-[#6B7280] rounded-full text-[13px]">
                    {v}
                  </span>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Edit actions */}
      {isEditing && (
        <div className="flex gap-2 pt-2">
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-[#171717] text-white rounded-full text-[13px] font-medium hover:bg-[#2A2A2A]"
          >
            Save Changes
          </button>
          <button
            onClick={handleCancel}
            className="px-4 py-2 bg-[#F3F4F6] text-[#6B7280] rounded-full text-[13px] hover:bg-[#E5E7EB]"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Toggle variations */}
      {!isEditing && (creative.headlineVariations.length > 0 || creative.primaryTextVariations.length > 0 || creative.ctaVariations.length > 0) && (
        <button
          onClick={() => setShowVariations(!showVariations)}
          className="text-xs text-[#6B7280] hover:text-[#171717] flex items-center gap-1"
        >
          <RefreshCw className="h-3 w-3" />
          {showVariations ? 'Hide variations' : 'Show variations'}
        </button>
      )}

      {/* Generated Image */}
      {(creative.imageUrl || creative.imageStatus === 'generating') && (
        <div className="pt-3 border-t border-[rgba(34,42,53,0.06)]">
          <p className="text-xs text-[#9CA3AF] mb-2">
            <ImageIcon className="h-3 w-3 inline mr-1" />
            Generated Image
          </p>
          {creative.imageStatus === 'generating' ? (
            <div className="aspect-square bg-[#F3F4F6] rounded-xl flex items-center justify-center">
              <div className="text-center">
                <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#9CA3AF] mb-2" />
                <p className="text-xs text-[#9CA3AF]">Generating image...</p>
              </div>
            </div>
          ) : creative.imageUrl ? (
            <div className="relative group">
              <img
                src={creative.imageUrl}
                alt={`Ad creative ${index + 1}`}
                loading="lazy"
                className="w-full rounded-xl border border-[rgba(34,42,53,0.06)]"
              />
              <a
                href={creative.imageUrl}
                download={`creative-${index + 1}.png`}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute top-2 right-2 p-2 bg-white/90 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Download className="h-4 w-4 text-[#171717]" />
              </a>
            </div>
          ) : creative.imageStatus === 'failed' ? (
            <div className="aspect-square bg-red-50 rounded-xl flex items-center justify-center">
              <p className="text-xs text-red-500">Failed to generate image</p>
            </div>
          ) : null}
        </div>
      )}

      {/* Visual Direction */}
      <div className="pt-3 border-t border-[rgba(34,42,53,0.06)]">
        <p className="text-xs text-[#9CA3AF] mb-1">
          <Lightbulb className="h-3 w-3 inline mr-1" />
          Visual Direction
        </p>
        {isEditing ? (
          <textarea
            value={editedCreative.visualDescription}
            onChange={(e) => setEditedCreative(prev => ({ ...prev, visualDescription: e.target.value }))}
            rows={2}
            className="w-full px-3 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-xs text-[#171717] focus:outline-none focus:border-[#171717] resize-none"
          />
        ) : (
          <p className="text-xs text-[#6B7280]">{creative.visualDescription}</p>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function SmartAdWizard({ onCreativesGenerated, campaignName, campaignColor, onCampaignClear, initialUrl }: SmartAdWizardProps) {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const router = useRouter();

  // Step state
  const [step, setStep] = useState(1);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);
  const totalSteps = 3;
  const stepLabels = ['Product', 'Style', 'Generate'];

  // Loading states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Product Input
  const [productInput, setProductInput] = useState<ProductInput>({
    url: initialUrl || '',
    description: '',
    industry: 'ecommerce',
    targetAudience: '',
    brandVoice: '',
  });

  // Analysis result
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);

  // Step 2: Creative Selection
  const [selection, setSelection] = useState<CreativeSelection>({
    angles: [],
    styles: [],
    variationCount: 3,
  });

  // Step 3: Generated Creatives
  const [creatives, setCreatives] = useState<GeneratedCreative[]>([]);

  // Image generation state
  const [isGeneratingImages, setIsGeneratingImages] = useState(false);
  const [imageAspectRatio, setImageAspectRatio] = useState<string>('1:1');
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Copy state
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // ============================================================================
  // Handlers
  // ============================================================================

  const handleAnalyzeUrl = async () => {
    if (!productInput.url) return;

    setIsAnalyzing(true);
    setError(null);

    try {
      const response = await fetch('/api/generate-smart-ad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze',
          url: productInput.url,
          industry: productInput.industry,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Analysis failed');
      }

      const data = await response.json();
      setAnalysis(data);

      // Auto-fill description if empty
      if (!productInput.description && data.productSummary) {
        setProductInput(prev => ({ ...prev, description: data.productSummary }));
      }

      // Auto-select recommended angles and styles
      if (data.suggestedAngles) {
        const recommendedAngles = CORE_ANGLES.filter(a =>
          data.suggestedAngles.includes(a.id)
        );
        setSelection(prev => ({ ...prev, angles: recommendedAngles }));
      }
      if (data.suggestedStyles) {
        const recommendedStyles = VISUAL_STYLES.filter(s =>
          data.suggestedStyles.includes(s.id)
        );
        setSelection(prev => ({ ...prev, styles: recommendedStyles }));
      }
    } catch (err) {
      console.error('Analysis failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to analyze URL');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const toggleAngle = (angle: AnglePattern) => {
    setSelection(prev => {
      const exists = prev.angles.find(a => a.id === angle.id);
      if (exists) {
        return { ...prev, angles: prev.angles.filter(a => a.id !== angle.id) };
      }
      return { ...prev, angles: [...prev.angles, angle] };
    });
  };

  const toggleStyle = (style: VisualStyle) => {
    setSelection(prev => {
      const exists = prev.styles.find(s => s.id === style.id);
      if (exists) {
        return { ...prev, styles: prev.styles.filter(s => s.id !== style.id) };
      }
      return { ...prev, styles: [...prev.styles, style] };
    });
  };

  const handleGenerate = useCallback(async () => {
    if (selection.angles.length === 0 || selection.styles.length === 0) return;

    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch('/api/generate-smart-ad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate-creatives',
          productDescription: productInput.description,
          productUrl: productInput.url || undefined,
          industry: productInput.industry,
          targetAudience: productInput.targetAudience || 'General audience',
          brandVoice: productInput.brandVoice || 'Professional and friendly',
          angleIds: selection.angles.map(a => a.id),
          styleIds: selection.styles.map(s => s.id),
          variationCount: selection.variationCount,
          analysisContext: analysis || undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Generation failed');
      }

      const data = await response.json();
      setCreatives(data.creatives);
      setStep(3);
    } catch (err) {
      console.error('Generation failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate creatives');
    } finally {
      setIsGenerating(false);
    }
  }, [productInput, selection, analysis]);

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleExportAll = () => {
    const content = creatives.map((c, i) =>
      `=== Creative ${i + 1} ===
Angle: ${c.angle}
Style: ${c.style}

HEADLINE: ${c.headline}
Variations:
${c.headlineVariations.map(v => `  - ${v}`).join('\n')}

PRIMARY TEXT: ${c.primaryText}
Variations:
${c.primaryTextVariations.map(v => `  - ${v}`).join('\n')}

CTA: ${c.cta}
Variations: ${c.ctaVariations.join(', ')}

VISUAL DIRECTION:
${c.visualDescription}
`
    ).join('\n\n');

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ad-creatives.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const canProceed = useCallback(() => {
    switch (step) {
      case 1:
        return productInput.description.trim().length > 10;
      case 2:
        return selection.angles.length > 0 && selection.styles.length > 0;
      case 3:
        return creatives.length > 0;
      default:
        return false;
    }
  }, [step, productInput, selection, creatives]);

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleNext = () => {
    if (step === 1 && canProceed()) {
      setStep(2);
    }
  };

  const handleStartOver = () => {
    setStep(1);
    setCreatives([]);
    setSelection({ angles: [], styles: [], variationCount: 3 });
    setAnalysis(null);
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  // Track task IDs in a ref for polling
  const taskIdsRef = useRef<{ creativeId: string; taskId: string }[]>([]);

  // Poll for image status - uses ref to avoid stale closure issues
  // Also saves completed images to the generations table for history
  const pollImageStatus = useCallback(async () => {
    const taskIds = taskIdsRef.current;
    if (taskIds.length === 0) return;

    let allDone = true;

    for (const task of taskIds) {
      try {
        const response = await fetch(`/api/image-status?taskId=${task.taskId}`);
        const data = await response.json();

        console.log(`[Smart Ad] Polling status for ${task.creativeId}:`, data.status);

        if (data.status === 'completed' && data.imageUrl) {
          // Update the creative with the image URL
          setCreatives(prev => {
            const creative = prev.find(c => c.id === task.creativeId);

            // Save to generations table for history (14 day retention)
            if (user && creative && !creative.imageUrl) {
              createGeneration({
                user_id: user.id,
      workspace_id: workspaceId || undefined,
                type: 'image',
                model: 'nano-banana-2',
                prompt: `${creative.headline} - ${creative.primaryText}`,
                config: {
                  angle: creative.angle,
                  style: creative.style,
                  headline: creative.headline,
                  primaryText: creative.primaryText,
                  cta: creative.cta,
                  visualDescription: creative.visualDescription,
                  source: 'smart-ads',
                },
                status: 'completed',
                output_url: data.imageUrl,
                thumbnail_url: data.imageUrl,
              }).then(gen => {
                if (gen) {
                  console.log(`[Smart Ad] Saved image to history: ${gen.id}`);
                }
              }).catch(err => {
                console.error('[Smart Ad] Failed to save to history:', err);
              });
            }

            return prev.map(c =>
              c.id === task.creativeId
                ? { ...c, imageUrl: data.imageUrl, imageStatus: 'completed' }
                : c
            );
          });
        } else if (data.status === 'failed') {
          setCreatives(prev => prev.map(c =>
            c.id === task.creativeId
              ? { ...c, imageStatus: 'failed' }
              : c
          ));
        } else {
          // Still processing
          allDone = false;
        }
      } catch (err) {
        console.error('Failed to poll image status:', err);
        allDone = false;
      }
    }

    if (allDone) {
      console.log('[Smart Ad] All images completed, stopping polling');
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      taskIdsRef.current = [];
      setIsGeneratingImages(false);
    }
  }, [user]);

  // Handle reference image upload
  const handleReferenceImageUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const newImages: string[] = [];

    for (let i = 0; i < files.length && referenceImages.length + newImages.length < 10; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) continue;

      try {
        // Upload to fal.ai for hosting (or use base64 directly)
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch('/api/fal-upload', {
          method: 'POST',
          body: formData,
        });

        if (response.ok) {
          const data = await response.json();
          if (data.url) {
            newImages.push(data.url);
          }
        }
      } catch (err) {
        console.error('Failed to upload reference image:', err);
      }
    }

    if (newImages.length > 0) {
      setReferenceImages(prev => [...prev, ...newImages].slice(0, 10));
    }
  }, [referenceImages.length]);

  const removeReferenceImage = useCallback((index: number) => {
    setReferenceImages(prev => prev.filter((_, i) => i !== index));
  }, []);

  // Generate images for all creatives
  const handleGenerateImages = useCallback(async () => {
    if (creatives.length === 0) return;

    setIsGeneratingImages(true);
    setError(null);

    // Mark all creatives as pending
    setCreatives(prev => prev.map(c => ({ ...c, imageStatus: 'generating' as const })));

    try {
      const response = await fetch('/api/generate-smart-ad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate-images',
          creatives: creatives.map(c => ({
            id: c.id,
            headline: c.headline,
            primaryText: c.primaryText,
            cta: c.cta,
            visualDescription: c.visualDescription,
            angle: c.angle,
            style: c.style,
          })),
          referenceImages: referenceImages,
          aspectRatio: imageAspectRatio,
          resolution: '2K',
          productContext: productInput.description,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Image generation failed');
      }

      const data = await response.json();

      console.log('[Smart Ad] Image tasks created:', data.taskIds);

      // Store task IDs in ref for polling
      taskIdsRef.current = data.taskIds;

      // Update creatives with task IDs
      setCreatives(prev => prev.map(c => {
        const taskInfo = data.taskIds.find((t: { creativeId: string }) => t.creativeId === c.id);
        return taskInfo
          ? { ...c, imageTaskId: taskInfo.taskId, imageStatus: 'generating' as const }
          : c;
      }));

      // Start polling for image completion
      pollingRef.current = setInterval(() => {
        pollImageStatus();
      }, 3000);

    } catch (err) {
      console.error('Image generation failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate images');
      setCreatives(prev => prev.map(c => ({ ...c, imageStatus: undefined })));
      setIsGeneratingImages(false);
    }
  }, [creatives, imageAspectRatio, referenceImages, productInput.description, pollImageStatus]);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className="w-full">
      {/* ===== Single card ===== */}
      <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)]">

        {/* ---- Card header: title left, actions right, NO border ---- */}
        <div className="flex items-center justify-between px-5 md:px-7 pt-5 pb-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold text-[#171717] leading-none">Smart Ads</h2>
            {/* Info tooltip — vertically centered with title */}
            <div className="relative flex items-center">
              <button
                onClick={() => setShowInfoTooltip(!showInfoTooltip)}
                onBlur={() => setTimeout(() => setShowInfoTooltip(false), 200)}
                className="flex items-center justify-center w-5 h-5 rounded-full text-[#D1D5DB] hover:text-[#6B7280] hover:bg-[#F3F4F6] transition-colors"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
              {showInfoTooltip && (
                <div className="absolute left-0 top-8 z-50 w-64 p-3 bg-[#171717] rounded-xl text-[12px] text-[#D1D5DB] leading-relaxed shadow-lg">
                  <p className="font-medium text-white mb-1">How Smart Ads works</p>
                  <p>Describe your product, paste a URL for AI analysis, then choose ad angles &amp; visual styles to generate creative variations.</p>
                  <div className="absolute -top-1.5 left-2 w-3 h-3 bg-[#171717] rotate-45" />
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Step indicator pill */}
            <div className="flex items-center gap-1">
              {[1, 2, 3].map(s => (
                <div
                  key={s}
                  className={`h-1.5 rounded-full transition-all ${
                    s === step ? 'w-5 bg-[#171717]' : s < step ? 'w-1.5 bg-[#171717]' : 'w-1.5 bg-[#D1D5DB]'
                  }`}
                />
              ))}
            </div>
            {/* Back button */}
            {step > 1 && (
              <button
                onClick={handleBack}
                className="px-3 py-1.5 text-[13px] text-[#6B7280] hover:text-[#171717] flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            {campaignName && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F3F4F6]">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: campaignColor }} />
                <span className="text-[13px] text-[#6B7280]">{campaignName}</span>
                {onCampaignClear && (
                  <button onClick={onCampaignClear} className="p-0.5 hover:bg-[#F3F4F6] rounded transition-all">
                    <X className="h-3 w-3 text-[#9CA3AF]" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ---- Card body ---- */}
        <div className="px-5 md:px-7 py-5">

          {/* ======== STEP 1: Product ======== */}
          {step === 1 && (
            <div>
              {/* Large textarea — the hero */}
              <textarea
                value={productInput.description}
                onChange={(e) => setProductInput(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Describe your product or service..."
                rows={6}
                className="w-full bg-transparent text-[15px] text-[#171717] placeholder:text-[#D1D5DB] outline-none resize-none leading-relaxed min-h-[120px]"
              />

              {/* Analysis result — small inline banner below textarea */}
              {analysis && (
                <div className="flex items-start gap-2 mt-3 p-3 bg-[#F8FFF8] border border-[#E0F0E0] rounded-lg">
                  <Check className="h-3.5 w-3.5 text-green-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-green-800">Analysis complete</p>
                    <p className="text-xs text-green-700 mt-0.5">{analysis.productSummary}</p>
                    {analysis.keyBenefits.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {analysis.keyBenefits.slice(0, 4).map((benefit, i) => (
                          <span key={i} className="text-[10px] px-1.5 py-0.5 bg-green-100 text-green-700 rounded-full">{benefit}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Product details — always visible */}
              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={productInput.url}
                    onChange={(e) => setProductInput(prev => ({ ...prev, url: e.target.value }))}
                    placeholder="Product URL (optional)"
                    className="flex-1 px-3 py-2 text-[13px] bg-transparent text-[#171717] placeholder:text-[#D1D5DB] outline-none"
                  />
                  <button
                    onClick={handleAnalyzeUrl}
                    disabled={!productInput.url || isAnalyzing}
                    className="px-4 py-2 bg-[#171717] text-white text-[13px] rounded-full hover:bg-[#2A2A2A] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {isAnalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
                    {isAnalyzing ? 'Analyzing...' : 'Analyze'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <CustomSelect
                    value={productInput.industry}
                    onChange={(val) => setProductInput(prev => ({ ...prev, industry: val as Industry }))}
                    options={INDUSTRIES.map(ind => ({ value: ind.id, label: ind.label }))}
                  />
                  <input
                    type="text"
                    value={productInput.targetAudience}
                    onChange={(e) => setProductInput(prev => ({ ...prev, targetAudience: e.target.value }))}
                    placeholder="Target audience"
                    className="px-3 py-2 text-[13px] bg-transparent text-[#171717] placeholder:text-[#D1D5DB] outline-none border-b border-[rgba(34,42,53,0.06)] focus:border-[#171717] transition-all"
                  />
                  <input
                    type="text"
                    value={productInput.brandVoice}
                    onChange={(e) => setProductInput(prev => ({ ...prev, brandVoice: e.target.value }))}
                    placeholder="Brand voice"
                    className="px-3 py-2 text-[13px] bg-transparent text-[#171717] placeholder:text-[#D1D5DB] outline-none border-b border-[rgba(34,42,53,0.06)] focus:border-[#171717] transition-all"
                  />
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-[13px]">{error}</div>
              )}
            </div>
          )}

          {/* ======== STEP 2: Style ======== */}
          {step === 2 && (
            <div className="space-y-5">
              {/* Ad Angles — pills */}
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <p className="text-[13px] font-medium text-[#6B7280]">Ad Angles</p>
                  {selection.angles.length > 0 && (
                    <span className="text-[11px] px-1.5 py-0.5 bg-[#F3F4F6] text-[#6B7280] rounded-full">{selection.angles.length}</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {CORE_ANGLES.map((angle) => (
                    <button
                      key={angle.id}
                      onClick={() => toggleAngle(angle)}
                      className={`px-4 py-2 rounded-full text-[13px] transition-all ${
                        selection.angles.some(a => a.id === angle.id)
                          ? 'bg-[#171717] text-white'
                          : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                      }`}
                      title={angle.description}
                    >
                      {angle.name}
                      {analysis?.suggestedAngles?.includes(angle.id) && (
                        <span className="ml-1 text-[10px] opacity-70">✦</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Visual Styles — pills */}
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <p className="text-[13px] font-medium text-[#6B7280]">Visual Styles</p>
                  {selection.styles.length > 0 && (
                    <span className="text-[11px] px-1.5 py-0.5 bg-[#F3F4F6] text-[#6B7280] rounded-full">{selection.styles.length}</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {VISUAL_STYLES.map((style) => (
                    <button
                      key={style.id}
                      onClick={() => toggleStyle(style)}
                      className={`px-4 py-2 rounded-full text-[13px] transition-all ${
                        selection.styles.some(s => s.id === style.id)
                          ? 'bg-[#171717] text-white'
                          : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                      }`}
                      title={style.when_to_use}
                    >
                      {style.display_name}
                      {analysis?.suggestedStyles?.includes(style.id) && (
                        <span className="ml-1 text-[10px] opacity-70">✦</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-[13px]">{error}</div>
              )}
            </div>
          )}

          {/* ======== STEP 3: Results ======== */}
          {step === 3 && creatives.length > 0 && (
            <div className="space-y-4">
              {/* Generation progress */}
              {isGeneratingImages && (
                <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  <p className="text-[13px] text-blue-800">
                    {creatives.filter(c => c.imageStatus === 'completed').length}/{creatives.length} images completed
                  </p>
                </div>
              )}

              {/* Reference image thumbnails */}
              {referenceImages.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {referenceImages.map((url, index) => (
                    <div key={index} className="relative group">
                      <img src={url} alt={`Ref ${index + 1}`} loading="lazy" className="w-12 h-12 object-cover rounded-lg border border-[rgba(34,42,53,0.06)]" />
                      <button
                        onClick={() => removeReferenceImage(index)}
                        className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >×</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Error */}
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-[13px]">{error}</div>
              )}

              {/* Creative Cards */}
              <div className="grid md:grid-cols-2 gap-3">
                {creatives.map((creative, index) => (
                  <CreativeCard
                    key={creative.id}
                    creative={creative}
                    index={index}
                    onCopy={handleCopy}
                    copiedField={copiedField}
                    onUpdate={(updated) => {
                      setCreatives(prev => prev.map(c => c.id === updated.id ? updated : c));
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ---- Bottom toolbar: all controls in one row ---- */}
        <div className="flex items-center justify-between px-5 md:px-7 py-3 bg-[#F9FAFB]/50 border-t border-[rgba(34,42,53,0.06)] rounded-b-2xl">
          {/* Left side controls */}
          <div className="flex items-center gap-3">
            {step === 1 && (
              <div className="text-[13px] text-[#9CA3AF]">
                {stepLabels[0]} — Describe your product
              </div>
            )}
            {step === 2 && (
              <div className="flex items-center gap-2">
                <span className="text-[13px] text-[#9CA3AF]">Creatives</span>
                <button
                  onClick={() => setSelection(prev => ({ ...prev, variationCount: Math.max(1, prev.variationCount - 1) }))}
                  disabled={selection.variationCount <= 1}
                  className="w-7 h-7 flex items-center justify-center rounded-full bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="text-[13px] font-medium text-[#171717] w-8 text-center">{selection.variationCount}/{6}</span>
                <button
                  onClick={() => setSelection(prev => ({ ...prev, variationCount: Math.min(6, prev.variationCount + 1) }))}
                  disabled={selection.variationCount >= 6}
                  className="w-7 h-7 flex items-center justify-center rounded-full bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            )}
            {step === 3 && (
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => handleReferenceImageUpload(e.target.files)}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isGeneratingImages || referenceImages.length >= 10}
                  className="px-4 py-2 text-[13px] text-[#6B7280] bg-[#F3F4F6] rounded-full flex items-center gap-1.5 hover:bg-[#E5E7EB] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Reference Images
                </button>
                <AspectRatioSelect
                  value={imageAspectRatio}
                  onChange={setImageAspectRatio}
                  disabled={isGeneratingImages}
                />
                <button
                  onClick={handleExportAll}
                  className="px-4 py-2 text-[13px] text-[#6B7280] bg-[#F3F4F6] rounded-full flex items-center gap-1.5 hover:bg-[#E5E7EB] transition-all"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export
                </button>
              </div>
            )}
          </div>

          {/* Right side: primary action */}
          <div>
            {step === 1 && (
              <button
                onClick={handleNext}
                disabled={!canProceed()}
                className="w-10 h-10 rounded-full bg-[#171717] text-white hover:bg-[#2A2A2A] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {step === 2 && (
              <button
                onClick={handleGenerate}
                disabled={!canProceed() || isGenerating}
                className="w-10 h-10 rounded-full bg-[#171717] text-white hover:bg-[#2A2A2A] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
              </button>
            )}
            {step === 3 && (
              <div className="flex items-center gap-2">
                {/* Generate Images button */}
                {!creatives.some(c => c.imageUrl) && !isGeneratingImages && (
                  <button
                    onClick={handleGenerateImages}
                    className="w-10 h-10 rounded-full bg-[#171717] text-white hover:bg-[#2A2A2A] transition-all flex items-center justify-center"
                    title="Generate Images"
                  >
                    <Sparkles className="h-4 w-4" />
                  </button>
                )}
                {isGeneratingImages && (
                  <button
                    disabled
                    className="w-10 h-10 rounded-full bg-[#171717] text-white opacity-40 cursor-not-allowed flex items-center justify-center"
                  >
                    <Loader2 className="h-4 w-4 animate-spin" />
                  </button>
                )}
                {/* Done — navigate to library */}
                <button
                  onClick={() => {
                    onCreativesGenerated?.(creatives);
                    router.push('/library');
                  }}
                  disabled={isGeneratingImages}
                  className="w-10 h-10 rounded-full bg-[#171717] text-white hover:bg-[#2A2A2A] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                  title="Done"
                >
                  <Check className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default SmartAdWizard;
