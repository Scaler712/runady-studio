'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Edit3,
  Save,
  Trash2,
  Copy,
  Download,
  RefreshCw,
  Sparkles,
  Heart,
  Target,
  Loader2,
  FileText,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  getScriptWithRelations,
  updateScript,
  deleteScript,
  createVariation,
  exportScriptToMarkdown,
  type ScriptWithRelations,
  type ScriptVariation,
  type ScriptStatus,
  SCRIPT_TYPE_INFO,
  LIFE_FORCE_INFO,
  type LifeForceDesire,
} from '@/lib/supabase/scripts';
import { LIFE_FORCE_8 } from '@/lib/script-psychology';

const STATUS_OPTIONS: Array<{ value: ScriptStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'approved', label: 'Approved' },
  { value: 'used', label: 'Used' },
  { value: 'archived', label: 'Archived' },
];

export default function ScriptDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [script, setScript] = useState<ScriptWithRelations | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isGeneratingVariations, setIsGeneratingVariations] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Edit state
  const [editedTitle, setEditedTitle] = useState('');
  const [editedHook, setEditedHook] = useState('');
  const [editedBody, setEditedBody] = useState('');
  const [editedClose, setEditedClose] = useState('');
  const [editedStatus, setEditedStatus] = useState<ScriptStatus>('draft');

  useEffect(() => {
    if (params.id && user) {
      loadScript();
    }
  }, [params.id, user]);

  const loadScript = async () => {
    setIsLoading(true);
    const data = await getScriptWithRelations(params.id as string);
    if (data) {
      setScript(data);
      setEditedTitle(data.title);
      setEditedHook(data.hook);
      setEditedBody(data.body);
      setEditedClose(data.close || '');
      setEditedStatus(data.status);
    }
    setIsLoading(false);
  };

  const handleSave = async () => {
    if (!script) return;

    setIsSaving(true);
    const updated = await updateScript(script.id, {
      title: editedTitle,
      hook: editedHook,
      body: editedBody,
      close: editedClose || null,
      status: editedStatus,
    });

    if (updated) {
      setScript({ ...script, ...updated });
      setIsEditing(false);
    }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!script) return;

    setIsDeleting(true);
    const success = await deleteScript(script.id);
    if (success) {
      router.push('/influencers/scripts');
    }
    setIsDeleting(false);
  };

  const handleGenerateVariations = async () => {
    if (!script) return;

    setIsGeneratingVariations(true);

    try {
      const response = await fetch('/api/scripts/variations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hook: script.hook,
          variation_type: 'hook',
          count: 5,
          niche: script.niche,
        }),
      });

      if (!response.ok) throw new Error('Failed to generate variations');

      const data = await response.json();

      // Save variations to database
      for (const variation of data.variations) {
        await createVariation({
          script_id: script.id,
          variation_type: 'hook',
          content: variation.variation,
          is_original: false,
        });
      }

      // Reload script to get new variations
      await loadScript();
    } catch (error) {
      console.error('Error generating variations:', error);
      alert('Failed to generate variations');
    } finally {
      setIsGeneratingVariations(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const handleExport = () => {
    if (!script) return;

    const markdown = exportScriptToMarkdown(script);
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${script.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDuplicate = async () => {
    if (!script || !user) return;

    const response = await fetch('/api/scripts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: `${script.title} (Copy)`,
        script_type: script.script_type,
        niche: script.niche,
        hook: script.hook,
        body: script.body,
        close: script.close,
        life_force_appeals: script.life_force_appeals,
        reframe_used: script.reframe_used,
        mental_movies: script.mental_movies,
        status: 'draft',
      }),
    });

    if (response.ok) {
      const data = await response.json();
      router.push(`/influencers/scripts/${data.script.id}`);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
      </div>
    );
  }

  if (!script) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12 text-center">
        <h1 className="text-2xl font-semibold text-[#171717] mb-4">Script not found</h1>
        <Link
          href="/influencers/scripts"
          className="text-[#374151] hover:text-[#374151]"
        >
          Back to Scripts
        </Link>
      </div>
    );
  }

  const typeInfo = SCRIPT_TYPE_INFO[script.script_type];

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div className="flex items-start gap-4">
          <Link
            href="/influencers/scripts"
            className="p-2 rounded-xl hover:bg-[#F3F4F6] transition-all mt-1"
          >
            <ArrowLeft className="h-5 w-5 text-[#374151]" />
          </Link>
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="px-2 py-1 bg-[#F3F4F6] text-[#374151] text-xs font-medium rounded-lg">
                {typeInfo?.name || script.script_type}
              </span>
              <span
                className={`px-2 py-1 text-xs font-medium rounded-lg ${
                  script.status === 'approved'
                    ? 'bg-green-100 text-green-700'
                    : script.status === 'used'
                    ? 'bg-blue-100 text-blue-700'
                    : script.status === 'archived'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-[#F3F4F6] text-[#374151]'
                }`}
              >
                {script.status}
              </span>
              {script.overall_score !== null && (
                <span className="px-2 py-1 bg-amber-100 text-amber-700 text-xs font-medium rounded-lg flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" />
                  {script.overall_score}/10
                </span>
              )}
            </div>
            {isEditing ? (
              <input
                type="text"
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                className="text-2xl font-semibold text-[#171717] bg-transparent border-b-2 border-[#171717] focus:outline-none w-full"
              />
            ) : (
              <h1 className="text-2xl font-semibold text-[#171717]">{script.title}</h1>
            )}
            <p className="text-sm text-[#374151] mt-1">
              {script.niche || 'No niche'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isEditing ? (
            <>
              <button
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 text-[#374151] hover:text-[#171717] text-sm rounded-xl transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="px-4 py-2 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => handleCopy(script.full_script)}
                className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all"
                title="Copy script"
              >
                <Copy className="h-4 w-4" />
              </button>
              <button
                onClick={handleExport}
                className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all"
                title="Export as Markdown"
              >
                <Download className="h-4 w-4" />
              </button>
              <button
                onClick={handleDuplicate}
                className="p-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all"
                title="Duplicate script"
              >
                <FileText className="h-4 w-4" />
              </button>
              <button
                onClick={() => setIsEditing(true)}
                className="px-4 py-2 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] text-sm rounded-xl transition-all flex items-center gap-2"
              >
                <Edit3 className="h-4 w-4" />
                Edit
              </button>
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-all"
                title="Delete script"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="col-span-2 space-y-6">
          {/* Script Content */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
            {isEditing && (
              <div className="p-4 border-b border-[rgba(34,42,53,0.06)] bg-[#F3F4F6]">
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Status</label>
                <select
                  value={editedStatus}
                  onChange={(e) => setEditedStatus(e.target.value as ScriptStatus)}
                  className="px-3 py-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-lg text-sm focus:outline-none"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="p-6 space-y-6">
              {/* Hook */}
              <div>
                <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                  Hook
                </p>
                {isEditing ? (
                  <textarea
                    value={editedHook}
                    onChange={(e) => setEditedHook(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20 resize-none"
                  />
                ) : (
                  <p className="text-[#171717] text-lg leading-relaxed">{script.hook}</p>
                )}
              </div>

              {/* Body */}
              <div>
                <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                  Body
                </p>
                {isEditing ? (
                  <textarea
                    value={editedBody}
                    onChange={(e) => setEditedBody(e.target.value)}
                    rows={8}
                    className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20 resize-none"
                  />
                ) : (
                  <p className="text-[#171717] whitespace-pre-wrap leading-relaxed">{script.body}</p>
                )}
              </div>

              {/* Close */}
              <div>
                <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider mb-2">
                  Close
                </p>
                {isEditing ? (
                  <textarea
                    value={editedClose}
                    onChange={(e) => setEditedClose(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20 resize-none"
                  />
                ) : (
                  <p className="text-[#171717] leading-relaxed">{script.close || 'No close'}</p>
                )}
              </div>
            </div>
          </div>

          {/* Variations */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-[#171717]">
                Hook Variations ({script.variations?.length || 0})
              </h3>
              <button
                onClick={handleGenerateVariations}
                disabled={isGeneratingVariations}
                className="px-4 py-2 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#374151] text-sm font-medium rounded-xl transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {isGeneratingVariations ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Generate More
              </button>
            </div>

            {(!script.variations || script.variations.length === 0) ? (
              <div className="text-center py-8">
                <RefreshCw className="h-8 w-8 text-[#9CA3AF] mx-auto mb-3" />
                <p className="text-[#374151] text-sm">No variations yet</p>
                <p className="text-[#9CA3AF] text-xs mt-1">
                  Generate hook variations for A/B testing
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {script.variations.map((variation) => (
                  <div
                    key={variation.id}
                    className="p-4 bg-[#F3F4F6] rounded-xl"
                  >
                    <div className="flex items-start justify-between">
                      <p className="text-[#171717] flex-1">{variation.content}</p>
                      <button
                        onClick={() => handleCopy(variation.content)}
                        className="p-1.5 text-[#9CA3AF] hover:text-[#171717] transition-all flex-shrink-0 ml-2"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Validation Scores */}
          {script.overall_score !== null && (
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
              <h3 className="font-semibold text-[#171717] mb-4">Validation Scores</h3>
              <div className="space-y-3">
                {[
                  { label: 'Hook', score: script.hook_score },
                  { label: 'Mental Movie', score: script.mental_movie_score },
                  { label: 'Reframe', score: script.reframe_score },
                  { label: 'Emotion', score: script.emotion_score },
                  { label: 'Voice Match', score: script.voice_match_score },
                ].map((item) => (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-[#374151]">{item.label}</span>
                      <span className="font-medium text-[#171717]">{item.score ?? '-'}/10</span>
                    </div>
                    <div className="h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          (item.score ?? 0) >= 8
                            ? 'bg-green-500'
                            : (item.score ?? 0) >= 6
                            ? 'bg-amber-500'
                            : 'bg-red-500'
                        }`}
                        style={{ width: `${(item.score ?? 0) * 10}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Psychology Elements */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h3 className="font-semibold text-[#171717] mb-4">Psychology Elements</h3>

            {/* Life Force Appeals */}
            {script.life_force_appeals && script.life_force_appeals.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-medium text-[#9CA3AF] mb-2">Life Force Appeals</p>
                <div className="flex flex-wrap gap-2">
                  {script.life_force_appeals.map((lf) => {
                    const info = LIFE_FORCE_INFO[lf as LifeForceDesire];
                    return (
                      <span
                        key={lf}
                        className="px-2 py-1 bg-pink-50 text-pink-700 text-xs rounded-lg flex items-center gap-1"
                      >
                        <Heart className="h-3 w-3" />
                        {info?.name || lf}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Mental Movies */}
            {script.mental_movies && script.mental_movies.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-medium text-[#9CA3AF] mb-2">Mental Movies</p>
                <div className="flex flex-wrap gap-2">
                  {script.mental_movies.map((mm, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 bg-blue-50 text-blue-700 text-xs rounded-lg flex items-center gap-1"
                    >
                      <Target className="h-3 w-3" />
                      {mm}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Reframe */}
            {script.reframe_used && (
              <div>
                <p className="text-xs font-medium text-[#9CA3AF] mb-2">Reframe Used</p>
                <p className="text-sm text-[#374151]">{script.reframe_used}</p>
              </div>
            )}
          </div>

          {/* Meta Info */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-5" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h3 className="font-semibold text-[#171717] mb-4">Details</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#374151]">Word Count</span>
                <span className="text-[#171717]">{script.word_count || script.full_script.split(/\s+/).length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#374151]">Times Used</span>
                <span className="text-[#171717]">{script.times_used}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#374151]">Created</span>
                <span className="text-[#171717]">
                  {new Date(script.created_at).toLocaleDateString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#374151]">Updated</span>
                <span className="text-[#171717]">
                  {new Date(script.updated_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-[#171717] mb-2">Delete Script?</h3>
            <p className="text-[#374151] mb-6">
              This action cannot be undone. The script and all its variations will be permanently
              deleted.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 text-[#374151] hover:text-[#171717] text-sm rounded-xl transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {isDeleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
