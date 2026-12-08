'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Palette,
  Plus,
  Loader2,
  Save,
  ArrowLeftRight,
  Type,
  ImageIcon,
  Trash2,
  Upload,
  X,
  Building2,
  Target,
  Megaphone,
  Users,
  ShoppingBag,
  MessageSquare,
  Pencil,
  Mic,
  ArrowLeft,
} from 'lucide-react';
import { AppLayout } from '@/components/app-layout';
import { AuthGuard } from '@/components/auth-guard';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  getBrandKits,
  createBrandKit,
  updateBrandKit,
  deleteBrandKit,
  DEFAULT_FONTS,
} from '@/lib/supabase/brand-kits';
import {
  getWorkspaceProducts,
  createWorkspaceProduct,
  updateWorkspaceProduct,
  deleteWorkspaceProduct,
  type WorkspaceProduct,
} from '@/lib/supabase/workspace-products';
import { getSupabaseClient } from '@/lib/supabase/client';
import type { BrandKit } from '@/lib/supabase/types';
import { toast } from 'sonner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// ─── Language options ───────────────────────────────────────────
const LANGUAGES = [
  { code: 'en-US', label: 'English (US)', flag: '\u{1F1FA}\u{1F1F8}' },
  { code: 'en-GB', label: 'English (UK)', flag: '\u{1F1EC}\u{1F1E7}' },
  { code: 'es', label: 'Spanish', flag: '\u{1F1EA}\u{1F1F8}' },
  { code: 'fr', label: 'French', flag: '\u{1F1EB}\u{1F1F7}' },
  { code: 'de', label: 'German', flag: '\u{1F1E9}\u{1F1EA}' },
  { code: 'pt', label: 'Portuguese', flag: '\u{1F1F5}\u{1F1F9}' },
  { code: 'it', label: 'Italian', flag: '\u{1F1EE}\u{1F1F9}' },
  { code: 'nl', label: 'Dutch', flag: '\u{1F1F3}\u{1F1F1}' },
  { code: 'ja', label: 'Japanese', flag: '\u{1F1EF}\u{1F1F5}' },
  { code: 'ko', label: 'Korean', flag: '\u{1F1F0}\u{1F1F7}' },
  { code: 'zh', label: 'Chinese', flag: '\u{1F1E8}\u{1F1F3}' },
  { code: 'ar', label: 'Arabic', flag: '\u{1F1F8}\u{1F1E6}' },
];

// ─── Types ──────────────────────────────────────────────────────
interface BrandCharacter {
  id: string;
  influencer_id: string;
  name: string;
  concept: string | null;
  primary_image_url: string | null;
  minimax_voice_id: string | null;
  voice_id: string | null; // DB voice record id
}

// ─── Color input with swatch + hex ──────────────────────────────
function ColorRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <div
          className="w-10 h-10 rounded-full border border-[rgba(34,42,53,0.06)] shrink-0 cursor-pointer"
          style={{ backgroundColor: value }}
          onClick={() => inputRef.current?.click()}
        />
        <input
          ref={inputRef}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 opacity-0 w-10 h-10 cursor-pointer"
          tabIndex={-1}
        />
      </div>
      <span className="text-sm text-[#171717] font-medium w-24">{label}</span>
      <input
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          if (/^#?[0-9a-fA-F]{0,6}$/.test(v.replace('#', ''))) {
            onChange(v.startsWith('#') ? v : `#${v}`);
          }
        }}
        className="w-24 px-3 py-2 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-lg text-sm text-[#171717] font-mono text-center focus:outline-none focus:border-[#171717] transition-all"
      />
    </div>
  );
}

// ─── Image upload box ───────────────────────────────────────────
function ImageUploadBox({
  label,
  imageUrl,
  onUpload,
  onRemove,
  aspect = 'aspect-[4/3]',
}: {
  label: string;
  imageUrl: string | null;
  onUpload: (file: File) => void;
  onRemove: () => void;
  aspect?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith('image/')) onUpload(file);
  };

  return (
    <div>
      <div
        className={`${aspect} relative bg-[#F9FAFB] border border-dashed border-[rgba(34,42,53,0.06)] rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-[#ABABAB] transition-all overflow-hidden`}
        onClick={() => !imageUrl && inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        {imageUrl ? (
          <>
            <img src={imageUrl} alt={label} loading="lazy" className="w-full h-full object-contain p-2" />
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
              className="absolute top-2 right-2 p-1 bg-white/80 hover:bg-white rounded-lg border border-[rgba(34,42,53,0.06)] transition-all"
            >
              <X className="h-3.5 w-3.5 text-[#6B7280]" />
            </button>
          </>
        ) : (
          <>
            <Upload className="h-6 w-6 text-[#9CA3AF] mb-1" />
            <p className="text-xs text-[#9CA3AF]">Click or drag</p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
            e.target.value = '';
          }}
        />
      </div>
      <p className="text-xs text-[#9CA3AF] text-center mt-2">{label}</p>
    </div>
  );
}

