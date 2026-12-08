'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Layers,
  Plus,
  CheckCircle,
  Loader2,
  AlertCircle,
  ChevronRight,
  Play,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import {
  getInfluencers,
  getCharacters,
  type Influencer,
  type InfluencerCharacter,
} from '@/lib/supabase/influencers';
import {
  getUserScripts,
  type InfluencerScript,
} from '@/lib/supabase/scripts';
import {
  getVoices,
  type CharacterVoice,
} from '@/lib/supabase/voices';
import {
  createBatch,
  getUserBatches,
  createProduction,
  addToBatch,
  type ProductionBatch,
  type VideoProvider,
  type AspectRatio,
  type Resolution,
  VIDEO_PROVIDER_INFO,
  ASPECT_RATIO_INFO,
  RESOLUTION_INFO,
} from '@/lib/supabase/productions';

const BATCH_STATUS_INFO: Record<
  string,
  { label: string; color: string; bgColor: string }
> = {
  draft: { label: 'Draft', color: 'text-[#6B7280]', bgColor: 'bg-[#F3F4F6]' },
  processing: { label: 'Processing', color: 'text-blue-600', bgColor: 'bg-blue-100' },
  completed: { label: 'Completed', color: 'text-green-600', bgColor: 'bg-green-100' },
  cancelled: { label: 'Cancelled', color: 'text-[#6B7280]', bgColor: 'bg-[#F3F4F6]' },
};

