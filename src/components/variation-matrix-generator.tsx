'use client';

import { useState, useEffect } from 'react';
import {
  Grid3X3, Play, Loader2, Check, X, Download, 
  ChevronDown, ChevronRight, Image as ImageIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { CampaignBrief, generateVariationMatrix } from '@/lib/supabase/campaign-briefs';
import { createGeneration } from '@/lib/supabase/generations';
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/context/workspace-context";
import { toast } from 'sonner';
import JSZip from 'jszip';

interface VariationMatrixGeneratorProps {
  brief: CampaignBrief;
  onClose?: () => void;
}

interface Variation {
  id: string;
  headline: string;
  subheadline: string;
  cta: string;
  callout: string;
  selected: boolean;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  prompt?: string;
  imageUrl?: string;
  taskId?: string;
}

interface ImageModel {
  id: string;
  name: string;
  icon: string;
}

const IMAGE_MODELS: ImageModel[] = [
  { id: 'nai-v3-banana-pro', name: 'Banana Pro', icon: '🍌' },
  { id: 'flux-pro', name: 'Flux Pro', icon: '✨' },
  { id: 'flux-dev', name: 'Flux Dev', icon: '🔧' },
];

const ASPECT_RATIOS = ['1:1', '9:16', '16:9', '4:5', '5:4'];

const IMAGE_STYLES = [
  'lifestyle',
  'abstract',
  'testimonial',
  'product-shot',
  'before-after',
  'minimalist',
  'bold-graphic',
  'social-proof',
];

export function VariationMatrixGenerator({ brief, onClose }: VariationMatrixGeneratorProps) {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [variations, setVariations] = useState<Variation[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('nai-v3-banana-pro');
  const [aspectRatio, setAspectRatio] = useState<string>('1:1');
  const [imageStyle, setImageStyle] = useState<string>('lifestyle');
  const [isGenerating, setIsGenerating] = useState(false);
  const [useAiPrompts, setUseAiPrompts] = useState(true);
  const [expandedVariation, setExpandedVariation] = useState<string | null>(null);

  // Generate variations from brief - using functional update to avoid sync setState warning
  useEffect(() => {
    const matrix = generateVariationMatrix(
      brief.headlines || [],
      brief.subheadlines || [],
      brief.ctas || [],
      brief.callouts || [],
      50
    );

    const vars: Variation[] = matrix.combinations.map((combo, i) => ({
      id: `var-${i}`,
      headline: combo.headline,
      subheadline: combo.subheadline,
      cta: combo.cta,
      callout: combo.callout,
      selected: i < 10, // Select first 10 by default
      status: 'pending',
    }));

    // Use setTimeout to avoid synchronous setState in effect
    const timer = setTimeout(() => setVariations(vars), 0);
    return () => clearTimeout(timer);
  }, [brief]);

  const selectedCount = variations.filter(v => v.selected).length;

  const toggleVariation = (id: string) => {
    setVariations(prev => prev.map(v => 
      v.id === id ? { ...v, selected: !v.selected } : v
    ));
  };

  const selectAll = () => {
    setVariations(prev => prev.map(v => ({ ...v, selected: true })));
  };

  const deselectAll = () => {
    setVariations(prev => prev.map(v => ({ ...v, selected: false })));
  };

  const generatePromptForVariation = async (variation: Variation): Promise<string> => {
    if (!useAiPrompts) {
      // Simple prompt without AI
      return `Professional ad creative for ${brief.business_name || 'business'}. ${brief.business_type === 'service' ? 'Service-based business' : 'Product showcase'}. ${brief.style_notes || 'Modern, clean aesthetic'}. Leave space for text overlay. ${imageStyle} style. Brand colors: ${(brief.brand_colors || []).join(', ') || 'professional'}. ${brief.tone_of_voice || 'professional'} tone.`;
    }

    // Use Claude to generate detailed prompt
    const response = await fetch('/api/generate-image-prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName: brief.business_name,
        businessType: brief.business_type,
        businessDescription: brief.business_description,
        targetAudience: brief.target_audience,
        uniqueValueProposition: brief.unique_value_proposition,
        brandColors: brief.brand_colors,
        toneOfVoice: brief.tone_of_voice,
        styleNotes: brief.style_notes,
        referenceImages: brief.reference_images,
        productName: brief.product_name,
        productDescription: brief.product_description,
        serviceName: brief.service_name,
        serviceDescription: brief.service_description,
        headline: variation.headline,
        subheadline: variation.subheadline,
        cta: variation.cta,
        callout: variation.callout,
        aspectRatio,
        imageStyle,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to generate prompt');
    }

    const data = await response.json();
    return data.prompt;
  };

  const generateImage = async (variation: Variation, prompt: string): Promise<{ taskId: string }> => {
    // Map aspect ratio format for API
    const aspectRatioMap: Record<string, string> = {
      '1:1': '1:1',
      '9:16': '9:16',
      '16:9': '16:9',
      '4:5': '4:5',
      '5:4': '5:4',
    };

    const response = await fetch('/api/generate-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        aspect_ratio: aspectRatioMap[aspectRatio] || '1:1',
        resolution: '2K',
        output_format: 'png',
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || 'Failed to start image generation');
    }

    return response.json();
  };

  const pollForCompletion = async (taskId: string): Promise<string> => {
    const maxAttempts = 60; // 5 minutes max
    let attempts = 0;

    while (attempts < maxAttempts) {
      const response = await fetch(`/api/image-status?taskId=${taskId}`);
      const data = await response.json();

      console.log('Poll response:', data);

      // Handle both 'completed' and 'success' status
      if ((data.status === 'completed' || data.status === 'success') && data.imageUrl) {
        return data.imageUrl;
      }

      if (data.status === 'failed' || data.status === 'fail') {
        throw new Error(data.failMsg || 'Image generation failed');
      }

      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
      attempts++;
    }

    throw new Error('Generation timed out');
  };

  const generateSelected = async () => {
    const selected = variations.filter(v => v.selected);
    if (selected.length === 0) {
      toast.error('Please select at least one variation');
      return;
    }

    setIsGenerating(true);
    toast.info(`Starting generation of ${selected.length} images...`);

    for (const variation of selected) {
      try {
        // Update status to generating
        setVariations(prev => prev.map(v => 
          v.id === variation.id ? { ...v, status: 'generating' } : v
        ));

        // Generate prompt
        const prompt = await generatePromptForVariation(variation);
        setVariations(prev => prev.map(v => 
          v.id === variation.id ? { ...v, prompt } : v
        ));

        // Start image generation
        const { taskId } = await generateImage(variation, prompt);
        setVariations(prev => prev.map(v => 
          v.id === variation.id ? { ...v, taskId } : v
        ));

        // Poll for completion
        const imageUrl = await pollForCompletion(taskId);
        setVariations(prev => prev.map(v => 
          v.id === variation.id ? { ...v, status: 'completed', imageUrl } : v
        ));

        // Save to history
        if (user) {
          await createGeneration({
            user_id: user.id,
      workspace_id: workspaceId || undefined,
            type: 'image',
            model: selectedModel,
            prompt: prompt,
            status: 'completed',
            output_url: imageUrl,
            thumbnail_url: imageUrl,
          });
        }

        toast.success(`Generated: ${variation.headline || 'Image'}`);
      } catch (error) {
        console.error('Generation error:', error);
        setVariations(prev => prev.map(v => 
          v.id === variation.id ? { ...v, status: 'failed' } : v
        ));
        toast.error(`Failed: ${variation.headline || 'Image'}`);
      }
    }

    setIsGenerating(false);
    toast.success('Batch generation complete!');
  };

  const downloadAll = async () => {
    const completed = variations.filter(v => v.status === 'completed' && v.imageUrl);
    if (completed.length === 0) {
      toast.error('No completed images to download');
      return;
    }

    toast.info('Preparing download...');
    const zip = new JSZip();

    const { proxyFetch } = await import('@/lib/proxy-fetch');
    for (let i = 0; i < completed.length; i++) {
      const v = completed[i];
      try {
        const response = await proxyFetch(v.imageUrl!);
        const blob = await response.blob();
        const filename = `${v.headline?.slice(0, 30) || `image-${i}`}.png`.replace(/[^a-z0-9.-]/gi, '_');
        zip.file(filename, blob);
      } catch (error) {
        console.error('Failed to add image to zip:', error);
      }
    }

    const content = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${brief.business_name || 'campaign'}-variations.zip`;
    a.click();
    URL.revokeObjectURL(url);

    toast.success(`Downloaded ${completed.length} images`);
  };

  const completedCount = variations.filter(v => v.status === 'completed').length;
  const failedCount = variations.filter(v => v.status === 'failed').length;
  const generatingCount = variations.filter(v => v.status === 'generating').length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Grid3X3 className="h-5 w-5" />
            Variation Matrix Generator
          </h2>
          <p className="text-sm text-[#6B7280]">
            {variations.length} variations available • {selectedCount} selected
          </p>
        </div>
        <div className="flex gap-2">
          {completedCount > 0 && (
            <Button variant="outline" onClick={downloadAll}>
              <Download className="h-4 w-4 mr-2" />
              Download All ({completedCount})
            </Button>
          )}
          {onClose && (
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Settings */}
      <Card>
        <CardContent className="py-4">
          <div className="grid grid-cols-4 gap-4">
            <div>
              <Label className="text-xs">Model</Label>
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="w-full mt-1 px-3 py-2 border border-[rgba(34,42,53,0.07)] rounded-xl text-sm bg-white focus:outline-none focus:border-[#C15F3C]"
              >
                {IMAGE_MODELS.map(m => (
                  <option key={m.id} value={m.id}>{m.icon} {m.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">Aspect Ratio</Label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full mt-1 px-3 py-2 border border-[rgba(34,42,53,0.07)] rounded-xl text-sm bg-white focus:outline-none focus:border-[#C15F3C]"
              >
                {ASPECT_RATIOS.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">Image Style</Label>
              <select
                value={imageStyle}
                onChange={(e) => setImageStyle(e.target.value)}
                className="w-full mt-1 px-3 py-2 border border-[rgba(34,42,53,0.07)] rounded-xl text-sm bg-white focus:outline-none focus:border-[#C15F3C]"
              >
                {IMAGE_STYLES.map(s => (
                  <option key={s} value={s}>{s.replace('-', ' ')}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={useAiPrompts}
                  onCheckedChange={(checked) => setUseAiPrompts(!!checked)}
                />
                <span className="text-sm">AI-Enhanced Prompts</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Status Bar */}
      {(generatingCount > 0 || completedCount > 0 || failedCount > 0) && (
        <div className="flex gap-4 text-sm">
          {generatingCount > 0 && (
            <span className="flex items-center gap-1 text-blue-600">
              <Loader2 className="h-4 w-4 animate-spin" /> Generating: {generatingCount}
            </span>
          )}
          {completedCount > 0 && (
            <span className="flex items-center gap-1 text-green-600">
              <Check className="h-4 w-4" /> Completed: {completedCount}
            </span>
          )}
          {failedCount > 0 && (
            <span className="flex items-center gap-1 text-red-600">
              <X className="h-4 w-4" /> Failed: {failedCount}
            </span>
          )}
        </div>
      )}

      {/* Selection Controls */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={selectAll}>Select All</Button>
          <Button variant="outline" size="sm" onClick={deselectAll}>Deselect All</Button>
        </div>
        <Button 
          onClick={generateSelected} 
          disabled={isGenerating || selectedCount === 0}
          className="gap-2"
        >
          {isGenerating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          Generate {selectedCount} Images
        </Button>
      </div>

      {/* Variations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[600px] overflow-y-auto">
        {variations.map((variation) => (
          <Card 
            key={variation.id}
            className={`cursor-pointer transition-all ${
              variation.selected ? 'ring-2 ring-primary' : ''
            } ${
              variation.status === 'completed' ? 'bg-green-50' : ''
            } ${
              variation.status === 'failed' ? 'bg-red-50' : ''
            } ${
              variation.status === 'generating' ? 'bg-blue-50' : ''
            }`}
          >
            <CardContent className="p-3">
              <div className="flex items-start gap-2">
                <Checkbox
                  checked={variation.selected}
                  onCheckedChange={() => toggleVariation(variation.id)}
                  disabled={variation.status === 'generating'}
                />
                <div className="flex-1 min-w-0">
                  {variation.imageUrl ? (
                    <img
                      src={variation.imageUrl}
                      alt={variation.headline}
                      loading="lazy"
                      className="w-full h-32 object-cover rounded-lg mb-2"
                    />
                  ) : variation.status === 'generating' ? (
                    <div className="w-full h-32 bg-blue-50 rounded-lg mb-2 flex items-center justify-center">
                      <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                    </div>
                  ) : (
                    <div className="w-full h-32 bg-[#FCFCFC] rounded-lg mb-2 flex items-center justify-center">
                      <ImageIcon className="h-8 w-8 text-[#D1D5DB]" />
                    </div>
                  )}

                  <p className="font-medium text-sm text-[#171717] truncate">{variation.headline || '(No headline)'}</p>
                  <p className="text-xs text-[#6B7280] truncate">{variation.subheadline || '(No subheadline)'}</p>
                  <div className="flex gap-1 mt-1">
                    {variation.cta && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                        {variation.cta}
                      </span>
                    )}
                    {variation.callout && (
                      <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">
                        {variation.callout}
                      </span>
                    )}
                  </div>
                  
                  {/* Expandable prompt preview */}
                  {variation.prompt && (
                    <button
                      className="text-xs text-[#9CA3AF] hover:text-[#6B7280] mt-2 flex items-center gap-1"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedVariation(expandedVariation === variation.id ? null : variation.id);
                      }}
                    >
                      {expandedVariation === variation.id ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                      View prompt
                    </button>
                  )}
                  {expandedVariation === variation.id && variation.prompt && (
                    <p className="text-xs text-[#6B7280] mt-1 bg-[#FCFCFC] p-2 rounded-lg max-h-24 overflow-y-auto">
                      {variation.prompt}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {variations.length === 0 && (
        <div className="text-center py-12 text-[#6B7280]">
          <Grid3X3 className="h-12 w-12 mx-auto mb-3 text-[#D1D5DB]" />
          <p>No variations available</p>
          <p className="text-sm text-[#9CA3AF]">Add headlines, subheadlines, CTAs, and callouts to your campaign brief</p>
        </div>
      )}
    </div>
  );
}
