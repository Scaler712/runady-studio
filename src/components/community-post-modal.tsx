'use client';

import { useState } from 'react';
import { X, Globe } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import { createCommunityPost } from '@/lib/supabase/community';

// ─── Types ───────────────────────────────────────────────────
interface CommunityPostModalProps {
  isOpen: boolean;
  onClose: () => void;
  mediaUrl: string;
  thumbnailUrl?: string;
  mediaType: 'video' | 'image';
  generationId?: string;
  prompt?: string;
  model?: string;
}

const CATEGORIES = [
  { value: 'ugc', label: 'UGC' },
  { value: 'product-ad', label: 'Product Ad' },
  { value: 'tutorial', label: 'Tutorial' },
  { value: 'lifestyle', label: 'Lifestyle' },
  { value: 'other', label: 'Other' },
];

// ─── Component ───────────────────────────────────────────────
export function CommunityPostModal({
  isOpen,
  onClose,
  mediaUrl,
  thumbnailUrl,
  mediaType,
  generationId,
}: CommunityPostModalProps) {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('ugc');
  const [tagsRaw, setTagsRaw] = useState('');
  const [showAuthor, setShowAuthor] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const authorName = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Anonymous';

  const handleSubmit = async () => {
    if (!user?.id || !workspaceId) return;
    setSubmitting(true);

    const tags = tagsRaw
      .split(/[,\s]+/)
      .map((t) => t.replace(/^#/, '').trim())
      .filter(Boolean);

    const result = await createCommunityPost({
      user_id: user.id,
      workspace_id: workspaceId,
      generation_id: generationId || '',
      title: title || undefined,
      description: description || undefined,
      media_url: mediaUrl,
      thumbnail_url: thumbnailUrl,
      media_type: mediaType,
      show_prompt: false,
      show_model: false,
      tags: tags.length > 0 ? tags : undefined,
      category,
      author_name: showAuthor ? authorName : 'Anonymous',
      show_author: showAuthor,
    });

    setSubmitting(false);

    if (result) {
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="bg-white rounded-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[rgba(34,42,53,0.06)]">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#6B7280]" />
            <h2 className="text-[15px] font-semibold text-[#171717]">Share to Community</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-[#F3F4F6] transition-colors"
          >
            <X className="w-4 h-4 text-[#6B7280]" />
          </button>
        </div>

        {success ? (
          <div className="p-10 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-3">
              <Globe className="w-6 h-6 text-emerald-500" />
            </div>
            <p className="text-[15px] font-medium text-[#171717]">Posted to Community!</p>
            <p className="text-[13px] text-[#9CA3AF] mt-1">Your creation is now visible to everyone.</p>
          </div>
        ) : (
          <>
            <div className="p-5 space-y-4">
              {/* Preview */}
              <div className="flex gap-3">
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#F3F4F6] flex-shrink-0">
                  {thumbnailUrl || (mediaType === 'image' && mediaUrl) ? (
                    <img
                      src={thumbnailUrl || mediaUrl}
                      alt=""
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Globe className="w-5 h-5 text-[#D1D5DB]" />
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  {/* Title */}
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Give your creation a title"
                    className="w-full text-[14px] text-[#171717] placeholder:text-[#D1D5DB] outline-none bg-transparent font-medium"
                  />
                  {/* Description */}
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Add a description (optional)"
                    rows={2}
                    className="w-full text-[13px] text-[#6B7280] placeholder:text-[#D1D5DB] outline-none bg-transparent resize-none"
                  />
                </div>
              </div>

              {/* Category */}
              <div>
                <span className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">Category</span>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.value}
                      onClick={() => setCategory(cat.value)}
                      className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                        category === cat.value
                          ? 'bg-[#171717] text-white'
                          : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tags */}
              <div>
                <span className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">Tags</span>
                <input
                  type="text"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="marketing, ugc, product"
                  className="w-full mt-1.5 px-3 py-2 rounded-lg bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] text-[13px] text-[#171717] placeholder:text-[#D1D5DB] outline-none"
                />
              </div>

              {/* Author */}
              <div className="space-y-2">
                <span className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">Display as</span>
                <div className="flex gap-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={showAuthor}
                      onChange={() => setShowAuthor(true)}
                      className="text-[#171717] focus:ring-[#171717]"
                    />
                    <span className="text-[13px] text-[#374151]">{authorName}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={!showAuthor}
                      onChange={() => setShowAuthor(false)}
                      className="text-[#171717] focus:ring-[#171717]"
                    />
                    <span className="text-[13px] text-[#374151]">Anonymous</span>
                  </label>
                </div>
              </div>

              {/* Disclaimer */}
              <p className="text-[11px] text-[#9CA3AF]">
                By posting, you confirm this is your original AI-generated content.
              </p>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-2 p-5 border-t border-[rgba(34,42,53,0.06)]">
              <button
                onClick={onClose}
                className="rounded-full px-4 py-2 text-[13px] font-medium bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="rounded-full px-4 py-2 text-[13px] font-medium bg-[#171717] text-white hover:bg-[#171717]/90 transition-colors disabled:opacity-50"
              >
                {submitting ? 'Posting...' : 'Share'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