// ─── Tag list (Do's / Don'ts) ───────────────────────────────────
function TagList({
  items,
  onAdd,
  onRemove,
  placeholder,
}: {
  items: string[];
  onAdd: (item: string) => void;
  onRemove: (index: number) => void;
  placeholder: string;
}) {
  const [inputValue, setInputValue] = useState('');

  const handleAdd = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !items.includes(trimmed)) {
      onAdd(trimmed);
      setInputValue('');
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-2">
        {items.map((item, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F3F4F6] text-sm text-[#374151] rounded-lg"
          >
            {item}
            <button
              onClick={() => onRemove(i)}
              className="text-[#9CA3AF] hover:text-[#374151] transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-lg text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
        />
        <button
          onClick={handleAdd}
          disabled={!inputValue.trim()}
          className="px-3 py-2 text-sm text-[#6B7280] hover:text-[#171717] hover:bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-lg transition-all disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// ─── Upload helper ──────────────────────────────────────────────
async function uploadImage(file: File): Promise<string | null> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('fileName', file.name);

  try {
    const res = await fetch('/api/workflows/upload', {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.url || null;
  } catch {
    return null;
  }
}

// ─── Character Modal ────────────────────────────────────────────
function CharacterModal({
  onClose,
  onSaved,
  workspaceId,
  existing,
}: {
  onClose: () => void;
  onSaved: () => void;
  workspaceId: string;
  existing?: BrandCharacter | null;
}) {
  const { user } = useAuth();
  const isEditing = !!existing;
  const [name, setName] = useState(existing?.name || '');
  const [description, setDescription] = useState(existing?.concept || '');
  const [imageUrl, setImageUrl] = useState<string | null>(existing?.primary_image_url || null);
  const [minimaxVoiceId, setMinimaxVoiceId] = useState(existing?.minimax_voice_id || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showClonePanel, setShowClonePanel] = useState(false);
  const [cloning, setCloning] = useState(false);
  const [cloneAudioFile, setCloneAudioFile] = useState<File | null>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    const url = await uploadImage(file);
    if (url) setImageUrl(url);
    else toast.error('Failed to upload image');
    setUploading(false);
  };

  const handleCloneVoice = async () => {
    if (!cloneAudioFile) return;
    setCloning(true);

    try {
      // Convert to base64
      const buffer = await cloneAudioFile.arrayBuffer();
      const base64 = btoa(
        new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
      );

      const res = await fetch('/api/voices/clone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'minimax',
          name: name.trim() || 'Cloned Voice',
          audioFile: base64,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Clone failed: ${res.status}`);
      }

      const data = await res.json();
      setMinimaxVoiceId(data.voiceId);
      setShowClonePanel(false);
      setCloneAudioFile(null);
      toast.success('Voice cloned successfully');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to clone voice');
    } finally {
      setCloning(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !user) return;
    setSaving(true);

    const supabase = getSupabaseClient();

    if (isEditing && existing) {
      // Update character name + concept
      const { error: charError } = await supabase
        .from('influencer_characters')
        .update({ name: name.trim(), concept: description.trim() || null })
        .eq('id', existing.id);

      if (charError) {
        toast.error('Failed to update character');
        setSaving(false);
        return;
      }

      // Update influencer name too
      await supabase
        .from('influencers')
        .update({ name: name.trim() })
        .eq('id', existing.influencer_id);

      // Handle image update
      if (imageUrl && imageUrl !== existing.primary_image_url) {
        // Delete old images, insert new
        await supabase.from('influencer_character_images').delete().eq('character_id', existing.id);
        await supabase.from('influencer_character_images').insert({
          character_id: existing.id,
          image_url: imageUrl,
          is_primary: true,
          image_type: 'portrait',
        });
      } else if (!imageUrl && existing.primary_image_url) {
        await supabase.from('influencer_character_images').delete().eq('character_id', existing.id);
      }

      // Handle minimax voice ID
      if (minimaxVoiceId.trim()) {
        if (existing.voice_id) {
          // Update existing voice record
          await supabase
            .from('character_voices')
            .update({ provider_voice_id: minimaxVoiceId.trim(), updated_at: new Date().toISOString() })
            .eq('id', existing.voice_id);
        } else {
          // Create new voice record
          await supabase.from('character_voices').insert({
            character_id: existing.id,
            user_id: user.id,
            workspace_id: workspaceId,
            provider: 'minimax',
            provider_voice_id: minimaxVoiceId.trim(),
            name: `${name.trim()} - MiniMax`,
            creation_method: 'clone',
            is_active: true,
            status: 'active',
          });
        }
      } else if (existing.voice_id && !minimaxVoiceId.trim()) {
        // Remove voice if cleared
        await supabase.from('character_voices').delete().eq('id', existing.voice_id);
      }

      toast.success('Character updated');
    } else {
      // Create new - existing logic
      const { data: influencer, error: infError } = await supabase
        .from('influencers')
        .insert({
          user_id: user.id,
          workspace_id: workspaceId,
          name: name.trim(),
          niche: 'brand-character',
          niche_category: 'brand-kit',
          status: 'active',
        })
        .select()
        .single();

      if (infError || !influencer) {
        toast.error('Failed to create character');
        setSaving(false);
        return;
      }

      const { data: character, error: charError } = await supabase
        .from('influencer_characters')
        .insert({
          influencer_id: influencer.id,
          workspace_id: workspaceId,
          name: name.trim(),
          concept: description.trim() || null,
          is_active: true,
        })
        .select()
        .single();

      if (charError || !character) {
        toast.error('Failed to create character');
        setSaving(false);
        return;
      }

      if (imageUrl) {
        await supabase.from('influencer_character_images').insert({
          character_id: character.id,
          image_url: imageUrl,
          is_primary: true,
          image_type: 'portrait',
        });
      }

      // Create voice record if voice ID provided
      if (minimaxVoiceId.trim()) {
        await supabase.from('character_voices').insert({
          character_id: character.id,
          user_id: user.id,
          workspace_id: workspaceId,
          provider: 'minimax',
          provider_voice_id: minimaxVoiceId.trim(),
          name: `${name.trim()} - MiniMax`,
          creation_method: 'clone',
          is_active: true,
          status: 'active',
        });
      }

      toast.success('Character added');
    }

    onSaved();
    onClose();
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className={`flex ${showClonePanel ? 'gap-0' : ''}`}>
        {/* Main character form */}
        <div className={`bg-white shadow-xl p-6 max-h-[90vh] overflow-y-auto ${showClonePanel ? 'w-[420px] rounded-l-2xl' : 'w-[480px] max-w-[90vw] rounded-2xl'}`}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-semibold text-[#171717]">
              {isEditing ? 'Edit Character' : 'Add Character'}
            </h3>
            <button onClick={onClose} className="p-1 hover:bg-[#F3F4F6] rounded-lg transition-all">
              <X className="h-4 w-4 text-[#6B7280]" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm text-[#6B7280] mb-1.5">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Character name"
                className="w-full px-3 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-sm text-[#6B7280] mb-1.5">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Appearance, personality, role..."
                rows={3}
                className="w-full px-3 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-none"
              />
            </div>

            <div>
              <label className="block text-sm text-[#6B7280] mb-1.5">Reference image</label>
              <div className="relative">
                {uploading && (
                  <div className="absolute inset-0 bg-white/80 z-10 flex items-center justify-center rounded-xl">
                    <Loader2 className="h-5 w-5 animate-spin text-[#9CA3AF]" />
                  </div>
                )}
                <ImageUploadBox
                  label=""
                  imageUrl={imageUrl}
                  onUpload={handleImageUpload}
                  onRemove={() => setImageUrl(null)}
                  aspect="aspect-[3/2]"
                />
              </div>
            </div>

            {/* Voice ID (Minimax) */}
            <div>
              <label className="block text-sm text-[#6B7280] mb-1.5">Voice ID (Minimax)</label>
              <div className="flex gap-2">
                <input
                  value={minimaxVoiceId}
                  onChange={(e) => setMinimaxVoiceId(e.target.value)}
                  placeholder="e.g. Wise_Woman"
                  className="flex-1 px-3 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                />
                <button
                  onClick={() => setShowClonePanel(!showClonePanel)}
                  className="flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium text-[#171717] bg-white border border-[rgba(34,42,53,0.06)] rounded-xl hover:bg-[#F3F4F6] transition-all whitespace-nowrap"
                >
                  <Mic className="h-3.5 w-3.5" />
                  {cloning ? 'Cloning...' : 'Create Voice'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-6">
            <button
              onClick={onClose}
              className="px-4 py-2.5 text-sm text-[#6B7280] hover:text-[#171717] rounded-xl hover:bg-[#F3F4F6] transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!name.trim() || saving}
              className="px-4 py-2.5 text-sm font-medium text-white bg-[#171717] rounded-xl hover:bg-[#2a2a2a] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        {/* Clone Voice side panel */}
        {showClonePanel && (
          <div className="w-[380px] bg-[#FAFAFA] rounded-r-2xl shadow-xl border-l border-[rgba(34,42,53,0.06)] p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowClonePanel(false)}
                  className="p-1 hover:bg-[#F3F4F6] rounded-lg transition-all"
                >
                  <ArrowLeft className="h-4 w-4 text-[#6B7280]" />
                </button>
                <h3 className="text-base font-semibold text-[#171717]">Clone Voice (TTS)</h3>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#6B7280] mb-1.5">Source audio</label>
                <p className="text-xs text-[#9CA3AF] mb-2">MP3, M4A, or WAV - 10s-5min - max 20MB</p>
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/mpeg,audio/mp3,audio/m4a,audio/wav,audio/x-wav"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      if (file.size > 20 * 1024 * 1024) {
                        toast.error('File too large. Max 20MB.');
                        return;
                      }
                      setCloneAudioFile(file);
                    }
                  }}
                />
                <button
                  onClick={() => audioInputRef.current?.click()}
                  className="w-full py-8 border border-dashed border-[rgba(34,42,53,0.12)] rounded-xl flex flex-col items-center justify-center hover:border-[#ABABAB] hover:bg-white transition-all"
                >
                  {cloneAudioFile ? (
                    <div className="text-center">
                      <Mic className="h-6 w-6 text-[#171717] mx-auto mb-1" />
                      <p className="text-sm text-[#171717] font-medium truncate max-w-[200px]">{cloneAudioFile.name}</p>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">{(cloneAudioFile.size / 1024 / 1024).toFixed(1)} MB</p>
                    </div>
                  ) : (
                    <div className="text-center">
                      <Upload className="h-6 w-6 text-[#D1D5DB] mx-auto mb-1" />
                      <p className="text-sm text-[#9CA3AF]">Upload audio to clone</p>
                    </div>
                  )}
                </button>
              </div>

              <button
                onClick={handleCloneVoice}
                disabled={!cloneAudioFile || cloning}
                className="w-full px-4 py-2.5 text-sm font-medium text-white bg-[#171717] rounded-xl hover:bg-[#2a2a2a] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {cloning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Cloning...
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    Clone Voice
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Product Modal ──────────────────────────────────────────────
function ProductModal({
  onClose,
  onSaved,
  workspaceId,
  brandKitId,
  existing,
}: {
  onClose: () => void;
  onSaved: () => void;
  workspaceId: string;
  brandKitId: string | null;
  existing?: WorkspaceProduct | null;
}) {
  const [name, setName] = useState(existing?.name || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [imageUrl, setImageUrl] = useState<string | null>(
    existing?.images?.[0] || null
  );
  const [productUrl, setProductUrl] = useState(existing?.product_url || '');
  const [price, setPrice] = useState(existing?.price || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    const url = await uploadImage(file);
    if (url) setImageUrl(url);
    else toast.error('Failed to upload image');
    setUploading(false);
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);

    const payload = {
      workspace_id: workspaceId,
      brand_kit_id: brandKitId,
      name: name.trim(),
      description: description.trim() || null,
      product_url: productUrl.trim() || null,
      price: price.trim() || null,
      images: imageUrl ? [imageUrl] : [],
    };

    if (existing) {
      const updated = await updateWorkspaceProduct(existing.id, payload);
      if (updated) {
        toast.success('Product updated');
        onSaved();
        onClose();
      } else {
        toast.error('Failed to update product');
      }
    } else {
      const created = await createWorkspaceProduct(payload);
      if (created) {
        toast.success('Product added');
        onSaved();
        onClose();
      } else {
        toast.error('Failed to create product');
      }
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl p-6 w-[480px] max-w-[90vw] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-[#171717]">
            {existing ? 'Edit Product' : 'Add Product'}
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-[#F3F4F6] rounded-lg transition-all">
            <X className="h-4 w-4 text-[#6B7280]" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-[#6B7280] mb-1.5">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Product name"
              className="w-full px-3 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm text-[#6B7280] mb-1.5">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe this product..."
              rows={3}
              className="w-full px-3 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-[#6B7280] mb-1.5">Product URL</label>
              <input
                value={productUrl}
                onChange={(e) => setProductUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
              />
            </div>
            <div>
              <label className="block text-sm text-[#6B7280] mb-1.5">Price</label>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="$29.99"
                className="w-full px-3 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-[#6B7280] mb-1.5">Reference image</label>
            <div className="relative">
              {uploading && (
                <div className="absolute inset-0 bg-white/80 z-10 flex items-center justify-center rounded-xl">
                  <Loader2 className="h-5 w-5 animate-spin text-[#9CA3AF]" />
                </div>
              )}
              <ImageUploadBox
                label=""
                imageUrl={imageUrl}
                onUpload={handleImageUpload}
                onRemove={() => setImageUrl(null)}
                aspect="aspect-[3/2]"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm text-[#6B7280] hover:text-[#171717] rounded-xl hover:bg-[#F3F4F6] transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!name.trim() || saving}
            className="px-4 py-2.5 text-sm font-medium text-white bg-[#171717] rounded-xl hover:bg-[#2a2a2a] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Voice & Tone Modal ─────────────────────────────────────────
function VoiceToneModal({
  onClose,
  onSave,
  initialData,
}: {
  onClose: () => void;
  onSave: (data: {
    tone_of_voice: string;
    target_audience: string;
    dos: string[];
    donts: string[];
  }) => void;
  initialData: {
    tone_of_voice: string;
    target_audience: string;
    dos: string[];
    donts: string[];
  };
}) {
  const [tone, setTone] = useState(initialData.tone_of_voice);
  const [audience, setAudience] = useState(initialData.target_audience);
  const [dos, setDos] = useState<string[]>(initialData.dos);
  const [donts, setDonts] = useState<string[]>(initialData.donts);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl p-6 w-[520px] max-w-[90vw] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-[#171717]">Edit Voice & Tone</h3>
          <button onClick={onClose} className="p-1 hover:bg-[#F3F4F6] rounded-lg transition-all">
            <X className="h-4 w-4 text-[#6B7280]" />
          </button>
        </div>

        <div className="space-y-5">
          <div>
            <label className="block text-sm text-[#6B7280] mb-1.5">Tone</label>
            <input
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              placeholder="e.g. Bold, playful, Gen-Z"
              className="w-full px-3 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
            />
          </div>

          <div>
            <label className="block text-sm text-[#6B7280] mb-1.5">Target audience</label>
            <input
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="e.g. 18-35, fitness enthusiasts"
              className="w-full px-3 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
            />
          </div>

          <div>
            <label className="block text-sm text-[#6B7280] mb-1.5">Do&apos;s</label>
            <TagList
              items={dos}
              onAdd={(item) => setDos([...dos, item])}
              onRemove={(i) => setDos(dos.filter((_, idx) => idx !== i))}
              placeholder="Add a guideline..."
            />
          </div>

          <div>
            <label className="block text-sm text-[#6B7280] mb-1.5">Don&apos;ts</label>
            <TagList
              items={donts}
              onAdd={(item) => setDonts([...donts, item])}
              onRemove={(i) => setDonts(donts.filter((_, idx) => idx !== i))}
              placeholder="Add a restriction..."
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm text-[#6B7280] hover:text-[#171717] rounded-xl hover:bg-[#F3F4F6] transition-all"
          >
            Cancel
          </button>
          <button
            onClick={() =>
              onSave({ tone_of_voice: tone, target_audience: audience, dos, donts })
            }
            className="px-4 py-2.5 text-sm font-medium text-white bg-[#171717] rounded-xl hover:bg-[#2a2a2a] transition-all"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main content ───────────────────────────────────────────────
function BrandKitContent() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [brandKits, setBrandKits] = useState<BrandKit[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentKitId, setCurrentKitId] = useState<string | null>(null);
  const [showSwitcher, setShowSwitcher] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [uploading, setUploading] = useState<'logo' | 'icon' | null>(null);

  // Characters & Products
  const [characters, setCharacters] = useState<BrandCharacter[]>([]);
  const [products, setProducts] = useState<WorkspaceProduct[]>([]);
  const [showCharacterModal, setShowCharacterModal] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<BrandCharacter | null>(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<WorkspaceProduct | null>(null);
  const [showVoiceToneModal, setShowVoiceToneModal] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    website: '',
    language: 'en-US',
    description: '',
    primary_color: '#000000',
    secondary_color: '#000000',
    accent_color: '#000000',
    font_primary: 'Inter',
    font_secondary: 'Inter',
    tone_of_voice: '',
    logo_url: null as string | null,
    logo_dark_url: null as string | null,
    business_name: '',
    business_type: '' as string,
    business_description: '',
    target_audience: '',
    unique_value_proposition: '',
    taglines: '' as string,
    headlines: '' as string,
    subheadlines: '' as string,
    ctas: '' as string,
    callouts: '' as string,
    price_points: '' as string,
    offers: '' as string,
    // Voice & tone do's/don'ts stored as arrays in brand_names and negative_audience_tones columns
    dos: [] as string[],
    donts: [] as string[],
  });

  const loadBrandKits = useCallback(async () => {
    if (!user || !workspaceId) return;
    setLoading(true);
    try {
      const kits = await getBrandKits(workspaceId);
      setBrandKits(kits);
      if (kits.length > 0 && !currentKitId) {
        selectKit(kits[0]);
      }
    } catch {
      // Table may not exist yet
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, workspaceId]);

  const loadCharacters = useCallback(async () => {
    if (!workspaceId) return;
    const supabase = getSupabaseClient();

    const { data } = await supabase
      .from('influencer_characters')
      .select(`
        id, name, concept, influencer_id,
        influencer_character_images!inner(image_url, is_primary)
      `)
      .eq('workspace_id', workspaceId)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    // Also fetch characters without images
    const { data: allChars } = await supabase
      .from('influencer_characters')
      .select('id, name, concept, influencer_id')
      .eq('workspace_id', workspaceId)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    // Fetch voices for all characters in this workspace
    const { data: voices } = await supabase
      .from('character_voices')
      .select('id, character_id, provider, provider_voice_id')
      .eq('workspace_id', workspaceId)
      .eq('provider', 'minimax');

    const voiceByChar = new Map<string, { id: string; provider_voice_id: string | null }>();
    (voices || []).forEach((v: { id: string; character_id: string; provider_voice_id: string | null }) => {
      voiceByChar.set(v.character_id, { id: v.id, provider_voice_id: v.provider_voice_id });
    });

    const charMap = new Map<string, BrandCharacter>();

    // Add all characters first
    (allChars || []).forEach((c: { id: string; influencer_id: string; name: string; concept: string | null }) => {
      const voice = voiceByChar.get(c.id);
      charMap.set(c.id, {
        id: c.id,
        influencer_id: c.influencer_id,
        name: c.name,
        concept: c.concept,
        primary_image_url: null,
        minimax_voice_id: voice?.provider_voice_id || null,
        voice_id: voice?.id || null,
      });
    });

    // Overlay images
    (data || []).forEach((c: { id: string; influencer_id: string; name: string; concept: string | null; influencer_character_images: { image_url: string; is_primary: boolean | null }[] }) => {
      const primaryImg = c.influencer_character_images?.find((i: { is_primary: boolean | null }) => i.is_primary);
      const anyImg = c.influencer_character_images?.[0];
      const voice = voiceByChar.get(c.id);
      charMap.set(c.id, {
        id: c.id,
        influencer_id: c.influencer_id,
        name: c.name,
        concept: c.concept,
        primary_image_url: primaryImg?.image_url || anyImg?.image_url || null,
        minimax_voice_id: voice?.provider_voice_id || null,
        voice_id: voice?.id || null,
      });
    });

    setCharacters(Array.from(charMap.values()));
  }, [workspaceId]);

  const loadProducts = useCallback(async () => {
    if (!workspaceId) return;
    const data = await getWorkspaceProducts(workspaceId);
    setProducts(data);
  }, [workspaceId]);

  // ─── Brand Research (persistent per-workspace) ─────────────────
  const [research, setResearch] = useState<{
    raw_text: string;
    pain_points: string;
    desires: string;
    objections: string;
    golden_nuggets: string;
    language_notes: string;
    voice_samples: string[]; // up to 5 separate paragraphs
  }>({
    raw_text: '',
    pain_points: '',
    desires: '',
    objections: '',
    golden_nuggets: '',
    language_notes: '',
    voice_samples: ['', '', '', '', ''],
  });
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchSaving, setResearchSaving] = useState(false);
  const [researchDirty, setResearchDirty] = useState(false);

  const loadResearch = useCallback(async () => {
    if (!workspaceId) return;
    setResearchLoading(true);
    try {
      const res = await fetch('/api/workspace/brand-research');
      if (!res.ok) return;
      const data = await res.json();
      const r = data.research ?? {};
      const samples = Array.isArray(r.voice_samples) ? r.voice_samples.slice(0, 5) : [];
      while (samples.length < 5) samples.push('');
      setResearch({
        raw_text: r.raw_text || '',
        pain_points: Array.isArray(r.pain_points) ? r.pain_points.join('\n') : '',
        desires: Array.isArray(r.desires) ? r.desires.join('\n') : '',
        objections: Array.isArray(r.objections) ? r.objections.join('\n') : '',
        golden_nuggets: Array.isArray(r.golden_nuggets) ? r.golden_nuggets.join('\n') : '',
        language_notes: r.language_notes || '',
        voice_samples: samples,
      });
      setResearchDirty(false);
    } catch {
      // Silent — column may not exist yet
    } finally {
      setResearchLoading(false);
    }
  }, [workspaceId]);

  const saveResearch = useCallback(async () => {
    if (!workspaceId) return;
    setResearchSaving(true);
    const payload = {
      raw_text: research.raw_text,
      pain_points: research.pain_points.split('\n').map((s) => s.trim()).filter(Boolean),
      desires: research.desires.split('\n').map((s) => s.trim()).filter(Boolean),
      objections: research.objections.split('\n').map((s) => s.trim()).filter(Boolean),
      golden_nuggets: research.golden_nuggets.split('\n').map((s) => s.trim()).filter(Boolean),
      language_notes: research.language_notes,
      voice_samples: research.voice_samples.map((s) => s.trim()).filter(Boolean),
    };
    try {
      const res = await fetch('/api/workspace/brand-research', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `${res.status}` }));
        toast.error(err.error || 'Failed to save research');
        return;
      }
      toast.success('Brand research saved');
      setResearchDirty(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save research');
    } finally {
      setResearchSaving(false);
    }
  }, [workspaceId, research]);

  const updateResearch = useCallback(
    <K extends keyof typeof research>(field: K, value: typeof research[K]) => {
      setResearch((prev) => ({ ...prev, [field]: value }));
      setResearchDirty(true);
    },
    [],
  );

  const updateVoiceSample = useCallback((index: number, value: string) => {
    setResearch((prev) => {
      const next = [...prev.voice_samples];
      next[index] = value;
      return { ...prev, voice_samples: next };
    });
    setResearchDirty(true);
  }, []);

  useEffect(() => {
    loadBrandKits();
  }, [loadBrandKits]);

  useEffect(() => {
    loadCharacters();
    loadProducts();
    loadResearch();
  }, [loadCharacters, loadProducts, loadResearch]);

  const arrToStr = (arr: string[] | null | undefined) => (arr || []).join(', ');

  const selectKit = (kit: BrandKit) => {
    setCurrentKitId(kit.id);
    setFormData({
      name: kit.name,
      website: '',
      language: 'en-US',
      description: kit.guidelines || '',
      primary_color: kit.primary_color || '#000000',
      secondary_color: kit.secondary_color || '#000000',
      accent_color: kit.accent_color || '#000000',
      font_primary: kit.font_primary || 'Inter',
      font_secondary: kit.font_secondary || 'Inter',
      tone_of_voice: kit.tone_of_voice || '',
      logo_url: kit.logo_url || null,
      logo_dark_url: kit.logo_dark_url || null,
      business_name: kit.business_name || '',
      business_type: kit.business_type || '',
      business_description: kit.business_description || '',
      target_audience: kit.target_audience || '',
      unique_value_proposition: kit.unique_value_proposition || '',
      taglines: arrToStr(kit.taglines),
      headlines: arrToStr(kit.headlines),
      subheadlines: arrToStr(kit.subheadlines),
      ctas: arrToStr(kit.ctas),
      callouts: arrToStr(kit.callouts),
      price_points: arrToStr(kit.price_points),
      offers: arrToStr(kit.offers),
      dos: (kit as BrandKit & { brand_names?: string[] | null }).brand_names || [],
      donts: (kit as BrandKit & { negative_audience_tones?: string[] | null }).negative_audience_tones || [],
    });
    setIsDirty(false);
    setShowSwitcher(false);
  };

  const updateField = <K extends keyof typeof formData>(key: K, value: (typeof formData)[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleCreateNew = async () => {
    if (!user) return;
    setSaving(true);
    const created = await createBrandKit({
      user_id: user.id,
      workspace_id: workspaceId ?? undefined,
      name: 'My Brand',
      primary_color: '#000000',
      secondary_color: '#000000',
      accent_color: '#000000',
      font_primary: 'Inter',
      font_secondary: 'Inter',
      is_default: brandKits.length === 0,
    });
    if (created) {
      setBrandKits((prev) => [created, ...prev]);
      selectKit(created);
      toast.success('Brand kit created');
    } else {
      toast.error('Failed to create brand kit');
    }
    setSaving(false);
  };

  const handleSave = async () => {
    if (!currentKitId || !formData.name.trim()) {
      toast.error('Brand name is required');
      return;
    }
    setSaving(true);
    const strToArr = (s: string) => s ? s.split(',').map((x) => x.trim()).filter(Boolean) : null;
    const updated = await updateBrandKit(currentKitId, {
      name: formData.name,
      primary_color: formData.primary_color,
      secondary_color: formData.secondary_color,
      accent_color: formData.accent_color,
      font_primary: formData.font_primary,
      font_secondary: formData.font_secondary,
      tone_of_voice: formData.tone_of_voice || null,
      guidelines: formData.description || null,
      logo_url: formData.logo_url,
      logo_dark_url: formData.logo_dark_url,
      business_name: formData.business_name || null,
      business_type: formData.business_type || null,
      business_description: formData.business_description || null,
      target_audience: formData.target_audience || null,
      unique_value_proposition: formData.unique_value_proposition || null,
      taglines: strToArr(formData.taglines),
      headlines: strToArr(formData.headlines),
      subheadlines: strToArr(formData.subheadlines),
      ctas: strToArr(formData.ctas),
      callouts: strToArr(formData.callouts),
      price_points: strToArr(formData.price_points),
      offers: strToArr(formData.offers),
      brand_names: formData.dos.length > 0 ? formData.dos : null,
      negative_audience_tones: formData.donts.length > 0 ? formData.donts : null,
    } as Partial<BrandKit>);
    if (updated) {
      setBrandKits((prev) => prev.map((k) => (k.id === updated.id ? updated : k)));
      setIsDirty(false);
      toast.success('Brand kit saved');
    } else {
      toast.error('Failed to save changes');
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this brand kit? This cannot be undone.')) return;
    const success = await deleteBrandKit(id);
    if (success) {
      const remaining = brandKits.filter((k) => k.id !== id);
      setBrandKits(remaining);
      if (currentKitId === id) {
        if (remaining.length > 0) {
          selectKit(remaining[0]);
        } else {
          setCurrentKitId(null);
        }
      }
      toast.success('Brand kit deleted');
    }
  };

  const handleDeleteCharacter = async (charId: string) => {
    if (!confirm('Remove this character from your brand kit?')) return;
    const supabase = getSupabaseClient();
    await supabase.from('influencer_characters').update({ is_active: false }).eq('id', charId);
    setCharacters((prev) => prev.filter((c) => c.id !== charId));
    toast.success('Character removed');
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!confirm('Delete this product?')) return;
    const success = await deleteWorkspaceProduct(productId);
    if (success) {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      toast.success('Product deleted');
    }
  };

  const handleLogoUpload = async (file: File) => {
    setUploading('logo');
    const url = await uploadImage(file);
    if (url) {
      updateField('logo_url', url);
      toast.success('Logo uploaded');
    } else {
      toast.error('Failed to upload logo');
    }
    setUploading(null);
  };

  const handleIconUpload = async (file: File) => {
    setUploading('icon');
    const url = await uploadImage(file);
    if (url) {
      updateField('logo_dark_url', url);
      toast.success('Icon uploaded');
    } else {
      toast.error('Failed to upload icon');
    }
    setUploading(null);
  };

  const currentKit = brandKits.find((k) => k.id === currentKitId);

  if (loading || !workspaceId) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center py-32">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      </AppLayout>
    );
  }

  // ─── Empty state ─────────────────────────────────────────────
  if (brandKits.length === 0 || !currentKit) {
    return (
      <AppLayout>
        <div className="max-w-7xl mx-auto p-4 md:p-8">
          <div className="mb-10">
            <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">Brand Kit</h1>
            <p className="text-[#9CA3AF] text-sm mt-1">
              Define your brand. Your AI agent uses this to stay on-brand.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-16 text-center">
            <div className="w-16 h-16 bg-[#F9FAFB] rounded-2xl flex items-center justify-center mx-auto mb-5">
              <Palette className="h-7 w-7 text-[#9CA3AF]" />
            </div>
            <h3 className="text-lg font-semibold text-[#171717] mb-2">No brand kits yet</h3>
            <p className="text-sm text-[#6B7280] mb-6">
              Create your first brand kit to maintain consistency
            </p>
            <button
              onClick={handleCreateNew}
              disabled={saving}
              className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all inline-flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Create Brand Kit
            </button>
          </div>
        </div>
      </AppLayout>
    );
  }

  // ─── Main form ───────────────────────────────────────────────
  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto p-4 md:p-8">
        {/* Header */}
        <div className="mb-10">
          <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">Brand Kit</h1>
          <p className="text-[#9CA3AF] text-sm mt-1">
            Define your brand. Your AI agent uses this to stay on-brand.
          </p>
        </div>

        {/* Current Brand Bar */}
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#F9FAFB] rounded-xl flex items-center justify-center overflow-hidden">
              {formData.logo_url ? (
                <img src={formData.logo_url} alt="" loading="lazy" className="w-full h-full object-contain" />
              ) : (
                <Palette className="h-5 w-5 text-[#9CA3AF]" />
              )}
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] font-medium uppercase tracking-wider">
                Current Brand
              </p>
              <p className="text-sm font-semibold text-[#171717]">
                {currentKit.name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                onClick={() => setShowSwitcher(!showSwitcher)}
                className="px-4 py-2 text-sm text-[#6B7280] hover:text-[#171717] hover:bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl transition-all flex items-center gap-2"
              >
                Switch Brand
                <ArrowLeftRight className="h-3.5 w-3.5" />
              </button>
              {showSwitcher && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowSwitcher(false)} />
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl shadow-lg z-20 py-2 max-h-64 overflow-y-auto">
                    {brandKits.map((kit) => (
                      <button
                        key={kit.id}
                        onClick={() => selectKit(kit)}
                        className={`w-full text-left px-4 py-3 text-sm hover:bg-[#F9FAFB] transition-all flex items-center justify-between ${
                          kit.id === currentKitId
                            ? 'text-[#171717] font-medium bg-[#F9FAFB]'
                            : 'text-[#6B7280]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full border border-[rgba(34,42,53,0.06)]"
                            style={{ backgroundColor: kit.primary_color }}
                          />
                          {kit.name}
                        </span>
                        {kit.is_default && (
                          <span className="text-xs text-[#9CA3AF]">Default</span>
                        )}
                      </button>
                    ))}
                    <div className="border-t border-[rgba(34,42,53,0.06)] mt-1 pt-1">
                      <button
                        onClick={handleCreateNew}
                        disabled={saving}
                        className="w-full text-left px-4 py-3 text-sm text-[#6B7280] hover:text-[#171717] hover:bg-[#F9FAFB] transition-all flex items-center gap-2"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        New Brand Kit
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
            <button
              onClick={handleSave}
              disabled={!isDirty || saving}
              className="px-4 py-2 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Save Changes
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* ─── Identity (Logo + Name + Tagline) ──────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-5">
            <Type className="h-4 w-4 text-[#9CA3AF]" />
            <h2 className="text-base font-semibold text-[#171717]">Identity</h2>
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <div className="flex items-start gap-5">
              <div className="w-20 h-20 relative flex-shrink-0">
                {uploading === 'logo' && (
                  <div className="absolute inset-0 bg-white/80 z-10 flex items-center justify-center rounded-xl">
                    <Loader2 className="h-5 w-5 animate-spin text-[#9CA3AF]" />
                  </div>
                )}
                <ImageUploadBox
                  label=""
                  imageUrl={formData.logo_url}
                  onUpload={handleLogoUpload}
                  onRemove={() => updateField('logo_url', null)}
                  aspect="aspect-square"
                />
              </div>
              <div className="flex-1 space-y-3">
                <input
                  value={formData.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="Brand name"
                  className="w-full text-lg font-semibold text-[#171717] placeholder:text-[#9CA3AF] bg-transparent focus:outline-none border-b border-transparent hover:border-[rgba(34,42,53,0.06)] focus:border-[#171717] transition-all pb-1"
                />
                <input
                  value={formData.taglines}
                  onChange={(e) => updateField('taglines', e.target.value)}
                  placeholder="Tagline"
                  className="w-full text-sm text-[#6B7280] placeholder:text-[#9CA3AF] bg-transparent focus:outline-none border-b border-transparent hover:border-[rgba(34,42,53,0.06)] focus:border-[#171717] transition-all pb-1"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ─── Brand Font ────────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-5">
            <Type className="h-4 w-4 text-[#9CA3AF]" />
            <h2 className="text-base font-semibold text-[#171717]">Brand Font</h2>
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Primary Font</label>
                <Select
                  value={formData.font_primary}
                  onValueChange={(v) => updateField('font_primary', v)}
                >
                  <SelectTrigger className="h-[46px] rounded-xl border-[rgba(34,42,53,0.06)] bg-white text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DEFAULT_FONTS.map((font) => (
                      <SelectItem key={font} value={font}>
                        {font}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Secondary Font</label>
                <Select
                  value={formData.font_secondary}
                  onValueChange={(v) => updateField('font_secondary', v)}
                >
                  <SelectTrigger className="h-[46px] rounded-xl border-[rgba(34,42,53,0.06)] bg-white text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DEFAULT_FONTS.map((font) => (
                      <SelectItem key={font} value={font}>
                        {font}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Colors ────────────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-5">
            <Palette className="h-4 w-4 text-[#9CA3AF]" />
            <h2 className="text-base font-semibold text-[#171717]">Colors</h2>
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <div className="flex flex-wrap gap-6">
              <ColorRow
                label="Primary"
                value={formData.primary_color}
                onChange={(v) => updateField('primary_color', v)}
              />
              <ColorRow
                label="Secondary"
                value={formData.secondary_color}
                onChange={(v) => updateField('secondary_color', v)}
              />
              <ColorRow
                label="Accent"
                value={formData.accent_color}
                onChange={(v) => updateField('accent_color', v)}
              />
            </div>
          </div>
        </section>

        {/* ─── Voice & Tone ──────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-5">
            <MessageSquare className="h-4 w-4 text-[#9CA3AF]" />
            <h2 className="text-base font-semibold text-[#171717]">Voice & Tone</h2>
            <button
              onClick={() => setShowVoiceToneModal(true)}
              className="ml-1 p-1 hover:bg-[#F3F4F6] rounded-lg transition-all"
            >
              <Pencil className="h-3.5 w-3.5 text-[#9CA3AF]" />
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            {formData.tone_of_voice || formData.target_audience || formData.dos.length > 0 || formData.donts.length > 0 ? (
              <div className="space-y-4">
                {formData.tone_of_voice && (
                  <div>
                    <p className="text-xs text-[#9CA3AF] font-medium uppercase tracking-wider mb-1">Tone</p>
                    <p className="text-sm text-[#171717]">{formData.tone_of_voice}</p>
                  </div>
                )}
                {formData.target_audience && (
                  <div>
                    <p className="text-xs text-[#9CA3AF] font-medium uppercase tracking-wider mb-1">Target Audience</p>
                    <p className="text-sm text-[#171717]">{formData.target_audience}</p>
                  </div>
                )}
                {formData.dos.length > 0 && (
                  <div>
                    <p className="text-xs text-[#9CA3AF] font-medium uppercase tracking-wider mb-1.5">Do&apos;s</p>
                    <div className="flex flex-wrap gap-2">
                      {formData.dos.map((d, i) => (
                        <span key={i} className="px-3 py-1 bg-green-50 text-green-700 text-sm rounded-lg">{d}</span>
                      ))}
                    </div>
                  </div>
                )}
                {formData.donts.length > 0 && (
                  <div>
                    <p className="text-xs text-[#9CA3AF] font-medium uppercase tracking-wider mb-1.5">Don&apos;ts</p>
                    <div className="flex flex-wrap gap-2">
                      {formData.donts.map((d, i) => (
                        <span key={i} className="px-3 py-1 bg-red-50 text-red-700 text-sm rounded-lg">{d}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => setShowVoiceToneModal(true)}
                className="text-sm text-[#9CA3AF] hover:text-[#6B7280] transition-colors"
              >
                No voice guidelines set — click edit to define your brand&apos;s tone
              </button>
            )}
          </div>
        </section>

        {/* ─── Characters ────────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-5">
            <Users className="h-4 w-4 text-[#9CA3AF]" />
            <h2 className="text-base font-semibold text-[#171717]">Characters</h2>
          </div>

          <div className="flex flex-wrap gap-4">
            {characters.map((char) => (
              <div
                key={char.id}
                className="relative w-32 bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden group cursor-pointer"
                onClick={() => {
                  setEditingCharacter(char);
                  setShowCharacterModal(true);
                }}
              >
                <div className="aspect-square bg-[#F9FAFB] flex items-center justify-center overflow-hidden">
                  {char.primary_image_url ? (
                    <img src={char.primary_image_url} alt={char.name} loading="lazy" className="w-full h-full object-cover" />
                  ) : (
                    <Users className="h-8 w-8 text-[#D1D5DB]" />
                  )}
                </div>
                <div className="p-2.5">
                  <p className="text-xs font-medium text-[#171717] truncate">{char.name}</p>
                  {char.minimax_voice_id ? (
                    <p className="text-[10px] text-[#9CA3AF] truncate mt-0.5 flex items-center gap-0.5">
                      <Mic className="h-2.5 w-2.5 inline shrink-0" />
                      {char.minimax_voice_id}
                    </p>
                  ) : char.concept ? (
                    <p className="text-[10px] text-[#9CA3AF] truncate mt-0.5">{char.concept}</p>
                  ) : null}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteCharacter(char.id);
                  }}
                  className="absolute top-1.5 right-1.5 p-1 bg-white/90 hover:bg-white rounded-lg opacity-0 group-hover:opacity-100 transition-all border border-[rgba(34,42,53,0.06)]"
                >
                  <X className="h-3 w-3 text-[#6B7280]" />
                </button>
              </div>
            ))}

            {/* Add Character card */}
            <button
              onClick={() => {
                setEditingCharacter(null);
                setShowCharacterModal(true);
              }}
              className="w-32 aspect-[3/4] bg-white rounded-2xl border border-dashed border-[rgba(34,42,53,0.12)] flex flex-col items-center justify-center hover:border-[#ABABAB] hover:bg-[#F9FAFB] transition-all"
            >
              <Plus className="h-6 w-6 text-[#D1D5DB]" />
            </button>
          </div>
        </section>

        {/* ─── Products ──────────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-5">
            <ShoppingBag className="h-4 w-4 text-[#9CA3AF]" />
            <h2 className="text-base font-semibold text-[#171717]">Products</h2>
          </div>

          <div className="flex flex-wrap gap-4">
            {products.map((product) => (
              <div
                key={product.id}
                className="relative w-32 bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden group cursor-pointer"
                onClick={() => {
                  setEditingProduct(product);
                  setShowProductModal(true);
                }}
              >
                <div className="aspect-square bg-[#F9FAFB] flex items-center justify-center overflow-hidden">
                  {product.images?.[0] ? (
                    <img src={product.images[0]} alt={product.name} loading="lazy" className="w-full h-full object-cover" />
                  ) : (
                    <ShoppingBag className="h-8 w-8 text-[#D1D5DB]" />
                  )}
                </div>
                <div className="p-2.5">
                  <p className="text-xs font-medium text-[#171717] truncate">{product.name}</p>
                  {product.price && (
                    <p className="text-[10px] text-[#9CA3AF] mt-0.5">{product.price}</p>
                  )}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteProduct(product.id);
                  }}
                  className="absolute top-1.5 right-1.5 p-1 bg-white/90 hover:bg-white rounded-lg opacity-0 group-hover:opacity-100 transition-all border border-[rgba(34,42,53,0.06)]"
                >
                  <X className="h-3 w-3 text-[#6B7280]" />
                </button>
              </div>
            ))}

            {/* Add Product card */}
            <button
              onClick={() => {
                setEditingProduct(null);
                setShowProductModal(true);
              }}
              className="w-32 aspect-[3/4] bg-white rounded-2xl border border-dashed border-[rgba(34,42,53,0.12)] flex flex-col items-center justify-center hover:border-[#ABABAB] hover:bg-[#F9FAFB] transition-all"
            >
              <Plus className="h-6 w-6 text-[#D1D5DB]" />
            </button>
          </div>
        </section>

        {/* ─── Business Info ──────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-5">
            <Building2 className="h-4 w-4 text-[#9CA3AF]" />
            <h2 className="text-base font-semibold text-[#171717]">Business Info</h2>
          </div>
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Business Name</label>
                <input
                  value={formData.business_name}
                  onChange={(e) => updateField('business_name', e.target.value)}
                  placeholder="Acme Inc."
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                />
              </div>
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Business Type</label>
                <Select
                  value={formData.business_type || 'product'}
                  onValueChange={(v) => updateField('business_type', v)}
                >
                  <SelectTrigger className="h-[46px] rounded-xl border-[rgba(34,42,53,0.06)] bg-white text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="product">Product</SelectItem>
                    <SelectItem value="service">Service</SelectItem>
                    <SelectItem value="saas">SaaS</SelectItem>
                    <SelectItem value="ecommerce">E-commerce</SelectItem>
                    <SelectItem value="agency">Agency</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="block text-sm text-[#6B7280] mb-2">Business Description</label>
              <textarea
                value={formData.business_description}
                onChange={(e) => updateField('business_description', e.target.value)}
                placeholder="What does your business do?"
                rows={3}
                className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Target Audience</label>
                <textarea
                  value={formData.target_audience}
                  onChange={(e) => updateField('target_audience', e.target.value)}
                  placeholder="Who are your ideal customers?"
                  rows={2}
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-none"
                />
              </div>
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Unique Value Proposition</label>
                <textarea
                  value={formData.unique_value_proposition}
                  onChange={(e) => updateField('unique_value_proposition', e.target.value)}
                  placeholder="What makes you different?"
                  rows={2}
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ─── Marketing Copy ────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-5">
            <Megaphone className="h-4 w-4 text-[#9CA3AF]" />
            <h2 className="text-base font-semibold text-[#171717]">Marketing Copy</h2>
            <span className="text-xs text-[#9CA3AF]">(comma-separated)</span>
          </div>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Headlines</label>
                <input
                  value={formData.headlines}
                  onChange={(e) => updateField('headlines', e.target.value)}
                  placeholder="Transform Your Business Today"
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                />
              </div>
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Subheadlines</label>
                <input
                  value={formData.subheadlines}
                  onChange={(e) => updateField('subheadlines', e.target.value)}
                  placeholder="The #1 solution for..."
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">CTAs (Call to Action)</label>
                <input
                  value={formData.ctas}
                  onChange={(e) => updateField('ctas', e.target.value)}
                  placeholder="Shop Now, Get Started Free"
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                />
              </div>
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Callouts</label>
                <input
                  value={formData.callouts}
                  onChange={(e) => updateField('callouts', e.target.value)}
                  placeholder="Free Shipping, 30-Day Guarantee"
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Price Points</label>
                <input
                  value={formData.price_points}
                  onChange={(e) => updateField('price_points', e.target.value)}
                  placeholder="$29/mo, $99/yr"
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                />
              </div>
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">Offers</label>
                <input
                  value={formData.offers}
                  onChange={(e) => updateField('offers', e.target.value)}
                  placeholder="50% off first month, Free trial"
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ─── Brand Research ─────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-5">
            <Target className="h-4 w-4 text-[#9CA3AF]" />
            <h2 className="text-base font-semibold text-[#171717]">Brand Research</h2>
            <span className="text-xs text-[#9CA3AF]">
              — used by the AI scriptwriter to ground ads in real language
            </span>
            {researchLoading && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9CA3AF]" />
            )}
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-sm text-[#6B7280] mb-2">
                Raw research dump
                <span className="text-xs text-[#9CA3AF] ml-2">
                  (paste anything: review mining, interview notes, Reddit threads, transcripts)
                </span>
              </label>
              <textarea
                value={research.raw_text}
                onChange={(e) => updateResearch('raw_text', e.target.value)}
                placeholder="Paste raw research here — the scriptwriter LLM will mine it for angles…"
                rows={6}
                className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-y font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">
                  Pain points
                  <span className="text-xs text-[#9CA3AF] ml-2">(one per line)</span>
                </label>
                <textarea
                  value={research.pain_points}
                  onChange={(e) => updateResearch('pain_points', e.target.value)}
                  placeholder={"Wakes up at 3am anxious\nCan't focus past 2pm\n…"}
                  rows={5}
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-y"
                />
              </div>
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">
                  Desires
                  <span className="text-xs text-[#9CA3AF] ml-2">(one per line)</span>
                </label>
                <textarea
                  value={research.desires}
                  onChange={(e) => updateResearch('desires', e.target.value)}
                  placeholder={"Sleep through the night\nFeel sharp at work\n…"}
                  rows={5}
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-y"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">
                  Objections
                  <span className="text-xs text-[#9CA3AF] ml-2">
                    (one per line — the scriptwriter will address these)
                  </span>
                </label>
                <textarea
                  value={research.objections}
                  onChange={(e) => updateResearch('objections', e.target.value)}
                  placeholder={"Tried melatonin, didn't work\nToo expensive\nWorried about side effects"}
                  rows={5}
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-y"
                />
              </div>
              <div>
                <label className="block text-sm text-[#6B7280] mb-2">
                  Golden nuggets
                  <span className="text-xs text-[#9CA3AF] ml-2">
                    (verbatim quotes from real customers)
                  </span>
                </label>
                <textarea
                  value={research.golden_nuggets}
                  onChange={(e) => updateResearch('golden_nuggets', e.target.value)}
                  placeholder={'"I cried the first time it actually worked"\n"I stopped needing my 3pm coffee"'}
                  rows={5}
                  className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-y"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-[#6B7280] mb-2">
                Language notes
                <span className="text-xs text-[#9CA3AF] ml-2">
                  (tone, expressions, banned words, slang your audience uses)
                </span>
              </label>
              <textarea
                value={research.language_notes}
                onChange={(e) => updateResearch('language_notes', e.target.value)}
                placeholder={"Audience says \"bloated\" not \"digestive issues\". Avoid \"game-changer\", \"literally\". Gen-Z humor OK."}
                rows={3}
                className="w-full px-4 py-3 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-y"
              />
            </div>

            <div className="pt-3 border-t border-[rgba(34,42,53,0.06)]">
              <label className="block text-sm font-medium text-[#171717] mb-1">
                Voice Samples
                <span className="text-xs text-[#9CA3AF] ml-2 font-normal">
                  (up to 5 — the canonical tone for the AI to mimic)
                </span>
              </label>
              <p className="text-xs text-[#6B7280] mb-3 leading-relaxed">
                Paste 1–5 paragraphs of <strong>winning ad copy</strong> or <strong>real customer testimonials</strong> in the voice you want.
                These override generic tone cues and become the highest-authority imitation target for the Router. Leave blank to use
                rule-based defaults.
              </p>
              <div className="space-y-2">
                {research.voice_samples.map((sample, i) => (
                  <div key={i} className="flex gap-2">
                    <span className="shrink-0 w-6 h-9 flex items-center justify-center text-xs text-[#9CA3AF] font-mono">
                      {i + 1}
                    </span>
                    <textarea
                      value={sample}
                      onChange={(e) => updateVoiceSample(i, e.target.value)}
                      placeholder={
                        i === 0
                          ? '"okay so i finally found a tumbler that does not spill in my gym bag and i need to tell you about it…"'
                          : 'Paste another sample (optional)'
                      }
                      rows={3}
                      className="flex-1 px-3 py-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-lg text-sm text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all resize-y leading-relaxed"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              {researchDirty && (
                <span className="text-xs text-[#9CA3AF]">Unsaved changes</span>
              )}
              <button
                onClick={saveResearch}
                disabled={researchSaving || !researchDirty}
                className="px-4 py-2 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all inline-flex items-center gap-2 disabled:opacity-50"
              >
                {researchSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Research
              </button>
            </div>
          </div>
        </section>

        {/* ─── Danger Zone ───────────────────────────────────── */}
        <section className="pt-6 border-t border-[rgba(34,42,53,0.06)]">
          <button
            onClick={() => handleDelete(currentKit.id)}
            className="px-4 py-2 text-sm text-red-500 hover:text-red-700 hover:bg-red-50 border border-red-200 rounded-xl transition-all flex items-center gap-2"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Brand Kit
          </button>
        </section>
      </div>

      {/* Modals */}
      {showCharacterModal && workspaceId && (
        <CharacterModal
          onClose={() => {
            setShowCharacterModal(false);
            setEditingCharacter(null);
          }}
          onSaved={loadCharacters}
          workspaceId={workspaceId}
          existing={editingCharacter}
        />
      )}

      {showProductModal && workspaceId && (
        <ProductModal
          onClose={() => {
            setShowProductModal(false);
            setEditingProduct(null);
          }}
          onSaved={loadProducts}
          workspaceId={workspaceId}
          brandKitId={currentKitId}
          existing={editingProduct}
        />
      )}

      {showVoiceToneModal && (
        <VoiceToneModal
          onClose={() => setShowVoiceToneModal(false)}
          initialData={{
            tone_of_voice: formData.tone_of_voice,
            target_audience: formData.target_audience,
            dos: formData.dos,
            donts: formData.donts,
          }}
          onSave={(data) => {
            setFormData((prev) => ({
              ...prev,
              tone_of_voice: data.tone_of_voice,
              target_audience: data.target_audience,
              dos: data.dos,
              donts: data.donts,
            }));
            setIsDirty(true);
            setShowVoiceToneModal(false);
          }}
        />
      )}
    </AppLayout>
  );
}

export default function BrandKitPage() {
  return (
    <AuthGuard>
      <BrandKitContent />
    </AuthGuard>
  );
}
