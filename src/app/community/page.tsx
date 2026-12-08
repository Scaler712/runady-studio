'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Globe, Heart, Bookmark, Flag, Eye, Play,
  X, Video, Image,
} from 'lucide-react';
import { AppLayout } from '@/components/app-layout';
import { AuthGuard } from '@/components/auth-guard';
import { useAuth } from '@/hooks/useAuth';
import {
  getCommunityPosts,
  getMyPosts,
  toggleLike,
  toggleSave,
  reportPost,
  getUserLikes,
  getUserSaves,
  deleteCommunityPost,
  type CommunityPost,
} from '@/lib/supabase/community';

// ─── Constants ───────────────────────────────────────────────
const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'ugc', label: 'UGC' },
  { value: 'product-ad', label: 'Product Ads' },
  { value: 'tutorial', label: 'Tutorials' },
  { value: 'lifestyle', label: 'Lifestyle' },
  { value: 'other', label: 'Other' },
];

// ─── Post Detail Modal ──────────────────────────────────────
function PostDetailModal({
  post,
  isLiked,
  isSaved,
  isOwn,
  onClose,
  onLike,
  onSave,
  onReport,
  onDelete,
}: {
  post: CommunityPost;
  isLiked: boolean;
  isSaved: boolean;
  isOwn: boolean;
  onClose: () => void;
  onLike: () => void;
  onSave: () => void;
  onReport: (reason: string) => void;
  onDelete: () => void;
}) {
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-white rounded-2xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Media */}
        <div className="relative bg-black rounded-t-2xl">
          {post.media_type === 'video' ? (
            <video
              src={post.media_url}
              controls
              className="w-full max-h-[50vh] object-contain"
            />
          ) : (
            <img
              src={post.media_url}
              alt={post.title || ''}
              loading="lazy"
              className="w-full max-h-[50vh] object-contain"
            />
          )}
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Info */}
        <div className="p-5">
          {post.title && (
            <h2 className="text-[15px] font-semibold text-[#171717] mb-1">{post.title}</h2>
          )}
          {post.show_author && post.author_name && (
            <p className="text-[12px] text-[#9CA3AF] mb-3">by {post.author_name}</p>
          )}
          {post.description && (
            <p className="text-[13px] text-[#6B7280] mb-4">{post.description}</p>
          )}

          {/* Shared metadata */}
          {(post.show_prompt && post.prompt) && (
            <div className="mb-3">
              <span className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">Prompt</span>
              <p className="text-[12px] text-[#374151] mt-1 bg-[#F9FAFB] rounded-lg px-3 py-2">{post.prompt}</p>
            </div>
          )}
          {(post.show_model && post.model) && (
            <div className="mb-3">
              <span className="text-[10px] font-medium text-[#9CA3AF] uppercase tracking-widest">Model</span>
              <p className="text-[12px] text-[#374151] mt-1">{post.model}</p>
            </div>
          )}

          {/* Tags */}
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-4">
              {post.tags.map((tag) => (
                <span key={tag} className="text-[11px] text-[#6B7280] bg-[#F3F4F6] rounded-full px-2 py-0.5">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Report form */}
          {showReport && (
            <div className="mb-4 p-3 rounded-lg bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)]">
              <span className="text-[11px] font-medium text-[#6B7280]">Why are you reporting this?</span>
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe the issue..."
                rows={2}
                className="w-full mt-1.5 px-3 py-2 rounded-lg bg-white border border-[rgba(34,42,53,0.06)] text-[13px] text-[#171717] placeholder:text-[#D1D5DB] outline-none resize-none"
              />
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => setShowReport(false)}
                  className="text-[12px] text-[#6B7280] hover:text-[#171717] transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (reportReason.trim()) {
                      onReport(reportReason.trim());
                      setShowReport(false);
                      setReportReason('');
                    }
                  }}
                  disabled={!reportReason.trim()}
                  className="text-[12px] font-medium text-red-500 hover:text-red-600 transition-colors disabled:opacity-40"
                >
                  Submit Report
                </button>
              </div>
            </div>
          )}

          {/* Delete confirmation */}
          {confirmDelete && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100">
              <p className="text-[13px] text-red-600 mb-2">Are you sure you want to delete this post?</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="text-[12px] text-[#6B7280] hover:text-[#171717] transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={onDelete}
                  className="text-[12px] font-medium text-red-500 hover:text-red-600 transition-colors"
                >
                  Yes, delete
                </button>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 pt-3 border-t border-[rgba(34,42,53,0.06)]">
            <button
              onClick={onLike}
              className={`flex items-center gap-1.5 text-[12px] font-medium transition-colors ${
                isLiked ? 'text-red-500' : 'text-[#9CA3AF] hover:text-red-500'
              }`}
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
              {post.like_count}
            </button>
            <button
              onClick={onSave}
              className={`flex items-center gap-1.5 text-[12px] font-medium transition-colors ${
                isSaved ? 'text-[#171717]' : 'text-[#9CA3AF] hover:text-[#171717]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              Save
            </button>
            <span className="flex items-center gap-1 text-[12px] text-[#9CA3AF]">
              <Eye className="w-3.5 h-3.5" />
              {post.view_count}
            </span>
            <div className="flex-1" />
            {isOwn ? (
              <button
                onClick={() => setConfirmDelete(true)}
                className="text-[12px] text-red-400 hover:text-red-500 font-medium transition-colors"
              >
                Delete
              </button>
            ) : (
              <button
                onClick={() => setShowReport(true)}
                className="flex items-center gap-1 text-[12px] text-[#D1D5DB] hover:text-red-400 transition-colors"
              >
                <Flag className="w-3 h-3" />
                Report
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────
export default function CommunityPage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [category, setCategory] = useState('all');
  const [showMyPosts, setShowMyPosts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<CommunityPost | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      if (showMyPosts && user?.id) {
        const data = await getMyPosts(user.id);
        setPosts(data);
      } else {
        const data = await getCommunityPosts({ category });
        setPosts(data);
      }
    } catch (err) {
      console.error('Error fetching community posts:', err);
    } finally {
      setLoading(false);
    }
  }, [category, showMyPosts, user?.id]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  // Fetch user's likes and saves
  useEffect(() => {
    if (!user?.id) return;
    const fetchInteractions = async () => {
      const [likes, saves] = await Promise.all([
        getUserLikes(user.id),
        getUserSaves(user.id),
      ]);
      setLikedIds(likes);
      setSavedIds(saves);
    };
    fetchInteractions();
  }, [user?.id]);

  const handleLike = async (postId: string) => {
    if (!user?.id) return;
    const liked = await toggleLike(user.id, postId);
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (liked) next.add(postId);
      else next.delete(postId);
      return next;
    });
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, like_count: p.like_count + (liked ? 1 : -1) }
          : p
      )
    );
  };

  const handleSave = async (postId: string) => {
    if (!user?.id) return;
    const saved = await toggleSave(user.id, postId);
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (saved) next.add(postId);
      else next.delete(postId);
      return next;
    });
  };

  const handleReport = async (postId: string, reason: string) => {
    if (!user?.id) return;
    await reportPost(user.id, postId, reason);
    setSelectedPost(null);
  };

  const handleDelete = async (postId: string) => {
    const success = await deleteCommunityPost(postId);
    if (success) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setSelectedPost(null);
    }
  };

  return (
    <AuthGuard>
      <AppLayout>
        <div className="max-w-7xl mx-auto p-4 md:p-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-xl font-semibold text-[#171717]">Community</h1>
              <p className="text-[13px] text-[#9CA3AF] mt-0.5">Get inspired by what others are creating</p>
            </div>
            <button
              onClick={() => setShowMyPosts(!showMyPosts)}
              className={`rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
                showMyPosts
                  ? 'bg-[#171717] text-white'
                  : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
              }`}
            >
              {showMyPosts ? 'All Posts' : 'My Posts'}
            </button>
          </div>

          {/* Category filters */}
          {!showMyPosts && (
            <div className="flex flex-wrap gap-2 mb-6">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  onClick={() => setCategory(cat.value)}
                  className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                    category === cat.value
                      ? 'bg-[#171717] text-white'
                      : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}

          {/* Grid */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-[4/5] rounded-xl bg-[#F3F4F6]" />
                  <div className="mt-2 h-2.5 bg-[#F3F4F6] rounded w-3/4" />
                  <div className="mt-1 h-2 bg-[#F3F4F6] rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-12 h-12 rounded-full bg-[#F3F4F6] flex items-center justify-center mb-4">
                <Globe className="w-6 h-6 text-[#9CA3AF]" />
              </div>
              <h3 className="text-[15px] font-medium text-[#171717] mb-1">
                {showMyPosts ? 'No posts yet' : 'No community posts yet'}
              </h3>
              <p className="text-[13px] text-[#6B7280]">
                {showMyPosts
                  ? 'Share your creations with the community after generating content.'
                  : 'Be the first to share your creation with the community.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {posts.map((post) => (
                <button
                  key={post.id}
                  onClick={() => setSelectedPost(post)}
                  className="group text-left"
                >
                  <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)]">
                    {post.thumbnail_url || post.media_url ? (
                      <img
                        src={post.thumbnail_url ?? post.media_url}
                        alt={post.title || ''}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        {post.media_type === 'video' ? (
                          <Video className="w-6 h-6 text-[#D1D5DB]" />
                        ) : (
                          <Image className="w-6 h-6 text-[#D1D5DB]" />
                        )}
                      </div>
                    )}
                    {/* Type badge */}
                    {post.media_type === 'video' && (
                      <div className="absolute top-2 left-2 w-5 h-5 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                        <Play className="w-2.5 h-2.5 text-white fill-white" />
                      </div>
                    )}
                    {/* Hover overlay */}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                  </div>
                  <div className="mt-1.5 px-0.5">
                    {post.title && (
                      <p className="text-[12px] font-medium text-[#171717] truncate">{post.title}</p>
                    )}
                    <div className="flex items-center gap-2 mt-0.5">
                      {post.show_author && post.author_name && (
                        <span className="text-[11px] text-[#9CA3AF] truncate">
                          {post.author_name}
                        </span>
                      )}
                      <span className="flex items-center gap-0.5 text-[11px] text-[#9CA3AF]">
                        <Heart className={`w-3 h-3 ${likedIds.has(post.id) ? 'fill-red-500 text-red-500' : ''}`} />
                        {post.like_count}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Detail Modal */}
        {selectedPost && (
          <PostDetailModal
            post={selectedPost}
            isLiked={likedIds.has(selectedPost.id)}
            isSaved={savedIds.has(selectedPost.id)}
            isOwn={selectedPost.user_id === user?.id}
            onClose={() => setSelectedPost(null)}
            onLike={() => handleLike(selectedPost.id)}
            onSave={() => handleSave(selectedPost.id)}
            onReport={(reason: string) => handleReport(selectedPost.id, reason)}
            onDelete={() => handleDelete(selectedPost.id)}
          />
        )}
      </AppLayout>
    </AuthGuard>
  );
}
