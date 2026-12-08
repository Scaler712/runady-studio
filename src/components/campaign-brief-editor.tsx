'use client';

import { useState, useEffect } from 'react';
import {
  Save, Loader2, Plus, X, Upload, Image as ImageIcon,
  Building2, Palette, Type, Target, Sparkles, DollarSign,
  FileText, Wand2, Grid3X3, ChevronDown, ChevronRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  CampaignBrief,
  CampaignBriefInsert,
  getCampaignBrief,
  upsertCampaignBrief,
  generateVariationMatrix,
} from '@/lib/supabase/campaign-briefs';
import { toast } from 'sonner';

interface CampaignBriefEditorProps {
  campaignId: string;
  campaignName: string;
  onBriefSaved?: (brief: CampaignBrief) => void;
}

const TONE_OPTIONS = [
  'professional', 'casual', 'friendly', 'edgy', 'luxurious',
  'playful', 'authoritative', 'empathetic', 'bold', 'minimalist'
];

const PRESET_COLORS = [
  '#000000', '#FFFFFF', '#EF4444', '#F97316', '#F59E0B',
  '#22C55E', '#14B8A6', '#3B82F6', '#6366F1', '#8B5CF6',
  '#EC4899', '#F43F5E'
];

export function CampaignBriefEditor({ campaignId, campaignName, onBriefSaved }: CampaignBriefEditorProps) {
  const [brief, setBrief] = useState<Partial<CampaignBriefInsert> & { id?: string }>({
    campaign_id: campaignId,
    business_type: 'service',
    brand_colors: [],
    brand_fonts: [],
    tone_of_voice: 'professional',
    reference_images: [],
    product_images: [],
    headlines: [],
    subheadlines: [],
    ctas: [],
    callouts: [],
    price_points: [],
    offers: [],
  });
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingScripts, setIsGeneratingScripts] = useState(false);
  
  // Expanded sections
  const [expandedSections, setExpandedSections] = useState({
    business: true,
    brand: true,
    visuals: true,
    textVariations: true,
    pricing: false,
  });
  
  // Text input states for adding items
  const [newHeadline, setNewHeadline] = useState('');
  const [newSubheadline, setNewSubheadline] = useState('');
  const [newCta, setNewCta] = useState('');
  const [newCallout, setNewCallout] = useState('');
  const [newOffer, setNewOffer] = useState('');
  const [newPricePoint, setNewPricePoint] = useState('');
  const [newReferenceImage, setNewReferenceImage] = useState('');
  const [newProductImage, setNewProductImage] = useState('');
  const [newColor, setNewColor] = useState('#3B82F6');

  useEffect(() => {
    loadBrief();
  }, [campaignId]);

  const loadBrief = async () => {
    setIsLoading(true);
    const existingBrief = await getCampaignBrief(campaignId);
    if (existingBrief) {
      // Convert null values to undefined for compatibility
      setBrief({
        ...existingBrief,
        business_name: existingBrief.business_name ?? undefined,
        business_description: existingBrief.business_description ?? undefined,
        target_audience: existingBrief.target_audience ?? undefined,
        unique_value_proposition: existingBrief.unique_value_proposition ?? undefined,
        style_notes: existingBrief.style_notes ?? undefined,
        product_name: existingBrief.product_name ?? undefined,
        product_description: existingBrief.product_description ?? undefined,
        service_name: existingBrief.service_name ?? undefined,
        service_description: existingBrief.service_description ?? undefined,
      });
    }
    setIsLoading(false);
  };

  const handleSave = async () => {
    setIsSaving(true);
    const saved = await upsertCampaignBrief({
      ...brief,
      campaign_id: campaignId,
    } as CampaignBriefInsert);
    
    if (saved) {
      toast.success('Campaign brief saved');
      onBriefSaved?.(saved);
    } else {
      toast.error('Failed to save campaign brief');
    }
    setIsSaving(false);
  };

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const addToArray = (field: keyof CampaignBriefInsert, value: string) => {
    if (!value.trim()) return;
    const current = (brief[field] as string[]) || [];
    if (!current.includes(value.trim())) {
      setBrief(prev => ({ ...prev, [field]: [...current, value.trim()] }));
    }
  };

  const removeFromArray = (field: keyof CampaignBriefInsert, index: number) => {
    const current = (brief[field] as string[]) || [];
    setBrief(prev => ({ ...prev, [field]: current.filter((_, i) => i !== index) }));
  };

  const generateImageScripts = async () => {
    setIsGeneratingScripts(true);
    try {
      const response = await fetch('/api/generate-image-scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: brief.business_name,
          businessType: brief.business_type,
          businessDescription: brief.business_description,
          targetAudience: brief.target_audience,
          uniqueValueProposition: brief.unique_value_proposition,
          toneOfVoice: brief.tone_of_voice,
          serviceName: brief.service_name,
          serviceDescription: brief.service_description,
          productName: brief.product_name,
          productDescription: brief.product_description,
          existingHeadlines: brief.headlines,
          existingCtas: brief.ctas,
        }),
      });

      if (!response.ok) throw new Error('Failed to generate scripts');

      const data = await response.json();
      
      // Merge generated content with existing
      setBrief(prev => ({
        ...prev,
        headlines: [...new Set([...(prev.headlines || []), ...data.headlines])],
        subheadlines: [...new Set([...(prev.subheadlines || []), ...data.subheadlines])],
        ctas: [...new Set([...(prev.ctas || []), ...data.ctas])],
        callouts: [...new Set([...(prev.callouts || []), ...data.callouts])],
      }));
      
      toast.success('Generated new text variations');
    } catch (error) {
      toast.error('Failed to generate scripts');
      console.error(error);
    }
    setIsGeneratingScripts(false);
  };

  // Calculate variation matrix preview
  const variationPreview = generateVariationMatrix(
    brief.headlines || [],
    brief.subheadlines || [],
    brief.ctas || [],
    brief.callouts || [],
    50
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
      </div>
    );
  }

  const ArrayInputSection = ({
    label,
    items,
    field,
    inputValue,
    setInputValue,
    placeholder,
    hint,
  }: {
    label: string;
    items: string[];
    field: keyof CampaignBriefInsert;
    inputValue: string;
    setInputValue: (v: string) => void;
    placeholder: string;
    hint?: string;
  }) => (
    <div className="space-y-2">
      <div>
        <Label className="text-sm">{label}</Label>
        {hint && <p className="text-[10px] text-[#9CA3AF] mt-0.5">{hint}</p>}
      </div>
      <div className="flex gap-2">
        <Input
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={placeholder}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addToArray(field, inputValue);
              setInputValue('');
            }
          }}
        />
        <Button
          type="button"
          size="sm"
          onClick={() => {
            addToArray(field, inputValue);
            setInputValue('');
          }}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {items.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {items.map((item, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 px-3 py-1 bg-[#F3F4F6] rounded-full text-sm text-[#374151]"
            >
              {item}
              <button
                onClick={() => removeFromArray(field, i)}
                className="text-[#9CA3AF] hover:text-[#6B7280]"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#171717] tracking-tight">Campaign Brief</h2>
          <p className="text-sm text-[#9CA3AF] mt-1">Configure context for {campaignName}</p>
        </div>
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Save Brief
        </Button>
      </div>

      {/* Business Context */}
      <Card>
        <CardHeader className="cursor-pointer py-3" onClick={() => toggleSection('business')}>
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Business Context
            </span>
            {expandedSections.business ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </CardTitle>
        </CardHeader>
        {expandedSections.business && (
          <CardContent className="pt-0 space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Business Name</Label>
                <p className="text-[10px] text-[#9CA3AF] mb-1">Your company or brand name as it appears publicly</p>
                <Input
                  value={brief.business_name || ''}
                  onChange={(e) => setBrief(prev => ({ ...prev, business_name: e.target.value }))}
                  placeholder="Acme Corp"
                />
              </div>
              <div>
                <Label>Business Type</Label>
                <select
                  value={brief.business_type}
                  onChange={(e) => setBrief(prev => ({ ...prev, business_type: e.target.value as 'product' | 'service' }))}
                  className="w-full mt-1 px-3 py-2 border border-[rgba(34,42,53,0.07)] rounded-xl text-sm bg-white text-[#171717]"
                >
                  <option value="service">Service-based</option>
                  <option value="product">Product-based</option>
                </select>
              </div>
            </div>
            
            <div>
              <Label>Business Description</Label>
              <Textarea
                value={brief.business_description || ''}
                onChange={(e) => setBrief(prev => ({ ...prev, business_description: e.target.value }))}
                placeholder="What does the business do? Who are the customers?"
                className="min-h-[80px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{brief.business_type === 'service' ? 'Service Name' : 'Product Name'}</Label>
                <Input
                  value={brief.business_type === 'service' ? (brief.service_name || '') : (brief.product_name || '')}
                  onChange={(e) => setBrief(prev => ({
                    ...prev,
                    [brief.business_type === 'service' ? 'service_name' : 'product_name']: e.target.value
                  }))}
                  placeholder={brief.business_type === 'service' ? 'Marketing Consulting' : 'Premium Widget'}
                />
              </div>
              <div>
                <Label>Target Audience</Label>
                <p className="text-[10px] text-[#9CA3AF] mb-1">Demographics, interests, and pain points of your ideal customer</p>
                <Input
                  value={brief.target_audience || ''}
                  onChange={(e) => setBrief(prev => ({ ...prev, target_audience: e.target.value }))}
                  placeholder="Small business owners, 25-45"
                />
              </div>
            </div>

            <div>
              <Label>{brief.business_type === 'service' ? 'Service Description' : 'Product Description'}</Label>
              <Textarea
                value={brief.business_type === 'service' ? (brief.service_description || '') : (brief.product_description || '')}
                onChange={(e) => setBrief(prev => ({
                  ...prev,
                  [brief.business_type === 'service' ? 'service_description' : 'product_description']: e.target.value
                }))}
                placeholder="Detailed description..."
                className="min-h-[60px]"
              />
            </div>

            <div>
              <Label>Unique Value Proposition</Label>
              <p className="text-[10px] text-[#9CA3AF] mb-1">What sets you apart from competitors? Key benefits that make customers choose you</p>
              <Textarea
                value={brief.unique_value_proposition || ''}
                onChange={(e) => setBrief(prev => ({ ...prev, unique_value_proposition: e.target.value }))}
                placeholder="What makes this business unique? Key differentiators..."
                className="min-h-[60px]"
              />
            </div>
          </CardContent>
        )}
      </Card>

      {/* Brand Guidelines */}
      <Card>
        <CardHeader className="cursor-pointer py-3" onClick={() => toggleSection('brand')}>
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Palette className="h-4 w-4" />
              Brand Guidelines
            </span>
            {expandedSections.brand ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </CardTitle>
        </CardHeader>
        {expandedSections.brand && (
          <CardContent className="pt-0 space-y-4">
            <div>
              <Label>Tone of Voice</Label>
              <select
                value={brief.tone_of_voice}
                onChange={(e) => setBrief(prev => ({ ...prev, tone_of_voice: e.target.value }))}
                className="w-full mt-1 px-3 py-2 border border-[rgba(34,42,53,0.07)] rounded-xl text-sm bg-white text-[#171717]"
              >
                {TONE_OPTIONS.map(tone => (
                  <option key={tone} value={tone}>{tone.charAt(0).toUpperCase() + tone.slice(1)}</option>
                ))}
              </select>
            </div>

            <div>
              <Label>Brand Colors</Label>
              <div className="flex gap-2 mt-2 flex-wrap">
                {PRESET_COLORS.map(color => (
                  <button
                    key={color}
                    onClick={() => addToArray('brand_colors', color)}
                    className="w-8 h-8 rounded-md border-2 border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.15)]"
                    style={{ backgroundColor: color }}
                    title={color}
                  />
                ))}
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer"
                  />
                  <Button size="sm" variant="outline" onClick={() => addToArray('brand_colors', newColor)}>
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
              </div>
              {(brief.brand_colors || []).length > 0 && (
                <div className="flex gap-2 mt-3">
                  <span className="text-sm text-[#6B7280]">Selected:</span>
                  {(brief.brand_colors || []).map((color, i) => (
                    <button
                      key={i}
                      onClick={() => removeFromArray('brand_colors', i)}
                      className="w-6 h-6 rounded border-2 border-[rgba(34,42,53,0.06)] hover:opacity-70"
                      style={{ backgroundColor: color }}
                      title={`${color} - Click to remove`}
                    />
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Visual References */}
      <Card>
        <CardHeader className="cursor-pointer py-3" onClick={() => toggleSection('visuals')}>
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4" />
              Visual References
              <span className="text-xs font-normal text-[#9CA3AF]">
                ({(brief.reference_images || []).length}/4+ reference images)
              </span>
            </span>
            {expandedSections.visuals ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </CardTitle>
        </CardHeader>
        {expandedSections.visuals && (
          <CardContent className="pt-0 space-y-4">
            {/* Reference Images */}
            <div>
              <Label>Reference Images (Style Inspiration)</Label>
              <p className="text-xs text-[#6B7280] mb-2">Add URLs to images that represent the visual style you want</p>
              <div className="flex gap-2">
                <Input
                  value={newReferenceImage}
                  onChange={(e) => setNewReferenceImage(e.target.value)}
                  placeholder="https://example.com/reference.jpg"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addToArray('reference_images', newReferenceImage);
                      setNewReferenceImage('');
                    }
                  }}
                />
                <Button
                  size="sm"
                  onClick={() => {
                    addToArray('reference_images', newReferenceImage);
                    setNewReferenceImage('');
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {(brief.reference_images || []).length > 0 && (
                <div className="grid grid-cols-4 gap-2 mt-3">
                  {(brief.reference_images || []).map((url, i) => (
                    <div key={i} className="relative group">
                      <img
                        src={url}
                        alt={`Reference ${i + 1}`}
                        loading="lazy"
                        className="w-full h-24 object-cover rounded-md border"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect fill="%23f3f4f6" width="100" height="100"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%239ca3af">Error</text></svg>';
                        }}
                      />
                      <button
                        onClick={() => removeFromArray('reference_images', i)}
                        className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Product Images (optional) */}
            {brief.business_type === 'product' && (
              <div>
                <Label>Product Images</Label>
                <div className="flex gap-2">
                  <Input
                    value={newProductImage}
                    onChange={(e) => setNewProductImage(e.target.value)}
                    placeholder="https://example.com/product.jpg"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addToArray('product_images', newProductImage);
                        setNewProductImage('');
                      }
                    }}
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      addToArray('product_images', newProductImage);
                      setNewProductImage('');
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {(brief.product_images || []).length > 0 && (
                  <div className="grid grid-cols-4 gap-2 mt-3">
                    {(brief.product_images || []).map((url, i) => (
                      <div key={i} className="relative group">
                        <img
                          src={url}
                          alt={`Product ${i + 1}`}
                          loading="lazy"
                          className="w-full h-24 object-cover rounded-md border"
                        />
                        <button
                          onClick={() => removeFromArray('product_images', i)}
                          className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div>
              <Label>Style Notes</Label>
              <Textarea
                value={brief.style_notes || ''}
                onChange={(e) => setBrief(prev => ({ ...prev, style_notes: e.target.value }))}
                placeholder="Describe the visual style: modern, minimalist, bold colors, lifestyle photography..."
                className="min-h-[60px]"
              />
            </div>
          </CardContent>
        )}
      </Card>

      {/* Text Variations */}
      <Card>
        <CardHeader className="cursor-pointer py-3" onClick={() => toggleSection('textVariations')}>
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Type className="h-4 w-4" />
              Text Variations
              <span className="text-xs font-normal text-[#9CA3AF]">
                ({variationPreview.total} possible combinations)
              </span>
            </span>
            {expandedSections.textVariations ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </CardTitle>
        </CardHeader>
        {expandedSections.textVariations && (
          <CardContent className="pt-0 space-y-5">
            {/* AI Generate Button */}
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={generateImageScripts}
                disabled={isGeneratingScripts || !brief.business_description}
              >
                {isGeneratingScripts ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Wand2 className="h-4 w-4 mr-2" />
                )}
                Generate with AI
              </Button>
            </div>

            <ArrayInputSection
              label="Headlines"
              hint="Primary attention-grabbing text. Add multiple to create variations."
              items={brief.headlines || []}
              field="headlines"
              inputValue={newHeadline}
              setInputValue={setNewHeadline}
              placeholder="e.g., Transform Your Business Today"
            />

            <ArrayInputSection
              label="Subheadlines"
              hint="Supporting text that adds context or credibility to the headline."
              items={brief.subheadlines || []}
              field="subheadlines"
              inputValue={newSubheadline}
              setInputValue={setNewSubheadline}
              placeholder="e.g., Join 10,000+ satisfied customers"
            />

            <ArrayInputSection
              label="CTAs (Call to Action)"
              hint="What should the viewer do next? Keep it short and action-oriented."
              items={brief.ctas || []}
              field="ctas"
              inputValue={newCta}
              setInputValue={setNewCta}
              placeholder="e.g., Get Started Free"
            />

            <ArrayInputSection
              label="Callouts"
              hint="Urgency triggers, social proof, or bonus value that support the CTA."
              items={brief.callouts || []}
              field="callouts"
              inputValue={newCallout}
              setInputValue={setNewCallout}
              placeholder="e.g., Limited Time Offer"
            />

            {/* Variation Matrix Preview */}
            {variationPreview.total > 1 && (
              <div className="mt-4 p-3 bg-[#F9FAFB] rounded-xl border border-[rgba(34,42,53,0.06)]">
                <div className="flex items-center gap-2 text-[#374151] text-sm font-medium mb-2">
                  <Grid3X3 className="h-4 w-4" />
                  Variation Matrix
                </div>
                <p className="text-xs text-[#374151]">
                  {(brief.headlines || []).length} headlines x {(brief.subheadlines || []).length} subheadlines x {(brief.ctas || []).length} CTAs x {(brief.callouts || []).length} callouts = <strong>{variationPreview.total} combinations</strong>
                </p>
                {variationPreview.total > 50 && (
                  <p className="text-xs text-[#6B7280] mt-1">
                    (Limited to 50 combinations per batch)
                  </p>
                )}
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {/* Pricing & Offers */}
      <Card>
        <CardHeader className="cursor-pointer py-3" onClick={() => toggleSection('pricing')}>
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Pricing & Offers
            </span>
            {expandedSections.pricing ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </CardTitle>
        </CardHeader>
        {expandedSections.pricing && (
          <CardContent className="pt-0 space-y-4">
            <ArrayInputSection
              label="Price Points"
              items={brief.price_points || []}
              field="price_points"
              inputValue={newPricePoint}
              setInputValue={setNewPricePoint}
              placeholder="e.g., $99/month"
            />

            <ArrayInputSection
              label="Offers"
              items={brief.offers || []}
              field="offers"
              inputValue={newOffer}
              setInputValue={setNewOffer}
              placeholder="e.g., 50% off first month"
            />
          </CardContent>
        )}
      </Card>
    </div>
  );
}
