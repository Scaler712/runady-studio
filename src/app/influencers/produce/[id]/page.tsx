'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Video,
  Play,
  Pause,
  Download,
  RefreshCw,
  Trash2,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Copy,
  ExternalLink,
  Loader2,
  Volume2,
  VolumeX,
  Mic,
  Users,
  Settings,
  Share2,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/context/workspace-context';
import PostProductionTools from '@/components/productions/post-production-tools';
import {
  getProductionWithRelations,
  updateProductionStatus,
  incrementRetryCount,
  deleteProduction,
  type ProductionWithRelations,
  type ProductionStatus,
  PRODUCTION_STATUS_INFO,
  VIDEO_PROVIDER_INFO,
} from '@/lib/supabase/productions';

export default function ProductionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const productionId = params.id as string;

  const [production, setProduction] = useState<ProductionWithRelations | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Video player state
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Audio player state
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  useEffect(() => {
    if (user && productionId) {
      loadProduction();
    }
  }, [user, productionId]);

  const loadProduction = async () => {
    setIsLoading(true);
    const data = await getProductionWithRelations(productionId);
    setProduction(data);
    setIsLoading(false);
  };

  const handleRetry = async () => {
    setActionLoading('retry');
    await incrementRetryCount(productionId);
    await loadProduction();
    setActionLoading(null);
  };

  const handleCancel = async () => {
    if (!confirm('Are you sure you want to cancel this production?')) return;
    setActionLoading('cancel');
    await updateProductionStatus(productionId, 'cancelled');
    await loadProduction();
    setActionLoading(null);
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this production? This cannot be undone.'))
      return;
    setActionLoading('delete');
    const success = await deleteProduction(productionId, workspaceId!);
    if (success) {
      router.push('/influencers/produce');
    } else {
      setActionLoading(null);
    }
  };

  const handleCopyLink = () => {
    if (production?.final_video_url) {
      navigator.clipboard.writeText(production.final_video_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleVideoPlayPause = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleVideoTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handleVideoLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const handleAudioPlayPause = () => {
    if (audioRef.current) {
      if (isAudioPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsAudioPlaying(!isAudioPlaying);
    }
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDateTime = (date: string | null): string => {
    if (!date) return '-';
    return new Date(date).toLocaleString();
  };

  const getProgressPercentage = (): number => {
    if (!production) return 0;
    if (production.status === 'completed') return 100;
    if (production.status === 'failed' || production.status === 'cancelled') return 0;

    const stageProgress: Record<string, number> = {
      draft: 0,
      queued: 10,
      generating_audio: 30,
      generating_video: 60,
      post_processing: 85,
    };
    return stageProgress[production.status] || 0;
  };

  const getStatusColor = (status: ProductionStatus): string => {
    const colors: Record<string, string> = {
      draft: 'bg-[#F3F4F6]',
      queued: 'bg-blue-100',
      generating_audio: 'bg-yellow-100',
      generating_video: 'bg-yellow-100',
      post_processing: 'bg-orange-100',
      completed: 'bg-green-100',
      failed: 'bg-red-100',
      cancelled: 'bg-[#F3F4F6]',
    };
    return colors[status] || 'bg-[#F3F4F6]';
  };

  const getStatusTextColor = (status: ProductionStatus): string => {
    const colors: Record<string, string> = {
      draft: 'text-[#6B7280]',
      queued: 'text-blue-600',
      generating_audio: 'text-yellow-600',
      generating_video: 'text-yellow-600',
      post_processing: 'text-orange-600',
      completed: 'text-green-600',
      failed: 'text-red-600',
      cancelled: 'text-[#6B7280]',
    };
    return colors[status] || 'text-[#6B7280]';
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      </div>
    );
  }

  if (!production) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="text-center py-20">
          <Video className="h-16 w-16 text-[#9CA3AF] mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-[#171717] mb-2">Production Not Found</h2>
          <p className="text-[#374151] mb-6">
            This production may have been deleted or you don't have access to it.
          </p>
          <Link
            href="/influencers/produce"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#171717] text-white rounded-xl hover:bg-[#2a2a2a] transition-all"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Productions
          </Link>
        </div>
      </div>
    );
  }

  const statusInfo = PRODUCTION_STATUS_INFO[production.status];
  const progress = getProgressPercentage();
  const isInProgress = ['draft', 'queued', 'generating_audio', 'generating_video', 'post_processing'].includes(
    production.status
  );

  return (
    <div className="max-w-5xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link
            href="/influencers/produce"
            className="p-2 rounded-lg hover:bg-[#F3F4F6] transition-all"
          >
            <ArrowLeft className="h-5 w-5 text-[#374151]" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">
              {production.title || `Production #${production.id.slice(0, 8)}`}
            </h1>
            <p className="text-[#374151] mt-1">
              Created {formatDateTime(production.created_at)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isInProgress && (
            <button
              onClick={handleCancel}
              disabled={!!actionLoading}
              className="px-4 py-2 text-amber-600 hover:bg-amber-50 rounded-xl text-sm font-medium transition-all flex items-center gap-2"
            >
              {actionLoading === 'cancel' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              Cancel
            </button>
          )}
          {production.status === 'failed' && (
            <button
              onClick={handleRetry}
              disabled={!!actionLoading}
              className="px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-xl text-sm font-medium transition-all flex items-center gap-2"
            >
              {actionLoading === 'retry' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Retry
            </button>
          )}
          {['completed', 'failed', 'cancelled'].includes(production.status) && (
            <button
              onClick={handleDelete}
              disabled={!!actionLoading}
              className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-xl text-sm font-medium transition-all flex items-center gap-2"
            >
              {actionLoading === 'delete' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Delete
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="col-span-2 space-y-6">
          {/* Status Card */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#171717]">Status</h2>
              <span
                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${getStatusColor(production.status)} ${getStatusTextColor(production.status)}`}
              >
                {statusInfo.name}
              </span>
            </div>

            {/* Progress Bar */}
            {isInProgress && (
              <div className="mb-4">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-[#374151]">
                    {statusInfo.description}
                  </span>
                  <span className="text-[#171717] font-medium">{progress}%</span>
                </div>
                <div className="relative h-3 bg-[#F3F4F6] rounded-full overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#374151] to-[#171717] rounded-full transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Timeline */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    production.created_at ? 'bg-green-100' : 'bg-[#F3F4F6]'
                  }`}
                >
                  <Clock
                    className={`h-4 w-4 ${
                      production.created_at ? 'text-green-600' : 'text-[#9CA3AF]'
                    }`}
                  />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-[#171717]">Created</p>
                  <p className="text-xs text-[#374151]">{formatDateTime(production.created_at)}</p>
                </div>
              </div>
              {production.started_at && (
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                    <Play className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[#171717]">Started</p>
                    <p className="text-xs text-[#374151]">{formatDateTime(production.started_at)}</p>
                  </div>
                </div>
              )}
              {production.completed_at && (
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      production.status === 'completed' ? 'bg-green-100' : 'bg-red-100'
                    }`}
                  >
                    {production.status === 'completed' ? (
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-600" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[#171717]">
                      {production.status === 'completed' ? 'Completed' : 'Ended'}
                    </p>
                    <p className="text-xs text-[#374151]">
                      {formatDateTime(production.completed_at)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Error Message */}
            {production.error_message && (
              <div className="mt-4 p-4 bg-red-50 rounded-xl">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-red-800">Error</p>
                    <p className="text-sm text-red-700 mt-1">{production.error_message}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Video Preview */}
          {production.status === 'completed' && production.final_video_url && (
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
              <div className="relative aspect-video bg-black">
                <video
                  ref={videoRef}
                  src={production.final_video_url}
                  poster={production.thumbnail_url || undefined}
                  className="w-full h-full"
                  onTimeUpdate={handleVideoTimeUpdate}
                  onLoadedMetadata={handleVideoLoadedMetadata}
                  onEnded={() => setIsPlaying(false)}
                  muted={isMuted}
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    onClick={handleVideoPlayPause}
                    className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center hover:bg-white transition-all shadow-lg"
                  >
                    {isPlaying ? (
                      <Pause className="h-6 w-6 text-[#171717]" />
                    ) : (
                      <Play className="h-6 w-6 text-[#171717] ml-1" />
                    )}
                  </button>
                </div>
              </div>
              <div className="p-4 border-t border-[rgba(34,42,53,0.06)]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={handleVideoPlayPause}
                      className="p-2 hover:bg-[#F3F4F6] rounded-lg transition-all"
                    >
                      {isPlaying ? (
                        <Pause className="h-5 w-5 text-[#171717]" />
                      ) : (
                        <Play className="h-5 w-5 text-[#171717]" />
                      )}
                    </button>
                    <span className="text-sm text-[#374151]">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                    <button
                      onClick={() => setIsMuted(!isMuted)}
                      className="p-2 hover:bg-[#F3F4F6] rounded-lg transition-all"
                    >
                      {isMuted ? (
                        <VolumeX className="h-5 w-5 text-[#374151]" />
                      ) : (
                        <Volume2 className="h-5 w-5 text-[#171717]" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyLink}
                      className="p-2 hover:bg-[#F3F4F6] rounded-lg transition-all"
                      title="Copy link"
                    >
                      {copied ? (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      ) : (
                        <Copy className="h-5 w-5 text-[#374151]" />
                      )}
                    </button>
                    <a
                      href={production.final_video_url}
                      download
                      className="p-2 hover:bg-[#F3F4F6] rounded-lg transition-all"
                      title="Download"
                    >
                      <Download className="h-5 w-5 text-[#374151]" />
                    </a>
                    <a
                      href={production.final_video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 hover:bg-[#F3F4F6] rounded-lg transition-all"
                      title="Open in new tab"
                    >
                      <ExternalLink className="h-5 w-5 text-[#374151]" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Audio Preview */}
          {production.audio_url && (
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
              <h3 className="text-sm font-medium text-[#171717] mb-4">Generated Audio</h3>
              <audio ref={audioRef} src={production.audio_url} onEnded={() => setIsAudioPlaying(false)} />
              <div className="flex items-center gap-4">
                <button
                  onClick={handleAudioPlayPause}
                  className="w-12 h-12 rounded-full bg-[#F3F4F6] flex items-center justify-center hover:bg-[#E5E7EB] transition-all"
                >
                  {isAudioPlaying ? (
                    <Pause className="h-5 w-5 text-[#374151]" />
                  ) : (
                    <Play className="h-5 w-5 text-[#374151] ml-0.5" />
                  )}
                </button>
                <div className="flex-1">
                  <p className="text-sm text-[#171717]">Voice audio</p>
                  <p className="text-xs text-[#374151]">
                    Duration: {formatTime(production.audio_duration_seconds || 0)}
                  </p>
                </div>
                <a
                  href={production.audio_url}
                  download
                  className="p-2 hover:bg-[#F3F4F6] rounded-lg transition-all"
                >
                  <Download className="h-5 w-5 text-[#374151]" />
                </a>
              </div>
            </div>
          )}

          {/* Post-Production Tools */}
          {production.status === 'completed' && production.final_video_url && (
            <PostProductionTools videoUrl={production.final_video_url} />
          )}

          {/* Script */}
          {production.script && (
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-[#171717]">Script</h3>
                <Link
                  href={`/influencers/scripts/${production.script.id}`}
                  className="text-sm text-[#374151] hover:text-[#374151] flex items-center gap-1"
                >
                  View Full Script
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
              <h4 className="font-medium text-[#171717] mb-2">{production.script.title}</h4>
              <p className="text-sm text-[#374151] whitespace-pre-wrap">
                {production.script.full_script || 'No script content available'}
              </p>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Info */}
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
            <h3 className="text-lg font-semibold text-[#171717] mb-4">Details</h3>

            <div className="space-y-4">
              {/* Influencer/Character */}
              {(production.influencer || production.character) && (
                <div className="flex items-start gap-3">
                  <Users className="h-5 w-5 text-[#9CA3AF] mt-0.5" />
                  <div>
                    <p className="text-xs text-[#9CA3AF] uppercase tracking-wider">Character</p>
                    <p className="text-sm font-medium text-[#171717]">
                      {production.character?.name || 'N/A'}
                    </p>
                    {production.influencer && (
                      <p className="text-xs text-[#374151]">{production.influencer.name}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Voice */}
              {production.voice && (
                <div className="flex items-start gap-3">
                  <Mic className="h-5 w-5 text-[#9CA3AF] mt-0.5" />
                  <div>
                    <p className="text-xs text-[#9CA3AF] uppercase tracking-wider">Voice</p>
                    <p className="text-sm font-medium text-[#171717]">{production.voice.name}</p>
                    <p className="text-xs text-[#374151]">{production.voice.provider}</p>
                  </div>
                </div>
              )}

              {/* Video Settings */}
              <div className="flex items-start gap-3">
                <Video className="h-5 w-5 text-[#9CA3AF] mt-0.5" />
                <div>
                  <p className="text-xs text-[#9CA3AF] uppercase tracking-wider">Video</p>
                  <p className="text-sm font-medium text-[#171717]">
                    {production.video_provider ? VIDEO_PROVIDER_INFO[production.video_provider].name : '-'}
                  </p>
                  <p className="text-xs text-[#374151]">
                    {production.aspect_ratio} / {production.resolution}
                  </p>
                </div>
              </div>

              {/* Post-Processing */}
              <div className="flex items-start gap-3">
                <Settings className="h-5 w-5 text-[#9CA3AF] mt-0.5" />
                <div>
                  <p className="text-xs text-[#9CA3AF] uppercase tracking-wider">Post-Processing</p>
                  <div className="space-y-1 mt-1">
                    <p className="text-sm text-[#171717]">
                      Captions: {production.has_captions ? 'Yes' : 'No'}
                    </p>
                    <p className="text-sm text-[#171717]">
                      Music: {production.has_music ? `Yes (${Math.round(production.music_volume * 100)}%)` : 'No'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Export Options */}
          {production.status === 'completed' && production.final_video_url && (
            <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6">
              <h3 className="text-lg font-semibold text-[#171717] mb-4">Export</h3>

              <div className="space-y-2">
                <a
                  href={production.final_video_url}
                  download
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all"
                >
                  <Download className="h-4 w-4" />
                  Download Video
                </a>
                <button
                  onClick={handleCopyLink}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-[rgba(34,42,53,0.06)] hover:border-[rgba(34,42,53,0.12)] text-[#171717] text-sm font-medium rounded-xl transition-all"
                >
                  {copied ? (
                    <>
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Share2 className="h-4 w-4" />
                      Copy Link
                    </>
                  )}
                </button>
              </div>

              {production.audio_url && (
                <div className="mt-4 pt-4 border-t border-[rgba(34,42,53,0.06)]">
                  <a
                    href={production.audio_url}
                    download
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-[#374151] hover:text-[#171717] hover:bg-[#F3F4F6] text-sm font-medium rounded-xl transition-all"
                  >
                    <Volume2 className="h-4 w-4" />
                    Download Audio Only
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
