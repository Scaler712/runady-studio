'use client';

import { useState, useEffect, useRef } from 'react';
import { useWorkflowStore } from '@/lib/workflows/store';
import type { CloneVideoNodeConfig, CloneVideoItem } from '@/lib/workflows/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Loader2,
  Plus,
  X,
  Search,
  CheckCircle2,
  Upload,
  Save,
  User,
  Trash2,
  RefreshCw,
  Video,
  Play,
  Link2,
} from 'lucide-react';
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

const MAX_VIDEO_SELECTIONS = 3;

function friendlyError(error: string): string {
  if (error.includes('credits exhausted') || error.includes('usage limit')) return 'Instagram scraping quota exceeded.';
  if (error.includes('Invalid Apify')) return 'Scraping not configured.';
  if (error.includes('timeout') || error.includes('Timeout')) return 'Scraping timed out. Try again.';
  if (error.includes('expired')) return 'Video URL expired. Try re-scraping.';
  return error;
}

function formatDuration(seconds: number): string {
  if (!seconds) return '';
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}:${s.toString().padStart(2, '0')}` : `${s}s`;
}

export function CloneVideoConfig({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const { workspaceId } = useWorkspace();
  const node = nodes.find((n) => n.id === nodeId);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const videoUploadRef = useRef<HTMLInputElement>(null);

  // Brand kit characters
  const [brandKitChars, setBrandKitChars] = useState<BrandKitCharacter[]>([]);
  const [loadingChars, setLoadingChars] = useState(false);

  // Saved avatars
  const [savedAvatars, setSavedAvatars] = useState<SavedAvatar[]>([]);
  const [avatarName, setAvatarName] = useState('');
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [showSaveAvatar, setShowSaveAvatar] = useState(false);

  // IG scraping
  const [profileInput, setProfileInput] = useState('');
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);

  // Video upload
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);

  // Paste URL
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [isResolvingUrl, setIsResolvingUrl] = useState(false);

  // Load saved avatars on mount
  useEffect(() => {
    loadAvatars().then(setSavedAvatars).catch(() => {});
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
        .select(`id, name, influencer_character_images(image_url, is_primary)`)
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

  const config = node.data.config as CloneVideoNodeConfig;

  const update = (changes: Partial<CloneVideoNodeConfig>) => {
    updateNodeConfig(nodeId, changes);
  };

  const avatarImages = config.avatarImages ?? [];
  const profiles = config.profiles ?? [];
  const scrapedVideos = config.scrapedVideos ?? [];
  const uploadedVideos = config.uploadedVideos ?? [];
  const allVideos = [...scrapedVideos, ...uploadedVideos];
  const selectedCount = allVideos.filter((v) => v.selected).length;

  // --- Avatar Upload ---
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('fileName', file.name);
    try {
      const res = await fetch('/api/workflows/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok && data.url) {
        update({ avatarImages: [...avatarImages, data.url] });
      }
    } catch (err) { console.error('Upload error:', err); }
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const removeAvatarImage = (i: number) => {
    update({ avatarImages: avatarImages.filter((_, idx) => idx !== i) });
  };

  // --- Saved Avatars ---
  const handleSaveAvatar = async () => {
    if (!avatarName.trim() || avatarImages.length === 0) return;
    setIsSavingAvatar(true);
    try {
      await saveAvatar(avatarName.trim(), avatarImages);
      setAvatarName('');
      setShowSaveAvatar(false);
      setSavedAvatars(await loadAvatars());
    } catch {} finally { setIsSavingAvatar(false); }
  };

  const handleLoadAvatar = (avatar: SavedAvatar) => {
    update({ avatarImages: avatar.image_urls, avatarName: avatar.name });
  };

  const handleDeleteAvatar = async (id: string) => {
    try { await deleteAvatar(id); setSavedAvatars((prev) => prev.filter((a) => a.id !== id)); } catch {}
  };

  // --- Brand Kit Character ---
  const handleCharacterSelect = (char: BrandKitCharacter) => {
    update({ avatarImages: char.imageUrls, avatarName: char.name });
  };

  // --- IG Scraping ---
  const addProfile = () => {
    const trimmed = profileInput.trim();
    if (!trimmed) return;
    const newProfiles = trimmed.split(',').map((p) => p.trim()).filter((p) => p && !profiles.includes(p));
    if (newProfiles.length > 0) update({ profiles: [...profiles, ...newProfiles] });
    setProfileInput('');
  };

  const removeProfile = (index: number) => {
    update({ profiles: profiles.filter((_, i) => i !== index) });
  };

  const handleScrape = async () => {
    const trimmed = profileInput.trim();
    let activeProfiles = [...profiles];

    if (trimmed) {
      // If user pasted a reel/post URL, route to paste-URL handler
      if (trimmed.includes('instagram.com/reel/') || trimmed.includes('instagram.com/p/')) {
        setProfileInput('');
        handleAddVideoUrl(trimmed);
        return;
      }
      const newProfiles = trimmed.split(',').map((p) => p.trim()).filter((p) => p && !activeProfiles.includes(p));
      if (newProfiles.length > 0) {
        activeProfiles = [...activeProfiles, ...newProfiles];
        update({ profiles: activeProfiles });
      }
      setProfileInput('');
    }

    if (activeProfiles.length === 0) return;
    setIsScraping(true);
    setScrapeError(null);

    try {
      const res = await fetch('/api/instagram/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profiles: activeProfiles, limit: 50, forceRefresh: true, contentFilter: 'video' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Scrape failed: ${res.status}`);

      const allItems = data.images || [];
      const videoItems = allItems.filter((img: { type?: string }) => (img.type || '').toLowerCase() === 'video');
      const videos: CloneVideoItem[] = videoItems
        .filter((img: { videoUrl?: string }) => !!img.videoUrl)
        .map((img: { url: string; thumbnail?: string; videoUrl: string; profileUsername?: string; videoDuration?: number }) => ({
          displayUrl: img.thumbnail?.startsWith('data:image/') ? img.thumbnail : `/api/image-proxy?url=${encodeURIComponent(img.url)}`,
          videoUrl: img.videoUrl,
          thumbnailOriginalUrl: img.url,
          selected: false,
          label: img.profileUsername ? `@${img.profileUsername}` : undefined,
          duration: img.videoDuration || 0,
        }));

      update({ scrapedVideos: videos });

      if (videos.length === 0) {
        setScrapeError(videoItems.length > 0
          ? `Found ${videoItems.length} video posts but no video URLs returned. Profile may be private.`
          : 'No video posts found. Make sure the profile is public and has Reels.');
      }
    } catch (err) {
      setScrapeError(friendlyError(err instanceof Error ? err.message : 'Scrape failed'));
    } finally {
      setIsScraping(false);
    }
  };

  // --- Video Upload ---
  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingVideo(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('fileName', file.name);
      const res = await fetch('/api/workflows/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok && data.url) {
        const newVideo: CloneVideoItem = {
          displayUrl: data.url,
          videoUrl: data.url,
          selected: true,
          label: file.name,
        };
        update({ uploadedVideos: [...uploadedVideos, newVideo] });
      }
    } catch (err) { console.error('Video upload error:', err); }
    finally {
      setIsUploadingVideo(false);
      if (videoUploadRef.current) videoUploadRef.current.value = '';
    }
  };

  // --- Paste URL ---
  const handleAddVideoUrl = async (overrideUrl?: string) => {
    const trimmed = (overrideUrl || videoUrlInput).trim();
    if (!trimmed) return;

    if (trimmed.includes('instagram.com/reel/') || trimmed.includes('instagram.com/p/')) {
      setIsResolvingUrl(true);
      setVideoUrlInput('');
      try {
        const res = await fetch('/api/instagram/scrape', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profiles: [trimmed], limit: 5, forceRefresh: true, contentFilter: 'video' }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to fetch video');
        const allItems = data.images || [];
        const videoItem = allItems.find((img: { videoUrl?: string }) => img.videoUrl);
        if (!videoItem?.videoUrl) throw new Error('No video URL found from this reel.');
        const newVideo: CloneVideoItem = {
          displayUrl: videoItem.thumbnail?.startsWith('data:image/') ? videoItem.thumbnail : `/api/image-proxy?url=${encodeURIComponent(videoItem.url || videoItem.displayUrl)}`,
          videoUrl: videoItem.videoUrl,
          thumbnailOriginalUrl: videoItem.url,
          selected: true,
          label: 'Instagram Reel',
          duration: videoItem.videoDuration || 0,
        };
        update({ uploadedVideos: [...uploadedVideos, newVideo] });
      } catch (err) {
        setScrapeError(err instanceof Error ? err.message : 'Failed to extract video');
      }
      setIsResolvingUrl(false);
    } else {
      const newVideo: CloneVideoItem = {
        displayUrl: trimmed,
        videoUrl: trimmed,
        selected: true,
        label: 'Pasted URL',
      };
      update({ uploadedVideos: [...uploadedVideos, newVideo] });
      setVideoUrlInput('');
    }
  };

  // --- Video Selection ---
  const toggleScrapedVideo = (index: number) => {
    const updated = [...scrapedVideos];
    const video = updated[index];
    const totalSelected = allVideos.filter((v) => v.selected).length;
    if (!video.selected && totalSelected >= MAX_VIDEO_SELECTIONS) return;
    updated[index] = { ...video, selected: !video.selected };
    update({ scrapedVideos: updated });
  };

  const toggleUploadedVideo = (index: number) => {
    const updated = [...uploadedVideos];
    const video = updated[index];
    const totalSelected = allVideos.filter((v) => v.selected).length;
    if (!video.selected && totalSelected >= MAX_VIDEO_SELECTIONS) return;
    updated[index] = { ...video, selected: !video.selected };
    update({ uploadedVideos: updated });
  };

  const removeUploadedVideo = (index: number) => {
    update({ uploadedVideos: uploadedVideos.filter((_, i) => i !== index) });
  };

  // --- Checklist ---
  const hasAvatar = avatarImages.length > 0 || config.avatarFromInput;
  const hasVideo = selectedCount > 0 || config.videoFromInput;

  return (
    <div className="space-y-6 p-1">
      {/* ── Step 1: Avatar ── */}
      <div className="space-y-2">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Step 1 · Your Avatar</span>
        <p className="text-[11px] text-[#CDCDCD]">Upload your AI influencer face image. This defines who appears in the cloned video.</p>

        {/* Use from input toggle */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Avatar From Input</Label>
            <p className="text-[11px] text-[#CDCDCD]">Use image from connected node</p>
          </div>
          <Switch
            checked={config.avatarFromInput}
            onCheckedChange={(v) => update({ avatarFromInput: v })}
          />
        </div>

        {!config.avatarFromInput && (
          <>
            {/* Brand Kit Characters */}
            {brandKitChars.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-[11px] text-[#CDCDCD]">Brand Kit Characters</Label>
                <div className="grid grid-cols-4 gap-1.5">
                  {brandKitChars.map((char) => (
                    <button
                      key={char.id}
                      onClick={() => handleCharacterSelect(char)}
                      className={`relative rounded-xl overflow-hidden border-2 transition-all aspect-square ${
                        char.imageUrls.length > 0 &&
                        char.imageUrls.every((url) => avatarImages.includes(url))
                          ? 'border-rose-500 ring-1 ring-rose-200'
                          : 'border-[#333] hover:border-[#444]'
                      }`}
                    >
                      {char.primaryImageUrl && (
                        <img src={char.primaryImageUrl} alt={char.name} loading="lazy" className="w-full h-full object-cover" />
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

            {/* Saved Avatars */}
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
                        onClick={(e) => { e.stopPropagation(); handleDeleteAvatar(avatar.id); }}
                        className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity ml-2 flex-shrink-0"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Avatar image grid */}
            <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />

            {avatarImages.length > 0 && (
              <div className="grid grid-cols-3 gap-1.5">
                {avatarImages.map((url, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden border-2 border-rose-300">
                    <img src={url} alt={`Avatar ${i + 1}`} loading="lazy" className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeAvatarImage(i)}
                      className="absolute top-1 right-1 p-0.5 bg-red-900/200 text-white rounded-full hover:bg-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <Button variant="outline" size="sm" onClick={() => avatarInputRef.current?.click()} className="w-full">
              <Upload className="h-3.5 w-3.5 mr-1.5" />
              Upload Avatar Image
            </Button>

            {/* Save Avatar */}
            {avatarImages.length > 0 && (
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
                    <Button size="sm" onClick={handleSaveAvatar} disabled={!avatarName.trim() || isSavingAvatar}>
                      {isSavingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { setShowSaveAvatar(false); setAvatarName(''); }}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </>
            )}

            {avatarImages.length === 0 && (
              <p className="text-[11px] text-amber-400 bg-amber-900/20 px-4 py-3 rounded-xl border border-amber-800/20">
                Required: Upload at least one avatar image or select a character.
              </p>
            )}
          </>
        )}
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* ── Step 2: Video Source ── */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Step 2 · Source Videos</span>
        <p className="text-[11px] text-[#CDCDCD]">Add videos to clone. Scrape from IG, upload files, or paste URLs.</p>

        {/* Use from input toggle */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Video From Input</Label>
            <p className="text-[11px] text-[#CDCDCD]">Use video from connected node</p>
          </div>
          <Switch
            checked={config.videoFromInput}
            onCheckedChange={(v) => update({ videoFromInput: v })}
          />
        </div>

        {!config.videoFromInput && (
          <>
            {/* Manual video URL */}
            {!config.sourceVideoUrl && (
              <div className="space-y-2">
                <Label className="text-[13px] text-[#e0e0e0]">Source Video URL</Label>
                <Input
                  value={config.sourceVideoUrl}
                  onChange={(e) => update({ sourceVideoUrl: e.target.value })}
                  placeholder="https://... or leave empty to use below"
                  className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl text-[13px]"
                />
              </div>
            )}

            {/* IG Scraping */}
            <div className="space-y-2">
              <Label className="text-[11px] text-[#CDCDCD]">Scrape IG Videos</Label>
              <div className="flex gap-2">
                <Input
                  value={profileInput}
                  onChange={(e) => setProfileInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (profiles.length > 0 || profileInput.trim() ? handleScrape() : addProfile())}
                  placeholder="@username, reel URL, or profile URL"
                  className="flex-1 text-[13px] rounded-xl"
                />
                <Button size="sm" onClick={addProfile} disabled={!profileInput.trim()}>
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>

              {profiles.length > 0 && (
                <div className="space-y-1">
                  {profiles.map((profile, i) => (
                    <div key={i} className="flex items-center justify-between px-2.5 py-1.5 bg-[#222] rounded-xl text-[13px]">
                      <span className="truncate text-[#e0e0e0]">{profile}</span>
                      <button onClick={() => removeProfile(i)} className="text-[#CDCDCD] hover:text-red-500 ml-2 flex-shrink-0">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <Button
                size="sm"
                onClick={() => handleScrape()}
                disabled={profiles.length === 0 && !profileInput.trim() || isScraping}
                className="w-full"
              >
                {isScraping ? (
                  <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />Scraping...</>
                ) : (
                  <><Search className="h-3.5 w-3.5 mr-1.5" />Scrape Videos</>
                )}
              </Button>

              {scrapeError && (
                <p className="text-[11px] text-red-400 bg-red-900/20 px-4 py-3 rounded-xl border border-red-800/20">{scrapeError}</p>
              )}
            </div>

            {/* Upload & Paste */}
            <div className="flex gap-1.5">
              <input ref={videoUploadRef} type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" />
              <Button
                variant="outline"
                size="sm"
                onClick={() => videoUploadRef.current?.click()}
                disabled={isUploadingVideo}
                className="flex-1"
              >
                {isUploadingVideo ? (
                  <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />Uploading...</>
                ) : (
                  <><Upload className="h-3.5 w-3.5 mr-1.5" />Upload Video</>
                )}
              </Button>
            </div>

            <div className="flex gap-1.5">
              <Input
                value={videoUrlInput}
                onChange={(e) => setVideoUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddVideoUrl()}
                placeholder="Paste video URL or IG reel link..."
                className="flex-1 text-[13px] rounded-xl"
                disabled={isResolvingUrl}
              />
              <Button size="sm" onClick={() => handleAddVideoUrl()} disabled={!videoUrlInput.trim() || isResolvingUrl}>
                {isResolvingUrl ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </>
        )}
      </div>

      {/* ── Video Selection Grid ── */}
      {(scrapedVideos.length > 0 || uploadedVideos.length > 0) && !config.videoFromInput && (
        <>
          <div className="h-px bg-[#2a2a2a]" />
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">
                Select Videos ({selectedCount}/{MAX_VIDEO_SELECTIONS} max)
              </span>
            </div>

            {/* Scraped videos */}
            {scrapedVideos.length > 0 && (
              <div className="grid grid-cols-3 gap-1.5 max-h-[280px] overflow-y-auto">
                {scrapedVideos.map((video, i) => (
                  <button
                    key={`s-${i}`}
                    onClick={() => toggleScrapedVideo(i)}
                    className={`relative aspect-[9/16] rounded-xl overflow-hidden border-2 transition-all duration-150 ${
                      video.selected
                        ? 'border-rose-500 ring-1 ring-rose-200'
                        : 'border-transparent hover:border-[#ABABAB]'
                    }`}
                  >
                    <img src={video.displayUrl} alt={video.label || 'Video'} loading="lazy" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Play className="h-4 w-4 text-white/80 fill-white/80" />
                    </div>
                    {video.selected && (
                      <div className="absolute top-1 right-1">
                        <CheckCircle2 className="h-4 w-4 text-rose-500 fill-white" />
                      </div>
                    )}
                    {video.duration ? (
                      <div className="absolute bottom-1 right-1 bg-black/60 rounded-md px-1 py-0.5 text-[9px] text-white font-medium">
                        {formatDuration(video.duration)}
                      </div>
                    ) : null}
                    {video.label && (
                      <div className="absolute bottom-1 left-1 bg-black/60 rounded-md px-1 py-0.5 text-[9px] text-white truncate max-w-[60px]">
                        {video.label}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* Uploaded/pasted videos */}
            {uploadedVideos.length > 0 && (
              <div className="space-y-1.5">
                {scrapedVideos.length > 0 && <Label className="text-[11px] text-[#CDCDCD]">Uploaded / Pasted</Label>}
                {uploadedVideos.map((video, i) => (
                  <div
                    key={`u-${i}`}
                    onClick={() => toggleUploadedVideo(i)}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition-all duration-150 ${
                      video.selected
                        ? 'bg-rose-50 border-2 border-rose-300'
                        : 'bg-[#222] border-2 border-[#333] hover:border-[#444]'
                    }`}
                  >
                    <Video className="h-4 w-4 text-[#ABABAB] flex-shrink-0" />
                    <span className="text-[12px] text-[#e0e0e0] truncate flex-1">{video.label || 'Video'}</span>
                    {video.duration ? (
                      <span className="text-[10px] text-[#CDCDCD] flex-shrink-0">{formatDuration(video.duration)}</span>
                    ) : null}
                    {video.selected && <CheckCircle2 className="h-3.5 w-3.5 text-rose-500 flex-shrink-0" />}
                    <button
                      onClick={(e) => { e.stopPropagation(); removeUploadedVideo(i); }}
                      className="text-[#CDCDCD] hover:text-red-500 flex-shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <div className="h-px bg-[#2a2a2a]" />

      {/* ── Generation Settings ── */}
      <div className="space-y-4">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Generation Settings</span>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Transfer Mode</Label>
          <Select
            value={config.characterOrientation}
            onValueChange={(v) => update({ characterOrientation: v as 'image' | 'video' })}
          >
            <SelectTrigger className="bg-[#222] border-[#333] text-[#e0e0e0] rounded-xl h-10 text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e1e1e] border-[#333] rounded-xl shadow-xl">
              <SelectItem value="image">Avatar Transfer (Recommended)</SelectItem>
              <SelectItem value="video">Motion Transfer</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-[#CDCDCD]">
            {config.characterOrientation === 'image'
              ? 'Transfer your avatar into the video, replacing the original character'
              : "Transfer the video's motion onto your static avatar image"}
          </p>
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] text-[#e0e0e0]">Clone System Prompt</Label>
          <Textarea
            value={config.prompt}
            onChange={(e) => update({ prompt: e.target.value })}
            placeholder="Replace the character with avatar from second image..."
            className="bg-[#222] border-[#333] text-[#e0e0e0] min-h-[80px] resize-none rounded-xl text-[13px]"
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-[13px] text-[#e0e0e0]">Keep Original Sound</Label>
            <p className="text-[11px] text-[#CDCDCD]">Preserve audio from the reference video</p>
          </div>
          <Switch
            checked={config.keepOriginalSound}
            onCheckedChange={(v) => update({ keepOriginalSound: v })}
          />
        </div>
      </div>

      <div className="h-px bg-[#2a2a2a]" />

      {/* ── Checklist ── */}
      <div className="space-y-3">
        <span className="text-[11px] font-medium text-[#ABABAB] uppercase tracking-wider">Checklist</span>
        <div className="rounded-xl border border-[#333] bg-[#222] px-4 py-3 space-y-1.5">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${hasAvatar ? 'bg-emerald-900/200' : 'bg-amber-400'}`} />
            <p className="text-[11px] text-[#666]">
              {config.avatarFromInput ? 'Avatar from connected node' : `${avatarImages.length} avatar image${avatarImages.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${hasVideo ? 'bg-emerald-900/200' : 'bg-amber-400'}`} />
            <p className="text-[11px] text-[#666]">
              {config.videoFromInput ? 'Video from connected node' : `${selectedCount} video${selectedCount !== 1 ? 's' : ''} selected`}
            </p>
          </div>
          <p className="text-[10px] text-[#CDCDCD]">
            Processing takes ~10 minutes per video with Kling V3.
          </p>
        </div>
      </div>
    </div>
  );
}
