'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Search,
  X,
  Plus,
  Upload,
  Sparkles,
  ArrowLeft,
  Star,
  Trash2,
  Loader2,
  Users,
  ImageIcon,
  ChevronDown,
  Mic,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getActors, createActor, deleteActor, toggleActorFavorite, updateActor, createActorFromStock, type UgcActor } from '@/lib/supabase/actors';
import { VoicePickerModal } from '@/components/workflow/configs/voice-picker-modal';
import type { VoiceLibraryEntry } from '@/lib/voice-library';
import {
  loadAvatarLibrary,
  filterAvatars,
  getAvatarDisplayName,
  AVATAR_FILTERS,
  type StockAvatar,
  type AvatarFilters,
} from '@/lib/avatar-library';

// ---------------------------------------------------------------------------
// ActorPickerModal — full-screen overlay with sidebar filters + avatar grid
// ---------------------------------------------------------------------------

interface ActorPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (actor: UgcActor) => void;
  selectedActorId?: string;
}

type ModalView = 'grid' | 'create' | 'upload' | 'generate' | 'voice';
type SidebarTab = 'all' | 'favorites' | 'my-actors';

export function ActorPickerModal({
  open,
  onClose,
  onSelect,
  selectedActorId,
}: ActorPickerModalProps) {
  const [view, setView] = useState<ModalView>('grid');
  const [activeTab, setActiveTab] = useState<SidebarTab>('all');
  const [actors, setActors] = useState<UgcActor[]>([]);
  const [stockAvatars, setStockAvatars] = useState<StockAvatar[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [activeFilters, setActiveFilters] = useState<AvatarFilters>({});

  // Upload state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [uploadName, setUploadName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Generate state
  const [generatePrompt, setGeneratePrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [generateName, setGenerateName] = useState('');
  const [generateTaskId, setGenerateTaskId] = useState<string | null>(null);
  const [generateProvider, setGenerateProvider] = useState<string | null>(null);
  const [isSavingGenerated, setIsSavingGenerated] = useState(false);

  // Voice assignment state
  const [pendingActor, setPendingActor] = useState<UgcActor | null>(null);
  const [selectedVoiceForActor, setSelectedVoiceForActor] = useState<VoiceLibraryEntry | null>(null);
  const [voicePickerOpenInModal, setVoicePickerOpenInModal] = useState(false);
  const [isSavingVoice, setIsSavingVoice] = useState(false);

  // Voice upload state
  const [voiceUploadFile, setVoiceUploadFile] = useState<File | null>(null);
  const [voiceUploadPreview, setVoiceUploadPreview] = useState<string | null>(null);
  const [isUploadingVoice, setIsUploadingVoice] = useState(false);
  const voiceUploadRef = useRef<HTMLInputElement>(null);

  // Load user + actors + stock avatars
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [library] = await Promise.all([loadAvatarLibrary()]);
        if (!cancelled) setStockAvatars(library);

        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        setUserId(user.id);
        const result = await getActors(user.id);
        if (!cancelled) setActors(result);
      } catch (err) {
        console.error('Failed to load actors:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (view !== 'grid') {
          resetCreateState();
          setView('grid');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, view, onClose]);

  // Poll for generated image
  useEffect(() => {
    if (!generateTaskId || !isGenerating) return;

    const statusUrl = generateProvider === 'wavespeed'
      ? `/api/wavespeed/status?taskId=${generateTaskId}`
      : `/api/image-status?taskId=${generateTaskId}`;

    const interval = setInterval(async () => {
      try {
        const response = await fetch(statusUrl);
        const data = await response.json();

        if ((data.status === 'completed' || data.status === 'success') && data.imageUrl) {
          setGeneratedImageUrl(data.imageUrl);
          setIsGenerating(false);
          clearInterval(interval);
        } else if (data.status === 'failed' || data.status === 'fail') {
          alert(data.error || data.failMsg || 'Image generation failed');
          setIsGenerating(false);
          clearInterval(interval);
        }
      } catch (err) {
        console.error('Poll error:', err);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [generateTaskId, isGenerating, generateProvider]);

  const resetCreateState = useCallback(() => {
    setUploadFile(null);
    setUploadPreview(null);
    setUploadName('');
    setGeneratePrompt('');
    setGeneratedImageUrl(null);
    setGenerateName('');
    setGenerateTaskId(null);
    setGenerateProvider(null);
    setIsGenerating(false);
    setIsSavingGenerated(false);
    setVoiceUploadFile(null);
    if (voiceUploadPreview) URL.revokeObjectURL(voiceUploadPreview);
    setVoiceUploadPreview(null);
    setIsUploadingVoice(false);
  }, [voiceUploadPreview]);

  // ----------- Selection handlers -----------

  const handleSelectActor = useCallback((actor: UgcActor) => {
    if (actor.voice_id || actor.voice_sample_url) {
      onSelect(actor);
      onClose();
    } else {
      setPendingActor(actor);
      setSelectedVoiceForActor(null);
      setVoiceUploadFile(null);
      setVoiceUploadPreview(null);
      setView('voice');
    }
  }, [onSelect, onClose]);

  const handleSelectStockAvatar = useCallback(async (avatar: StockAvatar) => {
    if (!userId) return;
    try {
      const actor = await createActorFromStock(userId, avatar);
      if (actor) {
        setActors((prev) => [actor, ...prev]);
        // Go to voice assignment
        setPendingActor(actor);
        setSelectedVoiceForActor(null);
        setVoiceUploadFile(null);
        setVoiceUploadPreview(null);
        setView('voice');
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to add avatar');
    }
  }, [userId]);

  const handleSkipVoice = useCallback(() => {
    if (pendingActor) {
      onSelect(pendingActor);
      onClose();
    }
  }, [pendingActor, onSelect, onClose]);

  const handleSaveVoiceAndSelect = useCallback(async () => {
    if (!pendingActor || !selectedVoiceForActor) return;
    setIsSavingVoice(true);
    try {
      const updated = await updateActor(pendingActor.id, {
        voice_provider: selectedVoiceForActor.provider,
        voice_id: selectedVoiceForActor.id,
        voice_name: selectedVoiceForActor.name,
        voice_sample_url: selectedVoiceForActor.previewUrl || null,
      });
      if (updated) {
        setActors((prev) => prev.map((a) => a.id === updated.id ? updated : a));
        onSelect(updated);
        onClose();
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save voice');
    } finally {
      setIsSavingVoice(false);
    }
  }, [pendingActor, selectedVoiceForActor, onSelect, onClose]);

  const handleSaveVoiceSampleAndSelect = useCallback(async () => {
    if (!pendingActor || !voiceUploadFile) return;
    setIsUploadingVoice(true);
    try {
      const formData = new FormData();
      formData.append('file', voiceUploadFile);
      const uploadRes = await fetch('/api/fal-upload', { method: 'POST', body: formData });
      if (!uploadRes.ok) throw new Error('Failed to upload voice sample');
      const { url } = await uploadRes.json();

      const updated = await updateActor(pendingActor.id, {
        voice_provider: 'chatterbox',
        voice_id: null,
        voice_name: 'Custom voice',
        voice_sample_url: url,
      });
      if (updated) {
        setActors((prev) => prev.map((a) => a.id === updated.id ? updated : a));
        onSelect(updated);
        onClose();
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to upload voice sample');
    } finally {
      setIsUploadingVoice(false);
    }
  }, [pendingActor, voiceUploadFile, onSelect, onClose]);

  const handleDelete = async (e: React.MouseEvent, actorId: string) => {
    e.stopPropagation();
    if (!confirm('Delete this actor?')) return;
    const success = await deleteActor(actorId);
    if (success) {
      setActors((prev) => prev.filter((a) => a.id !== actorId));
    }
  };

  const handleToggleFavorite = async (e: React.MouseEvent, actor: UgcActor) => {
    e.stopPropagation();
    const updated = await toggleActorFavorite(actor.id, !actor.is_favorite);
    if (updated) {
      setActors((prev) => prev.map((a) => a.id === actor.id ? { ...a, is_favorite: !a.is_favorite } : a));
    }
  };

  // ----------- Filter logic -----------

  const toggleFilter = useCallback((key: string, value: string) => {
    setActiveFilters((prev) => {
      const next = { ...prev };
      const set = new Set(next[key] || []);
      if (set.has(value)) {
        set.delete(value);
      } else {
        set.add(value);
      }
      next[key] = set;
      return next;
    });
  }, []);

  const clearFilters = useCallback(() => {
    setActiveFilters({});
  }, []);

  const hasActiveFilters = useMemo(() => {
    return Object.values(activeFilters).some((s) => s.size > 0);
  }, [activeFilters]);

  // ----------- Filtered data -----------

  const filteredStockAvatars = useMemo(() => {
    return filterAvatars(stockAvatars, activeFilters, search);
  }, [stockAvatars, activeFilters, search]);

  const filteredUserActors = useMemo(() => {
    let result = actors;
    if (activeTab === 'favorites') {
      result = result.filter((a) => a.is_favorite);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((a) => a.name.toLowerCase().includes(q));
    }
    return result;
  }, [actors, activeTab, search]);

  // ----------- Upload flow -----------

  const handleFileDrop = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }
    setUploadFile(file);
    setUploadPreview(URL.createObjectURL(file));
  };

  const handleSaveUploadedActor = async () => {
    if (!uploadFile || !uploadName.trim() || !userId) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      const uploadRes = await fetch('/api/fal-upload', { method: 'POST', body: formData });
      if (!uploadRes.ok) throw new Error('Failed to upload image');
      const { url } = await uploadRes.json();

      const actor = await createActor({
        user_id: userId,
        name: uploadName.trim(),
        image_url: url,
        voice_provider: null,
        voice_id: null,
        voice_name: null,
        voice_sample_url: null,
      });

      if (actor) {
        setActors((prev) => [actor, ...prev]);
        resetCreateState();
        setView('grid');
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save actor');
    } finally {
      setIsUploading(false);
    }
  };

  // ----------- Generate flow -----------

  const handleGenerate = async () => {
    if (!generatePrompt.trim()) return;
    setIsGenerating(true);
    setGeneratedImageUrl(null);
    try {
      const response = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: generatePrompt,
          aspectRatio: '3:4',
          resolution: '1024x1365',
        }),
      });
      const data = await response.json();
      if (!response.ok || data.error) throw new Error(data.error || 'Failed to start generation');

      setGenerateTaskId(data.taskId);
      setGenerateProvider(data.provider || 'wavespeed');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to generate image');
      setIsGenerating(false);
    }
  };

  const handleSaveGeneratedActor = async () => {
    if (!generatedImageUrl || !generateName.trim() || !userId) return;
    setIsSavingGenerated(true);
    try {
      const actor = await createActor({
        user_id: userId,
        name: generateName.trim(),
        image_url: generatedImageUrl,
        voice_provider: null,
        voice_id: null,
        voice_name: null,
        voice_sample_url: null,
      });

      if (actor) {
        setActors((prev) => [actor, ...prev]);
        resetCreateState();
        setView('grid');
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save actor');
    } finally {
      setIsSavingGenerated(false);
    }
  };

  if (!open) return null;

  // ----------- Render helpers -----------

  const renderAvatarCard = (avatar: StockAvatar) => {
    const name = getAvatarDisplayName(avatar);
    return (
      <div
        key={`stock-${avatar.id}`}
        onClick={() => handleSelectStockAvatar(avatar)}
        className="group relative flex flex-col rounded-xl overflow-hidden border-2 border-transparent hover:border-[#E5E5E3] transition-all cursor-pointer"
      >
        <div className="aspect-[3/4] bg-[#F3F4F6] overflow-hidden">
          {(avatar.thumbnailUrl || avatar.imageUrl) ? (
            <img
              src={avatar.thumbnailUrl || avatar.imageUrl!}
              alt={name}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F3F4F6] to-[#E5E7EB]">
              <Users className="h-8 w-8 text-[#D1D5DB]" />
            </div>
          )}
        </div>
        <div className="px-2 py-1.5 bg-white">
          <p className="text-[11px] font-medium text-[#1A1A1A] truncate">{name}</p>
          <p className="text-[10px] text-[#ABABAB] truncate">{avatar.setting} · {avatar.lighting}</p>
        </div>
      </div>
    );
  };

  const renderActorCard = (actor: UgcActor) => (
    <div
      key={actor.id}
      onClick={() => handleSelectActor(actor)}
      className={`group relative flex flex-col rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
        selectedActorId === actor.id
          ? 'border-[#1A1A1A] ring-2 ring-[#1A1A1A]/20'
          : 'border-transparent hover:border-[#E5E5E3]'
      }`}
    >
      <div className="aspect-[3/4] bg-[#F3F4F6] overflow-hidden">
        <img src={actor.image_url} alt={actor.name} loading="lazy" className="w-full h-full object-cover" />
      </div>
      <div className="px-2 py-1.5 bg-white">
        <p className="text-[12px] font-medium text-[#1A1A1A] truncate">{actor.name}</p>
      </div>

      {/* Hover actions */}
      <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => handleToggleFavorite(e, actor)}
          className="p-1.5 bg-white/90 backdrop-blur-sm rounded-lg hover:bg-white transition-colors shadow-sm"
        >
          <Star className={`h-3.5 w-3.5 ${actor.is_favorite ? 'text-[#F59E0B] fill-[#F59E0B]' : 'text-[#6B7280]'}`} />
        </button>
        <button
          onClick={(e) => handleDelete(e, actor.id)}
          className="p-1.5 bg-white/90 backdrop-blur-sm rounded-lg hover:bg-red-50 transition-colors shadow-sm"
        >
          <Trash2 className="h-3.5 w-3.5 text-[#6B7280] hover:text-red-500" />
        </button>
      </div>

      {/* Selected indicator */}
      {selectedActorId === actor.id && (
        <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-[#1A1A1A] flex items-center justify-center">
          <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => { if (view === 'grid') onClose(); }} />

      {/* Modal */}
      <div className="relative w-full max-w-5xl max-h-[85vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden mx-4">
        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0F0EF]">
          <div className="flex items-center gap-3">
            {view !== 'grid' && (
              <button
                onClick={() => { resetCreateState(); setPendingActor(null); setSelectedVoiceForActor(null); setView('grid'); }}
                className="p-1.5 text-[#ABABAB] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-lg transition-all"
              >
                <ArrowLeft className="h-4.5 w-4.5" />
              </button>
            )}
            <div className="w-9 h-9 rounded-xl bg-[#1A1A1A] flex items-center justify-center">
              <Users className="h-4.5 w-4.5 text-white" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
                {view === 'grid' ? 'Select Actor' : view === 'create' ? 'Create New Actor' : view === 'upload' ? 'Upload Photo' : view === 'voice' ? 'Assign Voice' : 'Generate with AI'}
              </h2>
              <p className="text-[11px] text-[#ABABAB]">
                {view === 'grid'
                  ? `${stockAvatars.length} stock actors · ${actors.length} custom`
                  : view === 'upload' ? 'Upload a photo of your actor'
                  : view === 'generate' ? 'Describe the actor you want to create'
                  : view === 'voice' ? 'Choose a voice for this actor'
                  : 'Choose how to create your actor'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#ABABAB] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-xl transition-all"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ── Content ── */}
        <div className="flex-1 overflow-hidden flex">
          {view === 'grid' && (
            <>
              {/* ── Left sidebar ── */}
              <div className="w-[240px] border-r border-[#F0F0EF] flex flex-col overflow-hidden flex-shrink-0">
                {/* Tabs */}
                <div className="p-3 space-y-1">
                  {([
                    { id: 'all' as SidebarTab, label: 'All Actors', count: stockAvatars.length },
                    { id: 'favorites' as SidebarTab, label: 'Favorites', count: actors.filter((a) => a.is_favorite).length },
                    { id: 'my-actors' as SidebarTab, label: 'My Actors', count: actors.length },
                  ]).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => { setActiveTab(tab.id); setSearch(''); }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-all ${
                        activeTab === tab.id
                          ? 'bg-[#1A1A1A] text-white'
                          : 'text-[#6B7280] hover:bg-[#F8F8F7] hover:text-[#1A1A1A]'
                      }`}
                    >
                      {tab.label}
                      <span className={`text-[11px] ${activeTab === tab.id ? 'text-white/60' : 'text-[#ABABAB]'}`}>
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Filters (only on "All Actors" tab) */}
                {activeTab === 'all' && (
                  <div className="flex-1 overflow-y-auto px-3 pb-3 border-t border-[#F0F0EF]">
                    <div className="flex items-center justify-between pt-3 pb-2">
                      <span className="text-[11px] font-semibold text-[#ABABAB] uppercase tracking-wider">Filters</span>
                      {hasActiveFilters && (
                        <button
                          onClick={clearFilters}
                          className="text-[10px] text-[#6B7280] hover:text-[#1A1A1A] font-medium"
                        >
                          Clear all
                        </button>
                      )}
                    </div>

                    {AVATAR_FILTERS.map((category) => (
                      <div key={category.key} className="mb-3">
                        <p className="text-[11px] font-medium text-[#6B7280] mb-1.5">{category.label}</p>
                        <div className="flex flex-wrap gap-1">
                          {category.values.map((value) => {
                            const isActive = activeFilters[category.key]?.has(value);
                            return (
                              <button
                                key={value}
                                onClick={() => toggleFilter(category.key, value)}
                                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all ${
                                  isActive
                                    ? 'bg-[#1A1A1A] text-white'
                                    : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#1A1A1A]'
                                }`}
                              >
                                {value}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Create button on My Actors tab */}
                {activeTab === 'my-actors' && (
                  <div className="p-3 border-t border-[#F0F0EF]">
                    <button
                      onClick={() => setView('create')}
                      className="w-full flex items-center gap-2 px-3 py-2.5 bg-[#1A1A1A] text-white text-[13px] font-medium rounded-lg hover:bg-[#2A2A2A] transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      Create Actor
                    </button>
                  </div>
                )}
              </div>

              {/* ── Right content ── */}
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Search bar */}
                <div className="px-4 py-3 border-b border-[#F0F0EF]">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#ABABAB]" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={activeTab === 'all' ? 'Search by attribute...' : 'Search actors...'}
                      className="w-full pl-10 pr-4 py-2.5 bg-[#FAFAFA] border border-[#E5E5E3] rounded-xl text-[13px] text-[#1A1A1A] placeholder:text-[#CDCDCD] focus:outline-none focus:ring-1 focus:ring-[#1A1A1A] focus:border-[#1A1A1A] transition-all"
                      autoFocus
                    />
                  </div>
                </div>

                {/* Grid */}
                <div className="flex-1 overflow-y-auto p-4">
                  {loading ? (
                    <div className="flex items-center justify-center py-16">
                      <Loader2 className="h-5 w-5 animate-spin text-[#ABABAB] mr-2" />
                      <span className="text-[13px] text-[#ABABAB]">Loading actors...</span>
                    </div>
                  ) : activeTab === 'all' ? (
                    /* Stock avatars grid */
                    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                      {filteredStockAvatars.map(renderAvatarCard)}
                      {filteredStockAvatars.length === 0 && (
                        <div className="col-span-full flex flex-col items-center justify-center py-12 text-[#ABABAB]">
                          <Users className="h-8 w-8 mb-2 text-[#D1D5DB]" />
                          <p className="text-[13px] font-medium">No matching actors</p>
                          <p className="text-[11px] text-[#D1D5DB]">Try adjusting your filters</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* User actors grid (my-actors and favorites) */
                    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                      {activeTab === 'my-actors' && (
                        <button
                          onClick={() => setView('create')}
                          className="group flex flex-col items-center justify-center gap-2 aspect-[3/4] rounded-xl border-2 border-dashed border-[#E5E5E3] hover:border-[#1A1A1A] text-[#ABABAB] hover:text-[#1A1A1A] transition-all"
                        >
                          <div className="w-10 h-10 rounded-full bg-[#F3F4F6] group-hover:bg-[#1A1A1A] flex items-center justify-center transition-colors">
                            <Plus className="h-5 w-5 text-[#ABABAB] group-hover:text-white transition-colors" />
                          </div>
                          <span className="text-[12px] font-medium">Create Actor</span>
                        </button>
                      )}
                      {filteredUserActors.map(renderActorCard)}
                      {filteredUserActors.length === 0 && (
                        <div className="col-span-full flex flex-col items-center justify-center py-12 text-[#ABABAB]">
                          <Users className="h-8 w-8 mb-2 text-[#D1D5DB]" />
                          <p className="text-[13px] font-medium">
                            {activeTab === 'favorites' ? 'No favorites yet' : search ? 'No matching actors' : 'No actors yet'}
                          </p>
                          <p className="text-[11px] text-[#D1D5DB]">
                            {activeTab === 'favorites' ? 'Star actors to add them here' : search ? 'Try a different search' : 'Create your first actor to get started'}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {view === 'create' && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-2 gap-4 max-w-md mx-auto mt-8">
                <button
                  onClick={() => setView('upload')}
                  className="group flex flex-col items-center gap-3 p-8 rounded-xl border-2 border-[#E5E5E3] hover:border-[#1A1A1A] transition-all"
                >
                  <div className="w-14 h-14 rounded-2xl bg-[#F3F4F6] group-hover:bg-[#1A1A1A] flex items-center justify-center transition-colors">
                    <Upload className="h-6 w-6 text-[#6B7280] group-hover:text-white transition-colors" />
                  </div>
                  <div className="text-center">
                    <p className="text-[14px] font-semibold text-[#1A1A1A]">Upload Photo</p>
                    <p className="text-[12px] text-[#ABABAB] mt-1">Use your own image</p>
                  </div>
                </button>
                <button
                  onClick={() => setView('generate')}
                  className="group flex flex-col items-center gap-3 p-8 rounded-xl border-2 border-[#E5E5E3] hover:border-[#1A1A1A] transition-all"
                >
                  <div className="w-14 h-14 rounded-2xl bg-[#F3F4F6] group-hover:bg-[#1A1A1A] flex items-center justify-center transition-colors">
                    <Sparkles className="h-6 w-6 text-[#6B7280] group-hover:text-white transition-colors" />
                  </div>
                  <div className="text-center">
                    <p className="text-[14px] font-semibold text-[#1A1A1A]">Generate with AI</p>
                    <p className="text-[12px] text-[#ABABAB] mt-1">Describe your actor</p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {view === 'upload' && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="max-w-md mx-auto">
                {!uploadPreview ? (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('border-[#1A1A1A]'); }}
                    onDragLeave={(e) => { e.currentTarget.classList.remove('border-[#1A1A1A]'); }}
                    onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove('border-[#1A1A1A]'); const file = e.dataTransfer.files[0]; if (file) handleFileDrop(file); }}
                    className="w-full aspect-[3/4] max-h-[380px] bg-[#FAFAFA] border-2 border-dashed border-[#E5E5E3] rounded-xl text-[#ABABAB] hover:border-[#1A1A1A] hover:text-[#1A1A1A] transition-all flex flex-col items-center justify-center gap-3 cursor-pointer"
                  >
                    <ImageIcon className="h-10 w-10" />
                    <span className="text-[14px] font-medium">Drop image here or click to upload</span>
                    <span className="text-[12px]">PNG, JPG, WebP</span>
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div className="relative aspect-[3/4] max-h-[380px] rounded-xl overflow-hidden bg-[#F3F4F6]">
                      <img src={uploadPreview} alt="Preview" loading="lazy" className="w-full h-full object-cover" />
                      <button
                        onClick={() => { setUploadFile(null); setUploadPreview(null); }}
                        className="absolute top-2 right-2 p-1.5 bg-black/60 backdrop-blur-sm text-white rounded-full hover:bg-black/80 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={uploadName}
                      onChange={(e) => setUploadName(e.target.value)}
                      placeholder="Actor name..."
                      className="w-full px-4 py-3 bg-[#FAFAFA] border border-[#E5E5E3] rounded-xl text-[14px] text-[#1A1A1A] placeholder:text-[#CDCDCD] focus:outline-none focus:ring-1 focus:ring-[#1A1A1A] focus:border-[#1A1A1A] transition-all"
                      autoFocus
                    />
                    <button
                      onClick={handleSaveUploadedActor}
                      disabled={!uploadName.trim() || isUploading}
                      className="w-full py-3 bg-[#1A1A1A] text-white text-[14px] font-medium rounded-xl hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isUploading ? (
                        <><Loader2 className="h-4 w-4 animate-spin" />Saving...</>
                      ) : (
                        'Save Actor'
                      )}
                    </button>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => { const file = e.target.files?.[0]; if (file) handleFileDrop(file); }}
                />
              </div>
            </div>
          )}

          {view === 'generate' && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="max-w-md mx-auto">
                {!generatedImageUrl ? (
                  <div className="space-y-4">
                    <textarea
                      value={generatePrompt}
                      onChange={(e) => setGeneratePrompt(e.target.value)}
                      placeholder="Describe the actor you want to create...&#10;&#10;e.g. A professional young woman in her 20s with brown hair, wearing a white blouse, against a plain white background. Portrait photo, high quality."
                      rows={5}
                      className="w-full px-4 py-3 bg-[#FAFAFA] border border-[#E5E5E3] rounded-xl text-[14px] text-[#1A1A1A] placeholder:text-[#CDCDCD] focus:outline-none focus:ring-1 focus:ring-[#1A1A1A] focus:border-[#1A1A1A] transition-all resize-none"
                      autoFocus
                    />
                    <button
                      onClick={handleGenerate}
                      disabled={!generatePrompt.trim() || isGenerating}
                      className="w-full py-3 bg-[#1A1A1A] text-white text-[14px] font-medium rounded-xl hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isGenerating ? (
                        <><Loader2 className="h-4 w-4 animate-spin" />Generating...</>
                      ) : (
                        <><Sparkles className="h-4 w-4" />Generate</>
                      )}
                    </button>
                    {isGenerating && (
                      <p className="text-[12px] text-[#ABABAB] text-center">This usually takes 15-30 seconds...</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="relative aspect-[3/4] max-h-[380px] rounded-xl overflow-hidden bg-[#F3F4F6]">
                      <img src={generatedImageUrl} alt="Generated" loading="lazy" className="w-full h-full object-cover" />
                      <button
                        onClick={() => { setGeneratedImageUrl(null); setGenerateTaskId(null); }}
                        className="absolute top-2 right-2 p-1.5 bg-black/60 backdrop-blur-sm text-white rounded-full hover:bg-black/80 transition-colors"
                        title="Regenerate"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={generateName}
                      onChange={(e) => setGenerateName(e.target.value)}
                      placeholder="Actor name..."
                      className="w-full px-4 py-3 bg-[#FAFAFA] border border-[#E5E5E3] rounded-xl text-[14px] text-[#1A1A1A] placeholder:text-[#CDCDCD] focus:outline-none focus:ring-1 focus:ring-[#1A1A1A] focus:border-[#1A1A1A] transition-all"
                      autoFocus
                    />
                    <button
                      onClick={handleSaveGeneratedActor}
                      disabled={!generateName.trim() || isSavingGenerated}
                      className="w-full py-3 bg-[#1A1A1A] text-white text-[14px] font-medium rounded-xl hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isSavingGenerated ? (
                        <><Loader2 className="h-4 w-4 animate-spin" />Saving...</>
                      ) : (
                        'Save Actor'
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {view === 'voice' && pendingActor && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="max-w-md mx-auto">
                {/* Actor preview */}
                <div className="flex items-center gap-4 mb-6 p-4 bg-[#FAFAFA] rounded-xl border border-[#E5E5E3]">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F3F4F6] flex-shrink-0">
                    <img src={pendingActor.image_url} alt={pendingActor.name} loading="lazy" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <p className="text-[15px] font-semibold text-[#1A1A1A]">{pendingActor.name}</p>
                    <p className="text-[12px] text-[#ABABAB]">No voice assigned yet</p>
                  </div>
                </div>

                {/* Option 1: Choose from library */}
                <button
                  onClick={() => setVoicePickerOpenInModal(true)}
                  className="w-full flex items-center gap-3 px-4 py-3.5 bg-white border border-[#E5E5E3] rounded-xl hover:border-[#1A1A1A] transition-all mb-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] flex items-center justify-center">
                    <Sparkles className="h-4 w-4 text-[#6B7280]" />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="text-[13px] font-medium text-[#1A1A1A]">
                      {selectedVoiceForActor ? selectedVoiceForActor.name : 'Choose from Library'}
                    </p>
                    {selectedVoiceForActor ? (
                      <p className="text-[11px] text-[#ABABAB]">{selectedVoiceForActor.accent}</p>
                    ) : (
                      <p className="text-[11px] text-[#ABABAB]">Browse ElevenLabs voices</p>
                    )}
                  </div>
                  <ChevronDown className="h-4 w-4 text-[#ABABAB]" />
                </button>

                {/* Divider */}
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex-1 h-px bg-[#E5E5E3]" />
                  <span className="text-[11px] text-[#ABABAB] font-medium">OR</span>
                  <div className="flex-1 h-px bg-[#E5E5E3]" />
                </div>

                {/* Option 2: Upload voice sample */}
                {!voiceUploadFile ? (
                  <button
                    onClick={() => voiceUploadRef.current?.click()}
                    className="w-full flex items-center gap-3 px-4 py-3.5 bg-white border border-[#E5E5E3] rounded-xl hover:border-[#1A1A1A] transition-all mb-4"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] flex items-center justify-center">
                      <Mic className="h-4 w-4 text-[#6B7280]" />
                    </div>
                    <div className="flex-1 text-left">
                      <p className="text-[13px] font-medium text-[#1A1A1A]">Upload Voice Sample</p>
                      <p className="text-[11px] text-[#ABABAB]">Clone a voice from an audio file</p>
                    </div>
                    <Upload className="h-4 w-4 text-[#ABABAB]" />
                  </button>
                ) : (
                  <div className="flex items-center gap-3 px-4 py-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl mb-4">
                    <div className="w-8 h-8 rounded-lg bg-[#DCFCE7] flex items-center justify-center flex-shrink-0">
                      <Mic className="h-4 w-4 text-[#16A34A]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[#1A1A1A] truncate">{voiceUploadFile.name}</p>
                      <p className="text-[11px] text-[#6B7280]">{(voiceUploadFile.size / 1024).toFixed(0)} KB</p>
                    </div>
                    {voiceUploadPreview && (
                      <audio src={voiceUploadPreview} controls className="h-8 max-w-[140px]" />
                    )}
                    <button
                      onClick={() => { setVoiceUploadFile(null); if (voiceUploadPreview) URL.revokeObjectURL(voiceUploadPreview); setVoiceUploadPreview(null); }}
                      className="p-1 text-[#9CA3AF] hover:text-[#EF4444] transition-colors flex-shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <input
                  ref={voiceUploadRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setVoiceUploadFile(file);
                      setVoiceUploadPreview(URL.createObjectURL(file));
                      setSelectedVoiceForActor(null);
                    }
                    e.target.value = '';
                  }}
                />

                {/* Action buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={handleSkipVoice}
                    className="flex-1 py-3 bg-[#F3F4F6] text-[#6B7280] text-[14px] font-medium rounded-xl hover:bg-[#E5E7EB] transition-colors"
                  >
                    Skip
                  </button>
                  {voiceUploadFile ? (
                    <button
                      onClick={handleSaveVoiceSampleAndSelect}
                      disabled={isUploadingVoice}
                      className="flex-1 py-3 bg-[#1A1A1A] text-white text-[14px] font-medium rounded-xl hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isUploadingVoice ? (
                        <><Loader2 className="h-4 w-4 animate-spin" />Uploading...</>
                      ) : (
                        'Save & Select'
                      )}
                    </button>
                  ) : (
                    <button
                      onClick={handleSaveVoiceAndSelect}
                      disabled={!selectedVoiceForActor || isSavingVoice}
                      className="flex-1 py-3 bg-[#1A1A1A] text-white text-[14px] font-medium rounded-xl hover:bg-[#2A2A2A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isSavingVoice ? (
                        <><Loader2 className="h-4 w-4 animate-spin" />Saving...</>
                      ) : (
                        'Assign Voice'
                      )}
                    </button>
                  )}
                </div>

                {/* Nested VoicePickerModal */}
                <div className="relative z-[110]">
                  <VoicePickerModal
                    open={voicePickerOpenInModal}
                    onClose={() => setVoicePickerOpenInModal(false)}
                    onSelect={(voice) => { setSelectedVoiceForActor(voice); setVoiceUploadFile(null); if (voiceUploadPreview) { URL.revokeObjectURL(voiceUploadPreview); setVoiceUploadPreview(null); } }}
                    selectedVoiceId={selectedVoiceForActor?.id}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="px-6 py-3 border-t border-[#F0F0EF] flex items-center justify-between">
          <p className="text-[11px] text-[#ABABAB]">
            {activeTab === 'all'
              ? `${filteredStockAvatars.length} of ${stockAvatars.length} actors`
              : `${filteredUserActors.length} actor${filteredUserActors.length !== 1 ? 's' : ''}`}
          </p>
          {view === 'grid' && activeTab !== 'all' && (
            <button
              onClick={() => setView('create')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#6B7280] hover:text-[#1A1A1A] bg-[#F3F4F6] hover:bg-[#E5E7EB] rounded-lg transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              New Actor
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
