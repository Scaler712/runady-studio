'use client';

import { useState, useEffect, useRef } from 'react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { InfluencerSwapNodeConfig, InfluencerSwapImage } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { IMAGE_MODELS, ASPECT_RATIOS, IMAGE_RESOLUTIONS, IMAGE_OUTPUT_FORMATS } from '@/lib/workflows/constants';
import {
  Loader2,
  Plus,
  X,
  Search,
  CheckCircle2,
  Upload,
  Eye,
  Save,
  FolderOpen,
  Trash2,
  RefreshCw,
  AlertTriangle,
  User,
} from 'lucide-react';
import {
  saveInfluencerTemplate,
  loadInfluencerTemplates,
  deleteInfluencerTemplate,
  type InfluencerTemplate,
} from '@/lib/workflows/influencer-templates';
import {
  saveAvatar,
  loadAvatars,
  deleteAvatar,
  type SavedAvatar,
} from '@/lib/workflows/saved-avatars';
import { createClient } from '@/lib/supabase/client';
import { useWorkspace } from '@/context/workspace-context';

interface BrandKitCharacter {
  id: string;
  name: string;
  imageUrls: string[];
  primaryImageUrl: string | null;
}

/** Get display URL — prefer base64 thumbnail, fallback to proxy. */
function displayUrl(img: InfluencerSwapImage): string {
  if (img.thumbnail) return img.thumbnail;
  if (img.url.startsWith('/') || img.url.startsWith('data:') || img.url.includes('supabase.co')) {
    return img.url;
  }
  return `/api/image-proxy?url=${encodeURIComponent(img.url)}`;
}

/** Map scrape errors to friendly messages. */
function friendlyError(error: string): string {
  if (error.includes('credits exhausted') || error.includes('usage limit') || error.includes('usage hard limit'))
    return 'Instagram scraping quota exceeded.';
  if (error.includes('Invalid Apify'))
    return 'Instagram scraping is not configured. Please contact support.';
  if (error.includes('429'))
    return 'Too many requests. Please wait a moment and try again.';
  if (error.includes('timeout') || error.includes('Timeout'))
    return 'Scraping timed out. Try reducing the number of profiles or try again.';
  return error;
}