export default function BatchProductionPage() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const router = useRouter();

  const [tab, setTab] = useState<'create' | 'history'>('create');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Data
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [characters, setCharacters] = useState<InfluencerCharacter[]>([]);
  const [scripts, setScripts] = useState<InfluencerScript[]>([]);
  const [voices, setVoices] = useState<CharacterVoice[]>([]);
  const [batches, setBatches] = useState<ProductionBatch[]>([]);

  // Form state
  const [batchName, setBatchName] = useState('');
  const [selectedInfluencer, setSelectedInfluencer] = useState<string | null>(null);
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(null);
  const [selectedScripts, setSelectedScripts] = useState<string[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string | null>(null);
  const [videoProvider, setVideoProvider] = useState<VideoProvider>('veo');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [resolution, setResolution] = useState<Resolution>('1080p');
  const [addCaptions, setAddCaptions] = useState(false);
  const [addMusic, setAddMusic] = useState(false);

  useEffect(() => {
    if (user && workspaceId) {
      loadData();
    }
  }, [user, workspaceId]);

  useEffect(() => {
    if (selectedInfluencer) {
      loadCharacters(selectedInfluencer);
    } else {
      setCharacters([]);
      setSelectedCharacter(null);
    }
  }, [selectedInfluencer]);

  useEffect(() => {
    if (selectedCharacter) {
      loadScriptsAndVoices(selectedCharacter);
    } else {
      setScripts([]);
      setVoices([]);
      setSelectedScripts([]);
      setSelectedVoice(null);
    }
  }, [selectedCharacter]);

  const loadData = async () => {
    if (!user || !workspaceId) return;
    setIsLoading(true);

    try {
      const [influencersData, batchesData] = await Promise.all([
        getInfluencers(workspaceId, { status: 'active' }),
        getUserBatches(workspaceId, { limit: 20 }),
      ]);

      setInfluencers(influencersData);
      setBatches(batchesData);
    } catch (err) {
      console.error('Error loading data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadCharacters = async (influencerId: string) => {
    const data = await getCharacters(influencerId, { isActive: true });
    setCharacters(data);
  };

  const loadScriptsAndVoices = async (characterId: string) => {
    if (!user || !workspaceId) return;

    // Get scripts for this character AND general scripts (without character_id)
    const [characterScripts, generalScripts, voicesData] = await Promise.all([
      getUserScripts(workspaceId, { characterId, limit: 100 }),
      getUserScripts(workspaceId, { limit: 100 }),
      getVoices(workspaceId, { characterId }),
    ]);

    // Filter general scripts to only include those without a character_id
    const scriptsWithoutCharacter = generalScripts.filter(s => !s.character_id);

    // Combine and deduplicate
    const combinedScripts = [...characterScripts];
    scriptsWithoutCharacter.forEach(script => {
      if (!combinedScripts.find(s => s.id === script.id)) {
        combinedScripts.push(script);
      }
    });

    setScripts(combinedScripts);
    setVoices(voicesData);
  };

  const toggleScriptSelection = (scriptId: string) => {
    setSelectedScripts((prev) =>
      prev.includes(scriptId) ? prev.filter((id) => id !== scriptId) : [...prev, scriptId]
    );
  };

  const selectAllScripts = () => {
    if (selectedScripts.length === scripts.length) {
      setSelectedScripts([]);
    } else {
      setSelectedScripts(scripts.map((s) => s.id));
    }
  };

  const handleSubmit = async () => {
    if (!user) return;

    if (!batchName.trim()) {
      setError('Please enter a batch name');
      return;
    }

    if (selectedScripts.length === 0) {
      setError('Please select at least one script');
      return;
    }

    if (!selectedVoice) {
      setError('Please select a voice');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Create the batch
      const batch = await createBatch({
        user_id: user.id,
        workspace_id: workspaceId ?? undefined,
        name: batchName.trim(),
        description: `Batch of ${selectedScripts.length} videos`,
        influencer_id: selectedInfluencer || undefined,
        default_voice_id: selectedVoice,
        default_character_id: selectedCharacter || undefined,
        default_aspect_ratio: aspectRatio,
        default_video_provider: videoProvider,
      });

      if (!batch) {
        setError('Failed to create batch. Please try again.');
        setIsSubmitting(false);
        return;
      }

      // Create productions for each script and add to batch
      for (let i = 0; i < selectedScripts.length; i++) {
        const scriptId = selectedScripts[i];
        const script = scripts.find((s) => s.id === scriptId);

        const production = await createProduction({
          user_id: user.id,
          workspace_id: workspaceId ?? undefined,
          influencer_id: selectedInfluencer || undefined,
          character_id: selectedCharacter || undefined,
          script_id: scriptId,
          voice_id: selectedVoice,
          title: script?.title || `Batch Video ${i + 1}`,
          video_provider: videoProvider,
          aspect_ratio: aspectRatio,
          resolution,
          has_captions: addCaptions,
          has_music: addMusic,
        });

        if (production) {
          await addToBatch(batch.id, production.id, i + 1);
        }
      }

      router.push(`/influencers/produce/batch/${batch.id}`);
    } catch (err) {
      console.error('Error creating batch:', err);
      setError('An unexpected error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (date: string): string => {
    return new Date(date).toLocaleDateString();
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link
          href="/influencers/produce"
          className="p-2 rounded-lg hover:bg-[#F3F4F6] transition-all"
        >
          <ArrowLeft className="h-5 w-5 text-[#374151]" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">
            Batch Production
          </h1>
          <p className="text-[#374151] mt-1">Generate multiple videos at once</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-8 p-1 bg-[#F3F4F6] rounded-xl w-fit">
        <button
          onClick={() => setTab('create')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            tab === 'create' ? 'bg-white text-[#171717] shadow-sm' : 'text-[#374151]'
          }`}
        >
          Create Batch
        </button>
        <button
          onClick={() => setTab('history')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            tab === 'history' ? 'bg-white text-[#171717] shadow-sm' : 'text-[#374151]'
          }`}
        >
          Batch History
        </button>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      )}

      {/* Create Batch Tab */}
      {!isLoading && tab === 'create' && (
        <div className="space-y-6">
          {/* Batch Name */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <label className="block text-sm font-medium text-[#171717] mb-2">Batch Name</label>
            <input
              type="text"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="e.g., Product Launch Campaign"
              className="w-full px-4 py-3 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/20"
            />
          </div>

          {/* Character Selection */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <h3 className="text-sm font-medium text-[#171717] mb-4">1. Select Character</h3>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="text-xs text-[#9CA3AF] mb-1 block">Influencer</label>
                <select
                  value={selectedInfluencer || ''}
                  onChange={(e) => setSelectedInfluencer(e.target.value || null)}
                  className="w-full px-3 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm"
                >
                  <option value="">Select influencer...</option>
                  {influencers.map((inf) => (
                    <option key={inf.id} value={inf.id}>
                      {inf.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#9CA3AF] mb-1 block">Character</label>
                <select
                  value={selectedCharacter || ''}
                  onChange={(e) => setSelectedCharacter(e.target.value || null)}
                  disabled={!selectedInfluencer}
                  className="w-full px-3 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm disabled:opacity-50"
                >
                  <option value="">Select character...</option>
                  {characters.map((char) => (
                    <option key={char.id} value={char.id}>
                      {char.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Script Selection */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-[#171717]">
                2. Select Scripts ({selectedScripts.length} selected)
              </h3>
              {scripts.length > 0 && (
                <button
                  onClick={selectAllScripts}
                  className="text-sm text-[#374151] hover:text-[#374151]"
                >
                  {selectedScripts.length === scripts.length ? 'Deselect All' : 'Select All'}
                </button>
              )}
            </div>

            {!selectedCharacter ? (
              <p className="text-sm text-[#374151] text-center py-8">
                Select a character to view available scripts
              </p>
            ) : scripts.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-[#374151] mb-2">No scripts for this character</p>
                <Link
                  href="/influencers/scripts/generate"
                  className="text-sm text-[#374151] hover:text-[#374151]"
                >
                  Generate scripts first
                </Link>
              </div>
            ) : (
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {scripts.map((script) => (
                  <label
                    key={script.id}
                    className={`flex items-start gap-3 p-3 rounded-xl cursor-pointer transition-all ${
                      selectedScripts.includes(script.id)
                        ? 'bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)]'
                        : 'bg-[#F3F4F6] border border-transparent hover:border-[rgba(34,42,53,0.06)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedScripts.includes(script.id)}
                      onChange={() => toggleScriptSelection(script.id)}
                      className="mt-1 w-4 h-4 rounded border-[rgba(34,42,53,0.06)] text-[#374151] focus:ring-[#C15F3C]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-[#171717]">{script.title}</p>
                      <p className="text-xs text-[#374151] line-clamp-1 mt-0.5">{script.hook}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-[#9CA3AF]">
                          {script.word_count || 0} words
                        </span>
                        <span
                          className={`text-xs px-1.5 py-0.5 rounded ${
                            script.status === 'approved'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-[#F3F4F6] text-[#6B7280]'
                          }`}
                        >
                          {script.status}
                        </span>
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Voice Selection */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <h3 className="text-sm font-medium text-[#171717] mb-4">3. Select Voice</h3>

            {!selectedCharacter ? (
              <p className="text-sm text-[#374151] text-center py-8">
                Select a character to view available voices
              </p>
            ) : voices.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-[#374151] mb-2">No voices for this character</p>
                <Link
                  href="/influencers/voice/create"
                  className="text-sm text-[#374151] hover:text-[#374151]"
                >
                  Create a voice first
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {voices.map((voice) => (
                  <button
                    key={voice.id}
                    onClick={() => setSelectedVoice(voice.id)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      selectedVoice === voice.id
                        ? 'border-[#171717] bg-[#F9FAFB]'
                        : 'border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)]'
                    }`}
                  >
                    <p className="font-medium text-[#171717]">{voice.name}</p>
                    <p className="text-sm text-[#374151] mt-0.5">{voice.provider}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Video Settings */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <h3 className="text-sm font-medium text-[#171717] mb-4">4. Video Settings</h3>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-xs text-[#9CA3AF] mb-1 block">Provider</label>
                <select
                  value={videoProvider}
                  onChange={(e) => setVideoProvider(e.target.value as VideoProvider)}
                  className="w-full px-3 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm"
                >
                  {Object.entries(VIDEO_PROVIDER_INFO).map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#9CA3AF] mb-1 block">Aspect Ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                  className="w-full px-3 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm"
                >
                  {Object.entries(ASPECT_RATIO_INFO).map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.name} - {info.description}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#9CA3AF] mb-1 block">Resolution</label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as Resolution)}
                  className="w-full px-3 py-2.5 bg-[#F3F4F6] border border-[rgba(34,42,53,0.06)] rounded-xl text-sm"
                >
                  {Object.entries(RESOLUTION_INFO).map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.name} ({info.pixels})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-6 mt-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addCaptions}
                  onChange={(e) => setAddCaptions(e.target.checked)}
                  className="w-4 h-4 rounded border-[rgba(34,42,53,0.06)] text-[#374151] focus:ring-[#C15F3C]"
                />
                <span className="text-sm text-[#171717]">Add Captions</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addMusic}
                  onChange={(e) => setAddMusic(e.target.checked)}
                  className="w-4 h-4 rounded border-[rgba(34,42,53,0.06)] text-[#374151] focus:ring-[#C15F3C]"
                />
                <span className="text-sm text-[#171717]">Add Background Music</span>
              </label>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-4 bg-red-50 text-red-700 rounded-xl">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          {/* Summary & Submit */}
          <div className="bg-gradient-to-br from-[#F9FAFB] to-[#F3F4F6] rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-[#171717]">Ready to generate?</h3>
                <p className="text-sm text-[#374151] mt-1">
                  {selectedScripts.length} video{selectedScripts.length !== 1 ? 's' : ''} will be
                  created
                </p>
              </div>
              <button
                onClick={handleSubmit}
                disabled={isSubmitting || selectedScripts.length === 0 || !selectedVoice}
                className="px-6 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start Batch
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch History Tab */}
      {!isLoading && tab === 'history' && (
        <div>
          {batches.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-12 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#F3F4F6] flex items-center justify-center">
                <Layers className="h-8 w-8 text-[#374151]" />
              </div>
              <h3 className="text-lg font-semibold text-[#171717] mb-2">No Batches Yet</h3>
              <p className="text-[#374151] mb-6">
                Create your first batch to generate multiple videos at once.
              </p>
              <button
                onClick={() => setTab('create')}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all"
              >
                <Plus className="h-4 w-4" />
                Create Batch
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {batches.map((batch) => {
                const statusInfo = BATCH_STATUS_INFO[batch.status] || BATCH_STATUS_INFO.draft;
                const progress =
                  batch.total_productions > 0
                    ? Math.round(
                        ((batch.completed_productions + batch.failed_productions) /
                          batch.total_productions) *
                          100
                      )
                    : 0;

                return (
                  <Link
                    key={batch.id}
                    href={`/influencers/produce/batch/${batch.id}`}
                    className="block bg-white rounded-xl border border-[rgba(34,42,53,0.06)] p-5 hover:border-[rgba(34,42,53,0.12)] hover:shadow-sm transition-all"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] flex items-center justify-center">
                          <Layers className="h-5 w-5 text-[#374151]" />
                        </div>
                        <div>
                          <p className="font-medium text-[#171717]">{batch.name}</p>
                          <p className="text-xs text-[#374151]">
                            {batch.total_productions} video
                            {batch.total_productions !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${statusInfo.bgColor} ${statusInfo.color}`}
                        >
                          {statusInfo.label}
                        </span>
                        <ChevronRight className="h-4 w-4 text-[#9CA3AF]" />
                      </div>
                    </div>

                    {batch.status === 'processing' && (
                      <div className="mb-3">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-[#374151]">
                            {batch.completed_productions} of {batch.total_productions} complete
                          </span>
                          <span className="text-[#171717] font-medium">{progress}%</span>
                        </div>
                        <div className="relative h-2 bg-[#F3F4F6] rounded-full overflow-hidden">
                          <div
                            className="absolute inset-y-0 left-0 bg-[#F9FAFB]0 rounded-full transition-all"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-4 text-xs text-[#9CA3AF]">
                      <span>{VIDEO_PROVIDER_INFO[batch.default_video_provider].name}</span>
                      <span>{batch.default_aspect_ratio}</span>
                      <span>Created {formatDate(batch.created_at)}</span>
                      {batch.failed_productions > 0 && (
                        <span className="text-red-500">
                          {batch.failed_productions} failed
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
