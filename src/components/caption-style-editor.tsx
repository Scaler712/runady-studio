'use client';

import { useState, useMemo } from 'react';
import {
  Type,
  AlignLeft,
  AlignCenter,
  AlignRight,
  MoveVertical,
  Palette,
  Sparkles,
  Eye,
  EyeOff,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';

// ============================================================================
// Types
// ============================================================================

export type CaptionPosition = 'top' | 'middle' | 'bottom';
export type CaptionAlignment = 'left' | 'center' | 'right';
export type CaptionAnimation =
  | 'none'
  | 'fade'
  | 'pop'
  | 'slide'
  | 'bounce'
  | 'typewriter'
  | 'highlight';

export interface CaptionStyle {
  enabled: boolean;
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | 'medium' | 'bold';
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  strokeColor: string;
  strokeWidth: number;
  position: CaptionPosition;
  alignment: CaptionAlignment;
  animation: CaptionAnimation;
  highlightColor: string;
  letterSpacing: number;
  lineHeight: number;
}

interface CaptionStyleEditorProps {
  style: CaptionStyle;
  onChange: (style: CaptionStyle) => void;
  previewText?: string;
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5';
  className?: string;
}

// ============================================================================
// Constants
// ============================================================================

const FONT_FAMILIES = [
  { id: 'Inter', name: 'Inter', category: 'Sans-serif' },
  { id: 'Roboto', name: 'Roboto', category: 'Sans-serif' },
  { id: 'Open Sans', name: 'Open Sans', category: 'Sans-serif' },
  { id: 'Montserrat', name: 'Montserrat', category: 'Sans-serif' },
  { id: 'Poppins', name: 'Poppins', category: 'Sans-serif' },
  { id: 'Oswald', name: 'Oswald', category: 'Display' },
  { id: 'Bebas Neue', name: 'Bebas Neue', category: 'Display' },
  { id: 'Playfair Display', name: 'Playfair Display', category: 'Serif' },
  { id: 'Lora', name: 'Lora', category: 'Serif' },
];

const FONT_WEIGHTS = [
  { id: 'normal', name: 'Regular', value: 400 },
  { id: 'medium', name: 'Medium', value: 500 },
  { id: 'bold', name: 'Bold', value: 700 },
];

const ANIMATIONS: { id: CaptionAnimation; name: string; description: string }[] = [
  { id: 'none', name: 'None', description: 'Static text' },
  { id: 'fade', name: 'Fade In', description: 'Smooth fade appearance' },
  { id: 'pop', name: 'Pop', description: 'Scale up with bounce' },
  { id: 'slide', name: 'Slide Up', description: 'Slide from below' },
  { id: 'bounce', name: 'Bounce', description: 'Bouncy entrance' },
  { id: 'typewriter', name: 'Typewriter', description: 'Character by character' },
  { id: 'highlight', name: 'Highlight', description: 'Word-by-word highlight' },
];

const PRESET_COLORS = [
  '#FFFFFF',
  '#000000',
  '#FF0000',
  '#00FF00',
  '#0000FF',
  '#FFFF00',
  '#FF00FF',
  '#00FFFF',
  '#FF6B6B',
  '#4ECDC4',
  '#45B7D1',
  '#96CEB4',
];

// ============================================================================
// Preview Component
// ============================================================================

interface CaptionPreviewProps {
  style: CaptionStyle;
  text: string;
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';
}

function CaptionPreview({ style, text, aspectRatio }: CaptionPreviewProps) {
  const aspectRatioClass = {
    '9:16': 'aspect-[9/16]',
    '16:9': 'aspect-video',
    '1:1': 'aspect-square',
    '4:5': 'aspect-[4/5]',
  }[aspectRatio];

  const positionClass = {
    top: 'items-start pt-8',
    middle: 'items-center',
    bottom: 'items-end pb-8',
  }[style.position];

  const alignmentClass = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
  }[style.alignment];

  const animationClass = {
    none: '',
    fade: 'animate-fade-in',
    pop: 'animate-scale-in',
    slide: 'animate-slide-up',
    bounce: 'animate-bounce-in',
    typewriter: '',
    highlight: '',
  }[style.animation];

  const textStyle = useMemo(
    () => ({
      fontFamily: style.fontFamily,
      fontSize: `${style.fontSize}px`,
      fontWeight: FONT_WEIGHTS.find((w) => w.id === style.fontWeight)?.value || 400,
      color: style.color,
      backgroundColor: `${style.backgroundColor}${Math.round(style.backgroundOpacity * 2.55)
        .toString(16)
        .padStart(2, '0')}`,
      textShadow:
        style.strokeWidth > 0
          ? `0 0 ${style.strokeWidth}px ${style.strokeColor}, 0 0 ${style.strokeWidth * 2}px ${style.strokeColor}`
          : 'none',
      letterSpacing: `${style.letterSpacing}px`,
      lineHeight: style.lineHeight,
    }),
    [style]
  );

  return (
    <div
      className={cn(
        'relative w-full max-w-[200px] bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl overflow-hidden',
        aspectRatioClass
      )}
    >
      {/* Mock video background pattern */}
      <div className="absolute inset-0 opacity-30">
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        <div className="absolute w-8 h-8 bg-white/20 rounded-full top-4 right-4" />
        <div className="absolute w-12 h-2 bg-white/20 rounded bottom-12 left-4" />
      </div>

      {/* Caption */}
      <div
        className={cn(
          'absolute inset-x-0 flex px-4',
          positionClass,
          alignmentClass
        )}
      >
        <span
          className={cn('px-2 py-1 rounded inline-block', animationClass)}
          style={textStyle}
        >
          {text}
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function CaptionStyleEditor({
  style,
  onChange,
  previewText = 'Preview caption text',
  aspectRatio = '9:16',
  className,
}: CaptionStyleEditorProps) {
  const [showPreview, setShowPreview] = useState(true);

  const updateStyle = (updates: Partial<CaptionStyle>) => {
    onChange({ ...style, ...updates });
  };

  return (
    <div className={cn('space-y-6', className)}>
      {/* Enable Toggle */}
      <div className="flex items-center justify-between p-4 bg-[#FCFCFC] rounded-xl">
        <div className="flex items-center gap-3">
          <Type className="h-5 w-5 text-[#171717]" />
          <div>
            <p className="font-medium text-[#171717]">Enable Captions</p>
            <p className="text-xs text-[#6B7280]">
              Auto-generated from your script
            </p>
          </div>
        </div>
        <Switch
          checked={style.enabled}
          onCheckedChange={(enabled) => updateStyle({ enabled })}
        />
      </div>

      {style.enabled && (
        <>
          {/* Preview Toggle */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#171717]">
              Live Preview
            </span>
            <button
              onClick={() => setShowPreview(!showPreview)}
              className="flex items-center gap-2 text-sm text-[#6B7280] hover:text-[#171717]"
            >
              {showPreview ? (
                <>
                  <Eye className="h-4 w-4" />
                  Hide
                </>
              ) : (
                <>
                  <EyeOff className="h-4 w-4" />
                  Show
                </>
              )}
            </button>
          </div>

          {/* Preview */}
          {showPreview && (
            <div className="flex justify-center p-4 bg-[#FCFCFC] rounded-xl">
              <CaptionPreview
                style={style}
                text={previewText}
                aspectRatio={aspectRatio}
              />
            </div>
          )}

          {/* Font Family */}
          <div>
            <label className="block text-sm font-medium text-[#171717] mb-2">
              Font Family
            </label>
            <div className="grid grid-cols-3 gap-2">
              {FONT_FAMILIES.map((font) => (
                <button
                  key={font.id}
                  onClick={() => updateStyle({ fontFamily: font.id })}
                  className={cn(
                    'px-3 py-2 rounded-lg text-sm transition-all',
                    style.fontFamily === font.id
                      ? 'bg-[#171717] text-white'
                      : 'bg-white text-[#171717] border border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                  )}
                  style={{ fontFamily: font.id }}
                >
                  {font.name}
                </button>
              ))}
            </div>
          </div>

          {/* Font Size & Weight */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#171717] mb-2">
                Font Size: {style.fontSize}px
              </label>
              <Slider
                value={[style.fontSize]}
                onValueChange={([value]) => updateStyle({ fontSize: value })}
                min={12}
                max={48}
                step={1}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#171717] mb-2">
                Font Weight
              </label>
              <div className="flex gap-2">
                {FONT_WEIGHTS.map((weight) => (
                  <button
                    key={weight.id}
                    onClick={() =>
                      updateStyle({
                        fontWeight: weight.id as 'normal' | 'medium' | 'bold',
                      })
                    }
                    className={cn(
                      'flex-1 py-2 rounded-lg text-sm transition-all',
                      style.fontWeight === weight.id
                        ? 'bg-[#171717] text-white'
                        : 'bg-white text-[#171717] border border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    )}
                    style={{ fontWeight: weight.value }}
                  >
                    {weight.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Colors */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Palette className="h-4 w-4 text-[#6B7280]" />
              <label className="text-sm font-medium text-[#171717]">Colors</label>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {/* Text Color */}
              <div>
                <label className="block text-xs text-[#6B7280] mb-2">
                  Text Color
                </label>
                <div className="flex gap-2 items-center">
                  <div className="flex flex-wrap gap-1 flex-1">
                    {PRESET_COLORS.slice(0, 6).map((color) => (
                      <button
                        key={color}
                        onClick={() => updateStyle({ color })}
                        className={cn(
                          'w-6 h-6 rounded-md border-2 transition-all',
                          style.color === color
                            ? 'border-[#171717] scale-110'
                            : 'border-transparent'
                        )}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <input
                    type="color"
                    value={style.color}
                    onChange={(e) => updateStyle({ color: e.target.value })}
                    className="w-8 h-8 rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              {/* Background Color */}
              <div>
                <label className="block text-xs text-[#6B7280] mb-2">
                  Background Color
                </label>
                <div className="flex gap-2 items-center">
                  <div className="flex flex-wrap gap-1 flex-1">
                    {PRESET_COLORS.slice(0, 6).map((color) => (
                      <button
                        key={color}
                        onClick={() => updateStyle({ backgroundColor: color })}
                        className={cn(
                          'w-6 h-6 rounded-md border-2 transition-all',
                          style.backgroundColor === color
                            ? 'border-[#171717] scale-110'
                            : 'border-transparent'
                        )}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <input
                    type="color"
                    value={style.backgroundColor}
                    onChange={(e) =>
                      updateStyle({ backgroundColor: e.target.value })
                    }
                    className="w-8 h-8 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Background Opacity */}
            <div className="mt-3">
              <label className="block text-xs text-[#6B7280] mb-2">
                Background Opacity: {style.backgroundOpacity}%
              </label>
              <Slider
                value={[style.backgroundOpacity]}
                onValueChange={([value]) =>
                  updateStyle({ backgroundOpacity: value })
                }
                min={0}
                max={100}
                step={5}
                className="w-full"
              />
            </div>
          </div>

          {/* Text Stroke */}
          <div>
            <label className="block text-sm font-medium text-[#171717] mb-2">
              Text Outline
            </label>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#6B7280] mb-2">
                  Width: {style.strokeWidth}px
                </label>
                <Slider
                  value={[style.strokeWidth]}
                  onValueChange={([value]) => updateStyle({ strokeWidth: value })}
                  min={0}
                  max={4}
                  step={0.5}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs text-[#6B7280] mb-2">
                  Outline Color
                </label>
                <input
                  type="color"
                  value={style.strokeColor}
                  onChange={(e) => updateStyle({ strokeColor: e.target.value })}
                  className="w-full h-10 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Position */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <MoveVertical className="h-4 w-4 text-[#6B7280]" />
              <label className="text-sm font-medium text-[#171717]">
                Position
              </label>
            </div>
            <div className="flex gap-2">
              {(['top', 'middle', 'bottom'] as CaptionPosition[]).map((pos) => (
                <button
                  key={pos}
                  onClick={() => updateStyle({ position: pos })}
                  className={cn(
                    'flex-1 py-2 rounded-lg text-sm capitalize transition-all',
                    style.position === pos
                      ? 'bg-[#171717] text-white'
                      : 'bg-white text-[#171717] border border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                  )}
                >
                  {pos}
                </button>
              ))}
            </div>
          </div>

          {/* Alignment */}
          <div>
            <label className="block text-sm font-medium text-[#171717] mb-2">
              Alignment
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => updateStyle({ alignment: 'left' })}
                className={cn(
                  'flex-1 py-2 rounded-lg flex items-center justify-center transition-all',
                  style.alignment === 'left'
                    ? 'bg-[#171717] text-white'
                    : 'bg-white text-[#171717] border border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                )}
              >
                <AlignLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => updateStyle({ alignment: 'center' })}
                className={cn(
                  'flex-1 py-2 rounded-lg flex items-center justify-center transition-all',
                  style.alignment === 'center'
                    ? 'bg-[#171717] text-white'
                    : 'bg-white text-[#171717] border border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                )}
              >
                <AlignCenter className="h-4 w-4" />
              </button>
              <button
                onClick={() => updateStyle({ alignment: 'right' })}
                className={cn(
                  'flex-1 py-2 rounded-lg flex items-center justify-center transition-all',
                  style.alignment === 'right'
                    ? 'bg-[#171717] text-white'
                    : 'bg-white text-[#171717] border border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                )}
              >
                <AlignRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Animation */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="h-4 w-4 text-[#6B7280]" />
              <label className="text-sm font-medium text-[#171717]">
                Animation
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ANIMATIONS.map((anim) => (
                <button
                  key={anim.id}
                  onClick={() => updateStyle({ animation: anim.id })}
                  className={cn(
                    'p-2 rounded-lg text-left transition-all',
                    style.animation === anim.id
                      ? 'bg-[#171717] text-white'
                      : 'bg-white text-[#171717] border border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                  )}
                >
                  <p className="text-sm font-medium">{anim.name}</p>
                  <p
                    className={cn(
                      'text-[10px]',
                      style.animation === anim.id
                        ? 'text-white/70'
                        : 'text-[#9CA3AF]'
                    )}
                  >
                    {anim.description}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Highlight Color (only for highlight animation) */}
          {style.animation === 'highlight' && (
            <div>
              <label className="block text-sm font-medium text-[#171717] mb-2">
                Highlight Color
              </label>
              <div className="flex gap-2 items-center">
                <div className="flex gap-1">
                  {['#FFFF00', '#00FF00', '#FF6B6B', '#4ECDC4', '#FF00FF'].map(
                    (color) => (
                      <button
                        key={color}
                        onClick={() => updateStyle({ highlightColor: color })}
                        className={cn(
                          'w-8 h-8 rounded-md border-2 transition-all',
                          style.highlightColor === color
                            ? 'border-[#171717] scale-110'
                            : 'border-transparent'
                        )}
                        style={{ backgroundColor: color }}
                      />
                    )
                  )}
                </div>
                <input
                  type="color"
                  value={style.highlightColor}
                  onChange={(e) =>
                    updateStyle({ highlightColor: e.target.value })
                  }
                  className="w-8 h-8 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* Advanced Typography */}
          <div className="p-4 bg-[#FCFCFC] rounded-xl space-y-4">
            <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">
              Advanced Typography
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#6B7280] mb-2">
                  Letter Spacing: {style.letterSpacing}px
                </label>
                <Slider
                  value={[style.letterSpacing]}
                  onValueChange={([value]) =>
                    updateStyle({ letterSpacing: value })
                  }
                  min={-2}
                  max={8}
                  step={0.5}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs text-[#6B7280] mb-2">
                  Line Height: {style.lineHeight}
                </label>
                <Slider
                  value={[style.lineHeight]}
                  onValueChange={([value]) => updateStyle({ lineHeight: value })}
                  min={1}
                  max={2}
                  step={0.1}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default CaptionStyleEditor;