export function InfluencerSwapConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const { workspaceId } = useWorkspace();
  const node = nodes.find((n) => n.id === nodeId);

  const [profileInput, setProfileInput] = useState('');
  const [isScraping, setIsScraping] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [wasCached, setWasCached] = useState(false);
  const [templates, setTemplates] = useState<InfluencerTemplate[]>([]);
  const [templateName, setTemplateName] = useState('');
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Saved avatars state
  const [savedAvatars, setSavedAvatars] = useState<SavedAvatar[]>([]);
  const [avatarName, setAvatarName] = useState('');
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [showSaveAvatar, setShowSaveAvatar] = useState(false);

  // Brand kit characters state
  const [brandKitChars, setBrandKitChars] = useState<BrandKitCharacter[]>([]);
  const [loadingChars, setLoadingChars] = useState(false);

  // Load templates + saved avatars on mount
  useEffect(() => {
    loadInfluencerTemplates()
      .then(setTemplates)
      .catch((err) => console.error('Failed to load templates:', err));

    loadAvatars()
      .then(setSavedAvatars)
      .catch((err) => console.error('Failed to load avatars:', err));
  }, []);

  // Load brand kit characters
  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    setLoadingChars(true);
    (async () => {
      const supabase = createClient();
      const { data: chars } = await supabase
        .from('influencer_characters')
        .select(`
          id, name,
          influencer_character_images(image_url, is_primary)
        `)
        .eq('workspace_id', workspaceId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (cancelled) return;

      const options: BrandKitCharacter[] = (chars || []).map((c: {
        id: string;
        name: string;
        influencer_character_images: { image_url: string; is_primary: boolean }[];
      }) => {
        const images = c.influencer_character_images || [];
        const primary = images.find((img) => img.is_primary);
        return {
          id: c.id,
          name: c.name,
          imageUrls: images.map((img) => img.image_url),
          primaryImageUrl: primary?.image_url || images[0]?.image_url || null,
        };
      });

      setBrandKitChars(options.filter((c) => c.imageUrls.length > 0));
      setLoadingChars(false);
    })();
    return () => { cancelled = true; };
  }, [workspaceId]);

  if (!node) return null;

  const config = node.data.config as InfluencerSwapNodeConfig;

  const update = (changes: Partial<InfluencerSwapNodeConfig>) => {
    updateNodeConfig(nodeId, { ...config, ...changes });
  };

  // Safe array accessors — guard against undefined from sparse DB configs
  const profiles = config.profiles ?? [];
  const scrapedImages = config.scrapedImages ?? [];
  const manualReferenceImages = config.manualReferenceImages ?? [];

  // --- Profile Management ---
  const addProfile = () => {
    const trimmed = profileInput.trim();
    if (!trimmed) return;

    const newProfiles = trimmed
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p && !profiles.includes(p));

    if (newProfiles.length > 0) {
      update({ profiles: [...profiles, ...newProfiles] });
    }
    setProfileInput('');
  };

  const removeProfile = (index: number) => {
    update({ profiles: profiles.filter((_, i) => i !== index) });
  };

  // --- Scraping ---
  const handleScrape = async (forceRefresh = false) => {
    if (profiles.length === 0) return;
    setIsScraping(true);
    setScrapeError(null);
    setWasCached(false);

    try {
      const res = await fetch('/api/instagram/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profiles: profiles, limit: 50, forceRefresh }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Scrape failed: ${res.status}`);
      }

      if (data.cached) setWasCached(true);

      const images: InfluencerSwapImage[] = (data.images || []).map(
        (img: { url: string; thumbnail?: string; profileUsername?: string; caption?: string }) => ({
          url: img.url,
          thumbnail: img.thumbnail,
          selected: false,
          profileUsername: img.profileUsername,
          caption: img.caption,
        })
      );

      update({ scrapedImages: images });
    } catch (err) {
      setScrapeError(friendlyError(err instanceof Error ? err.message : 'Scrape failed'));
    } finally {
      setIsScraping(false);
    }
  };

  // --- Image Selection ---
  const toggleImage = (index: number) => {
    const updated = [...scrapedImages];
    updated[index] = { ...updated[index], selected: !updated[index].selected };
    update({ scrapedImages: updated });
  };

  const selectAll = () => {
    update({
      scrapedImages: scrapedImages.map((img) => ({ ...img, selected: true })),
    });
  };

  const deselectAll = () => {
    update({
      scrapedImages: scrapedImages.map((img) => ({ ...img, selected: false })),
    });
  };

  const selectedCount = scrapedImages.filter((img) => img.selected).length;

  // --- Manual Upload ---
  const handleManualUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('fileName', file.name);

    try {
      const res = await fetch('/api/workflows/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        update({
          manualReferenceImages: [...manualReferenceImages, data.url],
        });
      }
    } catch (err) {
      console.error('Upload error:', err);
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeManualImage = (index: number) => {
    update({
      manualReferenceImages: manualReferenceImages.filter((_, i) => i !== index),
    });
  };

  // --- Saved Avatars ---
  const handleSaveAvatar = async () => {
    if (!avatarName.trim() || manualReferenceImages.length === 0) return;
    setIsSavingAvatar(true);

    try {
      await saveAvatar(avatarName.trim(), manualReferenceImages);
      setAvatarName('');
      setShowSaveAvatar(false);
      const updated = await loadAvatars();
      setSavedAvatars(updated);
    } catch (err) {
      console.error('Save avatar error:', err);
    } finally {
      setIsSavingAvatar(false);
    }
  };

  const handleLoadAvatar = (avatar: SavedAvatar) => {
    update({ manualReferenceImages: avatar.image_urls });
  };

  const handleDeleteAvatar = async (id: string) => {
    try {
      await deleteAvatar(id);
      setSavedAvatars(savedAvatars.filter((a) => a.id !== id));
    } catch (err) {
      console.error('Delete avatar error:', err);
    }
  };

  // --- Analysis ---
  const handleAnalyze = async () => {
    const selectedImages = scrapedImages.filter((img) => img.selected);
    const allUrls = selectedImages.map((img) => img.url);

    if (allUrls.length === 0) return;

    setIsAnalyzing(true);
    setAnalyzeError(null);

    try {
      const res = await fetch('/api/instagram/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrls: allUrls, mode: 'identity-swap' }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Analysis failed: ${res.status}`);
      }

      const analysisMap = new Map<string, InfluencerSwapImage['analysis']>();
      for (const a of data.analyses || []) {
        analysisMap.set(a.url, a.analysis);
      }

      const updatedImages = scrapedImages.map((img) => {
        const analysis = analysisMap.get(img.url);
        return analysis ? { ...img, analysis } : img;
      });

      update({ scrapedImages: updatedImages });
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // --- Prompt Editing ---
  const updateImagePrompt = (index: number, newPrompt: string) => {
    const updated = [...scrapedImages];
    if (updated[index].analysis) {
      updated[index] = {
        ...updated[index],
        analysis: { ...updated[index].analysis!, generatedPrompt: newPrompt },
      };
      update({ scrapedImages: updated });
    }
  };

  // --- Templates ---
  const handleSaveTemplate = async () => {
    if (!templateName.trim()) return;
    setIsSavingTemplate(true);

    try {
      const selectedImages = scrapedImages.filter((img) => img.selected);
      const refImages = [
        ...selectedImages.map((img) => ({ url: img.url, analysis: img.analysis })),
        ...manualReferenceImages.map((url) => ({ url })),
      ];

      await saveInfluencerTemplate(templateName.trim(), refImages, {
        generationModel: config.generationModel,
        aspectRatio: config.aspectRatio,
        resolution: config.resolution,
        outputFormat: config.outputFormat,
      });

      setTemplateName('');
      const updated = await loadInfluencerTemplates();
      setTemplates(updated);
    } catch (err) {
      console.error('Save template error:', err);
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleLoadTemplate = (template: InfluencerTemplate) => {
    const scrapedImages: InfluencerSwapImage[] = template.reference_images
      .filter((img) => img.analysis)
      .map((img) => ({
        url: img.url,
        selected: true,
        analysis: img.analysis,
      }));

    const manualImages = template.reference_images
      .filter((img) => !img.analysis)
      .map((img) => img.url);

    update({
      scrapedImages: scrapedImages.length > 0 ? scrapedImages : scrapedImages,
      manualReferenceImages: manualImages.length > 0 ? manualImages : manualReferenceImages,
      generationModel: template.generation_settings.generationModel,
      aspectRatio: template.generation_settings.aspectRatio,
      resolution: template.generation_settings.resolution,
      outputFormat: template.generation_settings.outputFormat,
      templateId: template.id,
      templateName: template.name,
    });

    setShowTemplates(false);
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await deleteInfluencerTemplate(id);
      setTemplates(templates.filter((t) => t.id !== id));
    } catch (err) {
      console.error('Delete template error:', err);
    }
  };

  const analyzedCount = scrapedImages.filter(
    (img) => img.selected && img.analysis?.generatedPrompt
  ).length;

  // --- Readiness check ---
  const hasAvatars = manualReferenceImages.length > 0;
  const hasPoses = selectedCount > 0;
  const allAnalyzed = hasPoses && analyzedCount === selectedCount;
  const isReady = hasAvatars && hasPoses && allAnalyzed;

  return (
    <div className="space-y-6 p-1">
      {/* ─── Step 1: Your Avatar (Identity Reference) ─── */}
      <div className="space-y-2">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Step 1 · Your Avatar</span>
        <p className="text-[11px] text-[#CDCDCD]">Upload your AI influencer images. These define the face/identity used in generated images.</p>

        {/* Brand Kit Characters */}
        {brandKitChars.length > 0 && (
          <div className="space-y-1.5">
            <Label className="text-[11px] text-[#CDCDCD]">Brand Kit Characters</Label>
            <div className="grid grid-cols-4 gap-1.5">
              {brandKitChars.map((char) => (
                <button
                  key={char.id}
                  onClick={() => {
                    update({ manualReferenceImages: char.imageUrls });
                  }}
                  className={`relative rounded-xl overflow-hidden border-2 transition-all aspect-square ${
                    char.imageUrls.length > 0 &&
                    char.imageUrls.every((url) => manualReferenceImages.includes(url))
                      ? 'border-rose-500 ring-1 ring-rose-200'
                      : 'border-[#333] hover:border-[#444]'
                  }`}
                >
                  {char.primaryImageUrl && (
                    <img
                      src={char.primaryImageUrl}
                      alt={char.name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-0.5">
                    <span className="text-[8px] text-white font-medium truncate block">{char.name}</span>
                  </div>
                  <div className="absolute top-0.5 right-0.5 bg-black/40 rounded-full px-1">
                    <span className="text-[8px] text-white">{char.imageUrls.length}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {loadingChars && (
          <div className="flex items-center gap-2 py-2">
            <Loader2 className="w-3 h-3 animate-spin text-[#CDCDCD]" />
            <span className="text-[11px] text-[#CDCDCD]">Loading brand kit characters...</span>
          </div>
        )}

        {/* Saved Avatars Dropdown */}
        {savedAvatars.length > 0 && (
          <div className="space-y-1">
            <Label className="text-[11px] text-[#CDCDCD]">Saved Avatars</Label>
            <div className="space-y-1 max-h-[120px] overflow-y-auto">
              {savedAvatars.map((avatar) => (
                <div
                  key={avatar.id}
                  className="flex items-center justify-between px-2.5 py-1.5 bg-[#222] rounded-xl text-[13px] hover:bg-[#2a2a2a] cursor-pointer group transition-all duration-150"
                  onClick={() => handleLoadAvatar(avatar)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <User className="h-3.5 w-3.5 text-rose-500 flex-shrink-0" />
                    <span className="truncate font-medium text-[#e0e0e0]">{avatar.name}</span>
                    <span className="text-[10px] text-[#CDCDCD] flex-shrink-0">{avatar.image_urls.length} images</span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteAvatar(avatar.id);
                    }}
                    className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity ml-2 flex-shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleManualUpload}
          className="hidden"
        />

        {manualReferenceImages.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5">
            {manualReferenceImages.map((url, i) => (
              <div key={i} className="relative aspect-square rounded-xl overflow-hidden border-2 border-rose-300">
                <img src={url} alt={`Avatar ${i + 1}`} loading="lazy" className="w-full h-full object-cover" />
                <button
                  onClick={() => removeManualImage(i)}
                  className="absolute top-1 right-1 p-0.5 bg-red-900/200 text-white rounded-full hover:bg-red-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          className="w-full"
        >
          <Upload className="h-3.5 w-3.5 mr-1.5" />
          Upload Avatar Image
        </Button>

        {/* Save Avatar */}
        {manualReferenceImages.length > 0 && (
          <>
            {!showSaveAvatar ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowSaveAvatar(true)}
                className="w-full text-rose-600 hover:text-rose-700 hover:bg-rose-50"
              >
                <Save className="h-3.5 w-3.5 mr-1.5" />
                Save as Avatar...
              </Button>
            ) : (
              <div className="flex gap-1.5">
                <Input
                  value={avatarName}
                  onChange={(e) => setAvatarName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveAvatar()}
                  placeholder="Avatar name..."
                  className="flex-1 text-[13px] rounded-xl"
                  autoFocus
                />
                <Button
                  size="sm"
                  onClick={handleSaveAvatar}
                  disabled={!avatarName.trim() || isSavingAvatar}
                >
                  {isSavingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => { setShowSaveAvatar(false); setAvatarName(''); }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </>
        )}

        {manualReferenceImages.length === 0 && (
          <p className="text-[11px] text-amber-400 bg-amber-900/20 px-4 py-3 rounded-xl border border-amber-800/20">
            Required: Upload at least one avatar image before generating.
          </p>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* ─── Step 2: Instagram Profiles ─── */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Step 2 · Scrape IG Poses</span>
        <p className="text-[11px] text-[#CDCDCD]">Add Instagram profiles to scrape. Select images whose poses/scenes you want to recreate with your avatar.</p>

        <div className="flex gap-2">
          <Input
            value={profileInput}
            onChange={(e) => setProfileInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addProfile()}
            placeholder="@username or profile URL"
            className="flex-1 text-[13px] rounded-xl"
          />
          <Button size="sm" onClick={addProfile} disabled={!profileInput.trim()}>
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>

        {profiles.length > 0 && (
          <div className="space-y-1">
            {profiles.map((profile, i) => (
              <div
                key={i}
                className="flex items-center justify-between px-2.5 py-1.5 bg-[#222] rounded-xl text-[13px]"
              >
                <span className="truncate text-[#e0e0e0]">{profile}</span>
                <button
                  onClick={() => removeProfile(i)}
                  className="text-[#CDCDCD] hover:text-red-500 ml-2 flex-shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-1.5">
          <Button
            size="sm"
            onClick={() => handleScrape(false)}
            disabled={profiles.length === 0 || isScraping}
            className="flex-1"
          >
            {isScraping ? (
              <>
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                Scraping...
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5 mr-1.5" />
                Scrape Images
              </>
            )}
          </Button>
          {scrapedImages.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleScrape(true)}
              disabled={isScraping}
              title="Force re-scrape (bypass cache)"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {wasCached && scrapedImages.length > 0 && (
          <p className="text-[10px] text-green-400 bg-green-900/20 px-4 py-3 rounded-xl border border-green-800/20">
            Loaded from cache (scraped within last 14 days)
          </p>
        )}

        {scrapeError && (
          <p className="text-[11px] text-red-400 bg-red-900/20 px-4 py-3 rounded-xl border border-red-800/20">{scrapeError}</p>
        )}
      </div>

      {/* ─── Image Selection Grid ─── */}
      {scrapedImages.length > 0 && (
        <>
        <div className="h-px bg-[#2a2a2a]" />
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">
              Select Poses ({selectedCount}/{scrapedImages.length})
            </span>
            <div className="flex gap-1.5">
              <button onClick={selectAll} className="text-xs text-blue-400 hover:underline">
                All
              </button>
              <span className="text-xs text-gray-300">|</span>
              <button onClick={deselectAll} className="text-xs text-[#ABABAB] hover:underline">
                None
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 max-h-[280px] overflow-y-auto">
            {scrapedImages.map((img, i) => (
              <button
                key={i}
                onClick={() => toggleImage(i)}
                className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all duration-150 ${
                  img.selected
                    ? 'border-rose-500 ring-1 ring-rose-200'
                    : 'border-transparent hover:border-[#ABABAB]'
                }`}
              >
                <img
                  src={displayUrl(img)}
                  alt={img.caption || `Image ${i + 1}`}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                {img.selected && (
                  <div className="absolute top-1 right-1 bg-rose-500 rounded-full p-0.5">
                    <CheckCircle2 className="h-3 w-3 text-white" />
                  </div>
                )}
                {img.analysis?.generatedPrompt && (
                  <div className="absolute bottom-1 left-1 bg-green-900/200 rounded-full p-0.5">
                    <Eye className="h-3 w-3 text-white" />
                  </div>
                )}
              </button>
            ))}
          </div>

          {/* Batch size warning */}
          {selectedCount > 10 && (
            <div className="flex items-start gap-2 text-[11px] text-amber-400 bg-amber-900/20 px-4 py-3 rounded-xl border border-amber-800/20">
              <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
              <span>
                You&apos;ve selected {selectedCount} images. Each generates a separate AI image (~30-60s each). Estimated time: ~{Math.ceil(selectedCount * 0.75)} min.
              </span>
            </div>
          )}
        </div>
        </>
      )}

      {/* ─── Step 3: Analyze & Generate Prompts ─── */}
      {selectedCount > 0 && (
        <>
        <div className="h-px bg-[#2a2a2a]" />
        <div className="space-y-3">
          <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Step 3 · Analyze Poses ({analyzedCount}/{selectedCount})</span>
          <p className="text-[11px] text-[#CDCDCD]">GPT-4o extracts exact pose, outfit, scene, camera, and lighting from each selected IG image.</p>

          <Button
            size="sm"
            onClick={handleAnalyze}
            disabled={isAnalyzing}
            className="w-full"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                Analyzing with GPT-4o Vision...
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 mr-1.5" />
                Analyze Selected Images
              </>
            )}
          </Button>

          {analyzeError && (
            <p className="text-[11px] text-red-400 bg-red-900/20 px-4 py-3 rounded-xl border border-red-800/20">{analyzeError}</p>
          )}

          {/* Analysis Cards */}
          {scrapedImages
            .filter((img) => img.selected && img.analysis)
            .map((img, i) => {
              const origIndex = scrapedImages.indexOf(img);
              return (
                <div key={i} className="border border-[#333] rounded-xl p-2.5 space-y-2 bg-[#222]">
                  <div className="flex gap-2">
                    <img
                      src={displayUrl(img)}
                      alt=""
                      loading="lazy"
                      className="w-14 h-14 rounded-xl object-cover flex-shrink-0"
                    />
                    <div className="text-[11px] text-[#666666] space-y-0.5 min-w-0">
                      <p><span className="font-medium text-[#e0e0e0]">Pose:</span> {img.analysis!.pose}</p>
                      <p><span className="font-medium text-[#e0e0e0]">Outfit:</span> {img.analysis!.outfit}</p>
                      <p><span className="font-medium text-[#e0e0e0]">Scene:</span> {img.analysis!.scene}</p>
                      <p><span className="font-medium text-[#e0e0e0]">Camera:</span> {img.analysis!.camera}</p>
                    </div>
                  </div>
                  <Textarea
                    value={img.analysis!.generatedPrompt}
                    onChange={(e) => updateImagePrompt(origIndex, e.target.value)}
                    className="text-[13px] min-h-[60px] rounded-xl focus:ring-1 focus:ring-[#D4D4D4] focus:border-[#444] transition-shadow"
                    placeholder="Generated prompt..."
                  />
                </div>
              );
            })}
        </div>
        </>
      )}

      <div className="h-px bg-[#2a2a2a]" />

      {/* ─── Step 4: Generation Settings ─── */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Generation Settings</span>

        {/* Model */}
        <div>
          <Label className="text-[13px] text-[#e0e0e0]">Model</Label>
          <Select
            value={config.generationModel}
            onValueChange={(v) => update({ generationModel: v as InfluencerSwapNodeConfig['generationModel'] })}
          >
            <SelectTrigger className="mt-1 bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {IMAGE_MODELS.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Aspect Ratio */}
        <div>
          <Label className="text-[13px] text-[#e0e0e0]">Aspect Ratio</Label>
          <Select
            value={config.aspectRatio}
            onValueChange={(v) => update({ aspectRatio: v as InfluencerSwapNodeConfig['aspectRatio'] })}
          >
            <SelectTrigger className="mt-1 bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {ASPECT_RATIOS.map((a) => (
                <SelectItem key={a.value} value={a.value}>
                  {a.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Resolution */}
        <div>
          <Label className="text-[13px] text-[#e0e0e0]">Resolution</Label>
          <Select
            value={config.resolution}
            onValueChange={(v) => update({ resolution: v as InfluencerSwapNodeConfig['resolution'] })}
          >
            <SelectTrigger className="mt-1 bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {IMAGE_RESOLUTIONS.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Output Format */}
        <div>
          <Label className="text-[13px] text-[#e0e0e0]">Output Format</Label>
          <Select
            value={config.outputFormat}
            onValueChange={(v) => update({ outputFormat: v as InfluencerSwapNodeConfig['outputFormat'] })}
          >
            <SelectTrigger className="mt-1 bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              {IMAGE_OUTPUT_FORMATS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Auto-export */}
        <div className="flex items-center justify-between">
          <Label className="text-[13px] text-[#e0e0e0]">Auto-export to library</Label>
          <Switch
            checked={config.autoExportToLibrary}
            onCheckedChange={(checked) => update({ autoExportToLibrary: checked })}
          />
        </div>

        {/* Auto-upscale */}
        <div className="flex items-center justify-between">
          <Label className="text-[13px] text-[#e0e0e0]">Auto-upscale after generation</Label>
          <Switch
            checked={config.autoUpscale}
            onCheckedChange={(checked) => update({ autoUpscale: checked })}
          />
        </div>

        {/* Auto Mode */}
        <div className="h-px bg-[#2a2a2a] my-1" />
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Automation</span>
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Auto Mode</Label>
            <p className="text-[11px] text-[#CDCDCD]">Auto-scrape, select & analyze on each run (for scheduled workflows)</p>
          </div>
          <Switch
            checked={config.autoMode ?? false}
            onCheckedChange={(checked) => update({ autoMode: checked })}
          />
        </div>

        {config.autoMode && (
          <div className="space-y-2">
            <Label className="text-[13px] text-[#e0e0e0]">Images per run</Label>
            <Input
              type="number"
              min={1}
              max={10}
              value={config.autoSelectCount ?? 1}
              onChange={(e) => update({ autoSelectCount: Math.max(1, Math.min(10, parseInt(e.target.value) || 1)) })}
              className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
            />
            <p className="text-[11px] text-[#CDCDCD]">
              How many random IG images to pick and generate per execution
            </p>
          </div>
        )}

        {config.autoUpscale && (
          <div>
            <Label className="text-[13px] text-[#e0e0e0]">Upscale Resolution</Label>
            <Select
              value={config.upscaleResolution}
              onValueChange={(v) => update({ upscaleResolution: v as '2k' | '4k' })}
            >
              <SelectTrigger className="mt-1 bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px] hover:shadow-sm transition-all duration-150">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
                <SelectItem value="2k">2K</SelectItem>
                <SelectItem value="4k">4K</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* ─── Templates ─── */}
      <div className="space-y-2">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Templates</span>
        <div className="flex gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowTemplates(!showTemplates)}
            className="flex-1"
          >
            <FolderOpen className="h-3.5 w-3.5 mr-1.5" />
            Load
          </Button>
        </div>

        {showTemplates && templates.length > 0 && (
          <div className="space-y-1 max-h-[150px] overflow-y-auto">
            {templates.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between px-2.5 py-1.5 bg-[#222] rounded-xl text-[13px] hover:bg-[#2a2a2a] cursor-pointer group transition-all duration-150"
                onClick={() => handleLoadTemplate(t)}
              >
                <span className="truncate text-[#e0e0e0]">{t.name}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteTemplate(t.id); }}
                  className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity ml-2"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* ─── Readiness Summary ─── */}
      <div className={`px-4 py-3 rounded-xl text-[11px] space-y-1 border ${isReady ? 'bg-green-900/20 text-green-400 border-green-800/20' : 'bg-[#222] text-[#ABABAB] border-[#333]'}`}>
        <div className="font-semibold">
          {isReady ? 'Ready to generate' : 'Checklist'}
        </div>
        <div className="flex items-center gap-1.5">
          {hasAvatars ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <span className="h-3 w-3 rounded-full border border-[#444] inline-block" />}
          <span>{manualReferenceImages.length} avatar image{manualReferenceImages.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {hasPoses ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <span className="h-3 w-3 rounded-full border border-[#444] inline-block" />}
          <span>{selectedCount} IG pose{selectedCount !== 1 ? 's' : ''} selected</span>
        </div>
        <div className="flex items-center gap-1.5">
          {allAnalyzed ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <span className="h-3 w-3 rounded-full border border-[#444] inline-block" />}
          <span>{analyzedCount}/{selectedCount} analyzed</span>
        </div>
      </div>
    </div>
  );
}
