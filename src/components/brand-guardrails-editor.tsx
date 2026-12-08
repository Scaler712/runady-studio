"use client";

import { useState } from "react";
import {
  MessageSquare,
  Ban,
  Palette,
  Target,
  Plus,
  X,
  ChevronDown,
  ChevronRight,
  Shield,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BrandGuardrails,
  DEFAULT_GUARDRAILS,
  COMMON_FORBIDDEN_WORDS,
  validateContent,
} from "@/lib/brand-guardrails";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface BrandGuardrailsEditorProps {
  value: Partial<BrandGuardrails>;
  onChange: (guardrails: Partial<BrandGuardrails>) => void;
  compact?: boolean;
}

export function BrandGuardrailsEditor({
  value,
  onChange,
  compact = false,
}: BrandGuardrailsEditorProps) {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    voice: true,
    required: false,
    forbidden: false,
    visual: false,
    audience: false,
  });

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  // Helper to update a field
  const updateField = <K extends keyof BrandGuardrails>(
    field: K,
    fieldValue: BrandGuardrails[K]
  ) => {
    onChange({ ...value, [field]: fieldValue });
  };

  // Helper for array fields
  const addToArray = (field: keyof BrandGuardrails, item: string) => {
    const current = (value[field] as string[]) || [];
    if (item.trim() && !current.includes(item.trim())) {
      updateField(field, [...current, item.trim()] as never);
    }
  };

  const removeFromArray = (field: keyof BrandGuardrails, index: number) => {
    const current = (value[field] as string[]) || [];
    updateField(
      field,
      current.filter((_, i) => i !== index) as never
    );
  };

  // Tag input component
  const TagInput = ({
    field,
    placeholder,
    suggestions,
  }: {
    field: keyof BrandGuardrails;
    placeholder: string;
    suggestions?: string[];
  }) => {
    const [input, setInput] = useState("");
    const items = (value[field] as string[]) || [];

    const handleAdd = () => {
      if (input.trim()) {
        addToArray(field, input);
        setInput("");
      }
    };

    return (
      <div className="space-y-2">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={placeholder}
            className="flex-1 bg-[#F9FAFB] border-[rgba(34,42,53,0.07)] text-[#171717] placeholder:text-[#9CA3AF]"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleAdd}
            className="border-[rgba(34,42,53,0.06)] text-[#6B7280] hover:text-[#171717]"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {/* Tags */}
        {items.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {items.map((item, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-2 py-1 bg-[#F3F4F6] text-[#374151] text-sm rounded-lg"
              >
                {item}
                <button
                  onClick={() => removeFromArray(field, i)}
                  className="text-[#9CA3AF] hover:text-[#171717]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Suggestions */}
        {suggestions && suggestions.length > 0 && items.length === 0 && (
          <div className="flex flex-wrap gap-1">
            {suggestions.slice(0, 5).map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => addToArray(field, suggestion)}
                className="text-xs text-[#9CA3AF] hover:text-[#6B7280] px-2 py-0.5 border border-[rgba(34,42,53,0.06)] rounded-full hover:border-[#171717] transition-colors"
              >
                + {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Section header component
  const SectionHeader = ({
    id,
    icon: Icon,
    title,
    description,
  }: {
    id: string;
    icon: React.ElementType;
    title: string;
    description: string;
  }) => (
    <button
      onClick={() => toggleSection(id)}
      className="w-full flex items-center justify-between p-3 hover:bg-[#F9FAFB] rounded-lg transition-colors"
    >
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 text-[#6B7280]" />
        <div className="text-left">
          <p className="font-medium text-[#171717]">{title}</p>
          <p className="text-xs text-[#9CA3AF]">{description}</p>
        </div>
      </div>
      {expandedSections[id] ? (
        <ChevronDown className="h-4 w-4 text-[#9CA3AF]" />
      ) : (
        <ChevronRight className="h-4 w-4 text-[#9CA3AF]" />
      )}
    </button>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4">
        <Shield className="h-5 w-5 text-[#6B7280]" />
        <h3 className="font-semibold text-[#171717]">Brand Guardrails</h3>
      </div>

      {/* Voice Section */}
      <div className="border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
        <SectionHeader
          id="voice"
          icon={MessageSquare}
          title="Brand Voice"
          description="Define your brand's tone and personality"
        />
        {expandedSections.voice && (
          <div className="p-4 space-y-4 border-t border-[rgba(34,42,53,0.06)]">
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">Voice Tone</label>
              <Input
                value={value.voiceTone || ""}
                onChange={(e) => updateField("voiceTone", e.target.value)}
                placeholder="e.g., friendly and authentic, professional yet approachable"
                className="bg-[#F9FAFB] border-[rgba(34,42,53,0.07)] text-[#171717] placeholder:text-[#9CA3AF]"
              />
            </div>
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Personality Traits
              </label>
              <TagInput
                field="voicePersonality"
                placeholder="Add personality trait (e.g., witty)"
                suggestions={["relatable", "honest", "confident", "empathetic", "bold"]}
              />
            </div>
          </div>
        )}
      </div>

      {/* Required Elements Section */}
      <div className="border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
        <SectionHeader
          id="required"
          icon={Sparkles}
          title="Required Elements"
          description="Phrases and elements that must be included"
        />
        {expandedSections.required && (
          <div className="p-4 space-y-4 border-t border-[rgba(34,42,53,0.06)]">
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Required Phrases
              </label>
              <TagInput
                field="requiredPhrases"
                placeholder="Add required phrase"
              />
            </div>
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Default Call to Action
              </label>
              <Input
                value={value.callToAction || ""}
                onChange={(e) => updateField("callToAction", e.target.value)}
                placeholder="e.g., Link in bio, Shop now"
                className="bg-[#F9FAFB] border-[rgba(34,42,53,0.07)] text-[#171717] placeholder:text-[#9CA3AF]"
              />
            </div>
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Required Hashtags
              </label>
              <TagInput
                field="requiredHashtags"
                placeholder="Add hashtag (without #)"
              />
            </div>
          </div>
        )}
      </div>

      {/* Forbidden Elements Section */}
      <div className="border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
        <SectionHeader
          id="forbidden"
          icon={Ban}
          title="Forbidden Elements"
          description="Words, topics, and competitors to avoid"
        />
        {expandedSections.forbidden && (
          <div className="p-4 space-y-4 border-t border-[rgba(34,42,53,0.06)]">
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Forbidden Words
              </label>
              <TagInput
                field="forbiddenWords"
                placeholder="Add forbidden word"
                suggestions={COMMON_FORBIDDEN_WORDS}
              />
            </div>
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Topics to Avoid
              </label>
              <TagInput
                field="forbiddenTopics"
                placeholder="Add topic to avoid"
                suggestions={["politics", "religion", "controversy"]}
              />
            </div>
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Competitor Names (never mention)
              </label>
              <TagInput
                field="competitorMentions"
                placeholder="Add competitor name"
              />
            </div>
          </div>
        )}
      </div>

      {/* Visual Guidelines Section */}
      <div className="border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
        <SectionHeader
          id="visual"
          icon={Palette}
          title="Visual Guidelines"
          description="Style and color preferences"
        />
        {expandedSections.visual && (
          <div className="p-4 space-y-4 border-t border-[rgba(34,42,53,0.06)]">
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">Visual Style</label>
              <Input
                value={value.visualStyle || ""}
                onChange={(e) => updateField("visualStyle", e.target.value)}
                placeholder="e.g., clean and minimal, bold and vibrant"
                className="bg-[#F9FAFB] border-[rgba(34,42,53,0.07)] text-[#171717] placeholder:text-[#9CA3AF]"
              />
            </div>
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Preferred Colors
              </label>
              <TagInput
                field="colorPreferences"
                placeholder="Add color preference"
                suggestions={["navy blue", "warm neutrals", "earth tones", "pastels"]}
              />
            </div>
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">Colors to Avoid</label>
              <TagInput field="avoidColors" placeholder="Add color to avoid" />
            </div>
          </div>
        )}
      </div>

      {/* Target Audience Section */}
      <div className="border border-[rgba(34,42,53,0.06)] rounded-xl overflow-hidden">
        <SectionHeader
          id="audience"
          icon={Target}
          title="Target Audience"
          description="Who you're speaking to"
        />
        {expandedSections.audience && (
          <div className="p-4 space-y-4 border-t border-[rgba(34,42,53,0.06)]">
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Audience Description
              </label>
              <Textarea
                value={value.audienceDescription || ""}
                onChange={(e) => updateField("audienceDescription", e.target.value)}
                placeholder="Describe your target audience in detail..."
                className="bg-[#F9FAFB] border-[rgba(34,42,53,0.07)] text-[#171717] placeholder:text-[#9CA3AF] min-h-[80px]"
              />
            </div>
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Audience Pain Points
              </label>
              <TagInput
                field="audiencePainPoints"
                placeholder="Add pain point"
                suggestions={[
                  "lack of time",
                  "too expensive",
                  "too complicated",
                  "doesn't work",
                ]}
              />
            </div>
            <div>
              <label className="text-sm text-[#6B7280] mb-2 block">
                Audience Desires
              </label>
              <TagInput
                field="audienceDesires"
                placeholder="Add desire"
                suggestions={["convenience", "savings", "results", "confidence"]}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Compact inline guardrails display
export function BrandGuardrailsSummary({
  guardrails,
  onClick,
}: {
  guardrails: Partial<BrandGuardrails>;
  onClick?: () => void;
}) {
  const hasGuardrails =
    guardrails.voiceTone ||
    (guardrails.requiredPhrases?.length ?? 0) > 0 ||
    (guardrails.forbiddenWords?.length ?? 0) > 0;

  if (!hasGuardrails) {
    return (
      <button
        onClick={onClick}
        className="flex items-center gap-2 text-sm text-[#9CA3AF] hover:text-[#6B7280] transition-colors"
      >
        <Shield className="h-4 w-4" />
        <span>Add brand guardrails</span>
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-3 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-sm text-[#6B7280] hover:bg-[#F3F4F6] transition-colors"
    >
      <Shield className="h-4 w-4" />
      <span>
        {guardrails.voiceTone && `${guardrails.voiceTone}`}
        {(guardrails.forbiddenWords?.length ?? 0) > 0 &&
          ` • ${guardrails.forbiddenWords?.length} forbidden`}
      </span>
    </button>
  );
}
