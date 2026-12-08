'use client';

import { useState, useEffect } from 'react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { SmartAdsGeneratorNodeConfig } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CORE_ANGLES } from '@/lib/knowledge/angles';
import { VISUAL_STYLES } from '@/lib/knowledge/styles';
import { Loader2, CheckCircle2, AlertCircle, Globe, FileText, Zap, FolderOpen } from 'lucide-react';
import { getSupabaseClient } from '@/lib/supabase/client';
import type { Campaign } from '@/lib/supabase/campaigns';

// Industry options for URL analysis
const INDUSTRIES = [
  { value: 'saas', label: 'SaaS / Software' },
  { value: 'ecommerce', label: 'E-commerce' },
  { value: 'courses', label: 'Courses / Info Products' },
  { value: 'coaching', label: 'Coaching / Consulting' },
  { value: 'health', label: 'Health / Wellness' },
  { value: 'finance', label: 'Finance / Fintech' },
  { value: 'local_services', label: 'Local Services' },
  { value: 'b2b', label: 'B2B / Enterprise' },
  { value: 'lifestyle', label: 'Lifestyle / Luxury' },
  { value: 'other', label: 'Other' },
];

export function SmartAdsGeneratorConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const node = nodes.find((n) => n.id === nodeId);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);

  // Fetch user's campaigns
  useEffect(() => {
    const fetchCampaigns = async () => {
      try {
        const supabase = getSupabaseClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from('campaigns')
          .select('*')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .order('updated_at', { ascending: false });

        if (!error && data) {
          setCampaigns(data);
        }
      } catch (err) {
        console.error('Error fetching campaigns:', err);
      } finally {
        setLoadingCampaigns(false);
      }
    };

    fetchCampaigns();
  }, []);

  if (!node) return null;

  const config = node.data.config as SmartAdsGeneratorNodeConfig;

  const update = (changes: Partial<SmartAdsGeneratorNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  // Toggle angle selection
  const toggleAngle = (angleId: string) => {
    const current = config.angleIds || [];
    if (current.includes(angleId)) {
      update({ angleIds: current.filter((id) => id !== angleId) });
    } else {
      update({ angleIds: [...current, angleId] });
    }
  };

  // Toggle style selection
  const toggleStyle = (styleId: string) => {
    const current = config.styleIds || [];
    if (current.includes(styleId)) {
      update({ styleIds: current.filter((id) => id !== styleId) });
    } else {
      update({ styleIds: [...current, styleId] });
    }
  };

  // Analyze URL
  const handleAnalyze = async () => {
    if (!config.productUrl || !config.industry) {
      setAnalyzeError('Please enter a URL and select an industry');
      return;
    }

    setIsAnalyzing(true);
    setAnalyzeError(null);

    try {
      const res = await fetch('/api/generate-smart-ad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze',
          url: config.productUrl,
          industry: config.industry,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Analysis failed: ${res.status}`);
      }

      const data = await res.json();

      // Store analysis results in cache
      update({
        analysisCache: {
          productSummary: data.productSummary || '',
          keyBenefits: data.keyBenefits || [],
          suggestedAngles: data.suggestedAngles || [],
          suggestedStyles: data.suggestedStyles || [],
        },
        // Auto-select suggested angles and styles
        angleIds: data.suggestedAngles?.slice(0, 3) || [],
        styleIds: data.suggestedStyles?.slice(0, 2) || [],
      });
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Calculate expected creatives
  const expectedCreatives = config.variationCount || 3;

  // Check if suggested
  const isSuggestedAngle = (angleId: string) =>
    config.analysisCache?.suggestedAngles?.includes(angleId) || false;
  const isSuggestedStyle = (styleId: string) =>
    config.analysisCache?.suggestedStyles?.includes(styleId) || false;

  return (
    <div className="space-y-6">
      {/* Source Mode Selection */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">SOURCE MODE</span>
        <div className="flex gap-2">
          <Button
            variant={config.sourceMode === 'url' ? 'default' : 'outline'}
            size="sm"
            onClick={() => update({ sourceMode: 'url' })}
            className="flex-1"
          >
            <Globe className="w-4 h-4 mr-2" />
            From URL
          </Button>
          <Button
            variant={config.sourceMode === 'manual' ? 'default' : 'outline'}
            size="sm"
            onClick={() => update({ sourceMode: 'manual' })}
            className="flex-1"
          >
            <FileText className="w-4 h-4 mr-2" />
            Manual Input
          </Button>
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* URL Mode — Product Analysis */}
      {config.sourceMode === 'url' && (
        <div className="space-y-4">
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">PRODUCT ANALYSIS</span>
        <div className="space-y-4 p-4 bg-[#222] rounded-xl border border-[#333]">
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Product URL</Label>
            <Input
              value={config.productUrl}
              onChange={(e) => update({ productUrl: e.target.value })}
              placeholder="https://example.com/product"
              className="bg-[#1e1e1e] rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Industry</Label>
            <Select
              value={config.industry}
              onValueChange={(v) => update({ industry: v })}
            >
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue placeholder="Select industry..." />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                {INDUSTRIES.map((ind) => (
                  <SelectItem key={ind.value} value={ind.value}>
                    {ind.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            onClick={handleAnalyze}
            disabled={isAnalyzing || !config.productUrl || !config.industry}
            className="w-full"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : config.analysisCache ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2 text-green-500" />
                Re-analyze URL
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 mr-2" />
                Analyze URL
              </>
            )}
          </Button>

          {analyzeError && (
            <div className="flex items-center gap-2 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4" />
              {analyzeError}
            </div>
          )}

          {/* Analysis Results */}
          {config.analysisCache && (
            <div className="mt-4 p-3 bg-green-900/20 border border-green-800/30 rounded-xl">
              <div className="flex items-center gap-2 text-green-400 font-medium mb-2">
                <CheckCircle2 className="w-4 h-4" />
                Analysis Complete
              </div>
              <p className="text-[13px] text-[#e0e0e0]">{config.analysisCache.productSummary}</p>
              {config.analysisCache.keyBenefits?.length > 0 && (
                <div className="mt-2">
                  <span className="text-[11px] text-[#CDCDCD]">Key benefits:</span>
                  <ul className="text-[13px] text-[#e0e0e0] list-disc list-inside">
                    {config.analysisCache.keyBenefits.slice(0, 3).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
        </div>
      )}

      {/* Manual Mode — Product Analysis */}
      {config.sourceMode === 'manual' && (
        <div className="space-y-4">
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">PRODUCT ANALYSIS</span>
        <div className="space-y-4 p-4 bg-[#222] rounded-xl border border-[#333]">
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Industry <span className="text-red-500">*</span></Label>
            <Select
              value={config.industry}
              onValueChange={(v) => update({ industry: v })}
            >
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue placeholder="Select industry..." />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                {INDUSTRIES.map((ind) => (
                  <SelectItem key={ind.value} value={ind.value}>
                    {ind.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Product Description <span className="text-red-500">*</span></Label>
            <Textarea
              value={config.productDescription}
              onChange={(e) => update({ productDescription: e.target.value })}
              placeholder="Describe your product or service..."
              className="bg-[#1e1e1e] min-h-[80px] rounded-xl text-[13px] focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Target Audience <span className="text-red-500">*</span></Label>
            <Input
              value={config.targetAudience}
              onChange={(e) => update({ targetAudience: e.target.value })}
              placeholder="e.g., Busy entrepreneurs, new parents..."
              className="bg-[#1e1e1e] rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Brand Voice (Optional)</Label>
            <Input
              value={config.brandVoice}
              onChange={(e) => update({ brandVoice: e.target.value })}
              placeholder="e.g., Professional, friendly, bold..."
              className="bg-[#1e1e1e] rounded-xl"
            />
          </div>
        </div>
        </div>
      )}

      <div className="h-px bg-[#2a2a2a]" />

      {/* Angle Selection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">ANGLES</span>
          <span className="text-[11px] text-[#CDCDCD]">
            {config.angleIds?.length || 0} selected
          </span>
        </div>
        <div className="grid gap-2 max-h-[300px] overflow-y-auto pr-2">
          {CORE_ANGLES.map((angle) => {
            const isSelected = config.angleIds?.includes(angle.id);
            const isSuggested = isSuggestedAngle(angle.id);

            return (
              <div
                key={angle.id}
                onClick={() => toggleAngle(angle.id)}
                className={`p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
                  isSelected
                    ? 'bg-yellow-900/20 border-yellow-700/30'
                    : 'bg-[#222] border-[#333] hover:border-[#ABABAB] hover:shadow-sm'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => toggleAngle(angle.id)}
                    className="mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-medium text-[#e0e0e0]">{angle.name}</span>
                      {isSuggested && (
                        <span className="px-1.5 py-0.5 text-[10px] font-medium bg-green-100 text-green-400 rounded-md">
                          AI Pick
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#CDCDCD] mt-0.5">{angle.description}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Style Selection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">STYLES</span>
          <span className="text-[11px] text-[#CDCDCD]">
            {config.styleIds?.length || 0} selected
          </span>
        </div>
        <div className="grid gap-2 max-h-[300px] overflow-y-auto pr-2">
          {VISUAL_STYLES.map((style) => {
            const isSelected = config.styleIds?.includes(style.id);
            const isSuggested = isSuggestedStyle(style.id);

            return (
              <div
                key={style.id}
                onClick={() => toggleStyle(style.id)}
                className={`p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
                  isSelected
                    ? 'bg-yellow-900/20 border-yellow-700/30'
                    : 'bg-[#222] border-[#333] hover:border-[#ABABAB] hover:shadow-sm'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => toggleStyle(style.id)}
                    className="mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-medium text-[#e0e0e0]">{style.display_name}</span>
                      {isSuggested && (
                        <span className="px-1.5 py-0.5 text-[10px] font-medium bg-green-100 text-green-400 rounded-md">
                          AI Pick
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#CDCDCD] mt-0.5">{style.when_to_use}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Style Option */}
      <div className="space-y-3 p-4 bg-[#222] rounded-xl border border-[#333]">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0] font-medium">Custom Visual Style</Label>
            <p className="text-[11px] text-[#CDCDCD]">Add custom style description for image generation</p>
          </div>
          <Switch
            checked={config.useCustomStyle}
            onCheckedChange={(v) => update({ useCustomStyle: v })}
          />
        </div>
        {config.useCustomStyle && (
          <Textarea
            value={config.customStyleDescription}
            onChange={(e) => update({ customStyleDescription: e.target.value })}
            placeholder="e.g., Neon cyberpunk aesthetic with purple and blue gradients, futuristic UI elements..."
            className="bg-[#1e1e1e] min-h-[60px] rounded-xl text-[13px] focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
          />
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Custom Text Option */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">CUSTOM TEXT</span>
      <div className="space-y-3 p-4 bg-[#222] rounded-xl border border-[#333]">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0] font-medium">Custom Ad Text</Label>
            <p className="text-[11px] text-[#CDCDCD]">Use your own headlines instead of AI-generated</p>
          </div>
          <Switch
            checked={config.useCustomText}
            onCheckedChange={(v) => update({ useCustomText: v })}
          />
        </div>
        {config.useCustomText && (
          <div className="space-y-4 mt-3">
            <div className="space-y-2">
              <Label className="text-[13px] text-[#e0e0e0]">Headlines (one per line, up to {config.variationCount})</Label>
              <Textarea
                value={(config.customHeadlines || []).join('\n')}
                onChange={(e) => update({ customHeadlines: e.target.value.split('\n').filter(Boolean).slice(0, config.variationCount) })}
                placeholder="Your First Headline&#10;Your Second Headline&#10;Your Third Headline"
                className="bg-[#1e1e1e] min-h-[60px] rounded-xl text-[13px] focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[13px] text-[#e0e0e0]">Subheadlines/Body Text (one per line)</Label>
              <Textarea
                value={(config.customSubheadlines || []).join('\n')}
                onChange={(e) => update({ customSubheadlines: e.target.value.split('\n').filter(Boolean).slice(0, config.variationCount) })}
                placeholder="Supporting text for headline 1&#10;Supporting text for headline 2&#10;Supporting text for headline 3"
                className="bg-[#1e1e1e] min-h-[60px] rounded-xl text-[13px] focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[13px] text-[#e0e0e0]">CTAs (one per line)</Label>
              <Textarea
                value={(config.customCtas || []).join('\n')}
                onChange={(e) => update({ customCtas: e.target.value.split('\n').filter(Boolean).slice(0, config.variationCount) })}
                placeholder="Shop Now&#10;Learn More&#10;Get Started"
                className="bg-[#1e1e1e] min-h-[40px] rounded-xl text-[13px] focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
              />
            </div>
          </div>
        )}
      </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Variation Count */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">VARIATION SETTINGS</span>
        <div className="flex items-center justify-between">
          <Label className="text-[13px] text-[#e0e0e0] font-medium">Variation Count</Label>
          <span className="text-[13px] font-medium text-yellow-400">{config.variationCount}</span>
        </div>
        <Slider
          value={[config.variationCount]}
          onValueChange={([v]) => update({ variationCount: v as 1 | 2 | 3 | 4 | 5 | 6 })}
          min={1}
          max={6}
          step={1}
          className="py-2"
        />
        <p className="text-[11px] text-[#CDCDCD]">
          Number of unique ad creatives to generate
        </p>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Image Settings */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">IMAGE SETTINGS</span>
      <div className="space-y-4 p-4 bg-[#222] rounded-xl border border-[#333]">

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Aspect Ratio</Label>
          <Select
            value={config.aspectRatio}
            onValueChange={(v) => update({ aspectRatio: v as SmartAdsGeneratorNodeConfig['aspectRatio'] })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="1:1">1:1 (Square - Feed)</SelectItem>
              <SelectItem value="4:5">4:5 (Portrait - Feed)</SelectItem>
              <SelectItem value="9:16">9:16 (Vertical - Stories/Reels)</SelectItem>
              <SelectItem value="16:9">16:9 (Landscape - YouTube)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Resolution</Label>
          <Select
            value={config.resolution}
            onValueChange={(v) => update({ resolution: v as '1K' | '2K' })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="1K">1K (1024px)</SelectItem>
              <SelectItem value="2K">2K (2048px)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Export Settings */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">EXPORT SETTINGS</span>
      <div className="space-y-4 p-4 bg-[#222] rounded-xl border border-[#333]">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0] font-medium">Auto-Export to Library</Label>
            <p className="text-[11px] text-[#CDCDCD]">
              Automatically save all generated creatives to your media library
            </p>
          </div>
          <Switch
            checked={config.autoExportToLibrary}
            onCheckedChange={(v) => update({ autoExportToLibrary: v })}
          />
        </div>

        {/* Campaign Selector - Only show when auto-export is enabled */}
        {config.autoExportToLibrary && (
          <div className="space-y-2 pt-2 border-t border-[#333]">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#ABABAB]" />
              <Label className="text-[13px] text-[#e0e0e0]">Add to Campaign (Optional)</Label>
            </div>
            <Select
              value={config.campaignId || 'none'}
              onValueChange={(v) => update({ campaignId: v === 'none' ? null : v })}
              disabled={loadingCampaigns}
            >
              <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue placeholder={loadingCampaigns ? 'Loading...' : 'Select a campaign...'} />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                <SelectItem value="none">
                  <span className="text-[#ABABAB]">No campaign (Library only)</span>
                </SelectItem>
                {campaigns.map((campaign) => (
                  <SelectItem key={campaign.id} value={campaign.id}>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: campaign.color }}
                      />
                      <span>{campaign.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {campaigns.length === 0 && !loadingCampaigns && (
              <p className="text-[11px] text-[#CDCDCD]">
                No active campaigns found. Create one in the Campaigns page.
              </p>
            )}
          </div>
        )}
      </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* Preview Summary */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">PREVIEW SUMMARY</span>
      <div className="p-4 bg-yellow-900/20 border border-yellow-800/30 rounded-xl">
        <div className="flex items-center gap-2 text-yellow-700 font-medium mb-2">
          <Zap className="w-4 h-4" />
          Preview Summary
        </div>
        <ul className="text-[13px] text-[#e0e0e0] space-y-1">
          <li>
            <span className="text-[#ABABAB]">Creatives:</span>{' '}
            <strong>{expectedCreatives}</strong>
          </li>
          <li>
            <span className="text-[#ABABAB]">Angles:</span>{' '}
            <strong>{config.angleIds?.length || 0}</strong> selected
          </li>
          <li>
            <span className="text-[#ABABAB]">Styles:</span>{' '}
            <strong>{config.styleIds?.length || 0}</strong> selected
          </li>
          <li>
            <span className="text-[#ABABAB]">Format:</span>{' '}
            <strong>
              {config.aspectRatio} @ {config.resolution}
            </strong>
          </li>
          <li>
            <span className="text-[#ABABAB]">Auto-export:</span>{' '}
            <strong>{config.autoExportToLibrary ? 'Yes' : 'No'}</strong>
          </li>
          {config.autoExportToLibrary && config.campaignId && (
            <li>
              <span className="text-[#ABABAB]">Campaign:</span>{' '}
              <strong>
                {campaigns.find((c) => c.id === config.campaignId)?.name || 'Selected'}
              </strong>
            </li>
          )}
        </ul>
      </div>
      </div>
    </div>
  );
}
