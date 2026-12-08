'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { ChevronRight, Loader2 } from 'lucide-react';
import { AppLayout } from '@/components/app-layout';
import { AuthGuard } from '@/components/auth-guard';
import { getCampaigns, type Campaign } from '@/lib/supabase/campaigns';
import { getCampaignBrief, type CampaignBrief } from '@/lib/supabase/campaign-briefs';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useWorkspace } from '@/context/workspace-context';
import { useSearchParams } from 'next/navigation';
import { FolderKanban, X } from 'lucide-react';
import { GenerateToolPicker } from '@/components/generate-tool-picker';
import { addRecentTool } from '@/lib/recent-tools';

// Lazy-load heavy generator components — only loaded when their tab is active
const TabLoader = () => (
  <div className="flex items-center justify-center py-20">
    <Loader2 className="h-6 w-6 animate-spin text-[#9CA3AF]" />
  </div>
);

const SmartAdWizard = dynamic(() => import('@/components/smart-ad-wizard').then(m => ({ default: m.SmartAdWizard })), { loading: TabLoader });
const ImageToVideoGenerator = dynamic(() => import('@/components/image-to-video-generator').then(m => ({ default: m.ImageToVideoGenerator })), { loading: TabLoader });
const LongFormUGCGenerator = dynamic(() => import('@/components/long-form-ugc-generator').then(m => ({ default: m.LongFormUGCGenerator })), { loading: TabLoader });
const SingleImageGenerator = dynamic(() => import('@/components/single-image-generator').then(m => ({ default: m.SingleImageGenerator })), { loading: TabLoader });
const BulkImageGenerator = dynamic(() => import('@/components/bulk-image-generator').then(m => ({ default: m.BulkImageGenerator })), { loading: TabLoader });
const VideoGenGenerator = dynamic(() => import('@/components/video-gen-generator').then(m => ({ default: m.VideoGenGenerator })), { loading: TabLoader });
const IdentitySwapGenerator = dynamic(() => import('@/components/identity-swap-generator').then(m => ({ default: m.IdentitySwapGenerator })), { loading: TabLoader });
const VideoSwapGenerator = dynamic(() => import('@/components/video-swap-generator').then(m => ({ default: m.VideoSwapGenerator })), { loading: TabLoader });
const VariationMatrixGenerator = dynamic(() => import('@/components/variation-matrix-generator').then(m => ({ default: m.VariationMatrixGenerator })), { loading: TabLoader });
const VideoDeconstructor = dynamic(() => import('@/components/video-deconstructor').then(m => ({ default: m.VideoDeconstructor })), { loading: TabLoader });

export default function GeneratePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { workspaceId } = useWorkspace();

  // Campaign
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [campaignBrief, setCampaignBrief] = useState<CampaignBrief | null>(null);
  const [showCampaignPicker, setShowCampaignPicker] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  // Shared state (used as bridge for Deconstructor)
  const [script, setScript] = useState('');
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [productDescription, setProductDescription] = useState('');

  // Tab for generate page — null means show tool picker
  const [generateTab, setGenerateTab] = useState<'smartAds' | 'image' | 'bulk' | 'matrix' | 'longform' | 'imageToVideo' | 'deconstruct' | 'videoGen' | 'identitySwap' | 'videoSwap' | null>(null);

  // Handle URL params for tab switching and pre-filling Video Agent
  useEffect(() => {
    const tab = searchParams.get('tab');

    // Switch to specified tab based on URL params
    if (tab) {
      const validTabs = ['smartAds', 'image', 'bulk', 'matrix', 'longform', 'imageToVideo', 'deconstruct', 'videoGen', 'identitySwap', 'videoSwap'];
      if (validTabs.includes(tab)) {
        setGenerateTab(tab as NonNullable<typeof generateTab>);
        addRecentTool(tab);
      }
    } else {
      // Show tool picker when no tab specified
      setGenerateTab(null);
    }

  }, [searchParams]);

  // Load user and campaigns
  useEffect(() => {
    const init = async () => {
      const supabase = getSupabaseClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user && workspaceId) {
        setUserId(user.id);
        const userCampaigns = await getCampaigns(workspaceId, { status: 'active' });
        setCampaigns(userCampaigns);

        // Check for campaign in URL
        const campaignId = searchParams.get('campaign');
        if (campaignId) {
          const campaign = userCampaigns.find(c => c.id === campaignId);
          if (campaign) {
            setSelectedCampaign(campaign);
            // Load campaign brief
            const brief = await getCampaignBrief(campaignId);
            setCampaignBrief(brief);
            // Pre-fill product description and target audience
            if (campaign.product_url) {
              setProductDescription(prev => prev || `Product: ${campaign.product_url}`);
            }
          }
        }
      }
    };
    init();
  }, [searchParams, workspaceId]);

  // Get the current tab label for the header
  const getTabLabel = () => {
    const tabLabels: Record<string, string> = {
      smartAds: 'URL To Ads',
      imageToVideo: 'Image to Video',
      longform: 'UGC Gen',
      image: 'Image Gen',
      bulk: 'Bulk Image Gen',
      matrix: 'Campaign Matrix',
      deconstruct: 'Video Deconstructor',
      videoGen: 'Video Gen',
      identitySwap: 'Identity Swap',
      videoSwap: 'Motion Swap',
    };
    return (generateTab && tabLabels[generateTab]) || 'Generate';
  };

  // Show tool picker when no tab selected
  if (generateTab === null) {
    return (
      <AuthGuard>
        <AppLayout>
          <GenerateToolPicker />
        </AppLayout>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard>
      <AppLayout>

      {/* Smart Ads: centered card */}
      {generateTab === 'smartAds' ? (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-3 py-6 md:px-6 md:py-12">
          {/* Breadcrumb above card */}
          <div className="w-full max-w-[827px] mb-4 flex items-center gap-2 text-sm">
            <Link href="/generate" className="text-[#9CA3AF] hover:text-[#171717] transition-colors">Create</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="text-[#171717] font-medium">URL To Ads</span>
          </div>
          <div className="w-full max-w-[827px]">
            <SmartAdWizard
              onCreativesGenerated={(creatives: unknown[]) => {
                console.log('Generated creatives:', creatives);
              }}
              campaignName={selectedCampaign?.name}
              campaignColor={selectedCampaign?.color}
              onCampaignClear={() => { setSelectedCampaign(null); setCampaignBrief(null); }}
              initialUrl={searchParams.get('url') || undefined}
            />
          </div>
        </div>
      ) : generateTab === 'imageToVideo' ? (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-3 py-6 md:px-6 md:py-12">
          <div className="w-full max-w-[827px] mb-4 flex items-center gap-2 text-sm">
            <Link href="/generate" className="text-[#9CA3AF] hover:text-[#171717] transition-colors">Create</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="text-[#171717] font-medium">Image to Video</span>
          </div>
          <div className="w-full max-w-[827px]">
            <ImageToVideoGenerator />
          </div>
        </div>
      ) : generateTab === 'longform' ? (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-3 py-6 md:px-6 md:py-12">
          <div className="w-full max-w-[827px] mb-4 flex items-center gap-2 text-sm">
            <Link href="/generate" className="text-[#9CA3AF] hover:text-[#171717] transition-colors">Create</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="text-[#171717] font-medium">UGC Gen</span>
          </div>
          <div className="w-full max-w-[827px]">
            <LongFormUGCGenerator />
          </div>
        </div>
      ) : generateTab === 'image' ? (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-3 py-6 md:px-6 md:py-12">
          <div className="w-full max-w-[827px] mb-4 flex items-center gap-2 text-sm">
            <Link href="/generate" className="text-[#9CA3AF] hover:text-[#171717] transition-colors">Create</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="text-[#171717] font-medium">Image Gen</span>
          </div>
          <div className="w-full max-w-[827px]">
            <SingleImageGenerator />
          </div>
        </div>
      ) : generateTab === 'bulk' ? (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-3 py-6 md:px-6 md:py-12">
          <div className="w-full max-w-[827px] mb-4 flex items-center gap-2 text-sm">
            <Link href="/generate" className="text-[#9CA3AF] hover:text-[#171717] transition-colors">Create</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="text-[#171717] font-medium">Bulk Image Gen</span>
          </div>
          <div className="w-full max-w-[827px]">
            <BulkImageGenerator />
          </div>
        </div>
      ) : generateTab === 'videoGen' ? (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-3 py-6 md:px-6 md:py-12">
          <div className="w-full max-w-[827px] mb-4 flex items-center gap-2 text-sm">
            <Link href="/generate" className="text-[#9CA3AF] hover:text-[#171717] transition-colors">Create</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="text-[#171717] font-medium">Video Gen</span>
          </div>
          <div className="w-full max-w-[827px]">
            <VideoGenGenerator />
          </div>
        </div>
      ) : generateTab === 'videoSwap' ? (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-3 py-6 md:px-6 md:py-12">
          <div className="w-full max-w-[827px] mb-4 flex items-center gap-2 text-sm">
            <Link href="/generate" className="text-[#9CA3AF] hover:text-[#171717] transition-colors">Create</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="text-[#171717] font-medium">Motion Swap</span>
          </div>
          <div className="w-full max-w-[827px]">
            <VideoSwapGenerator />
          </div>
        </div>
      ) : generateTab === 'identitySwap' ? (
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-3 py-6 md:px-6 md:py-12">
          <div className="w-full max-w-[827px] mb-4 flex items-center gap-2 text-sm">
            <Link href="/generate" className="text-[#9CA3AF] hover:text-[#171717] transition-colors">Create</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="text-[#171717] font-medium">Identity Swap</span>
          </div>
          <div className="w-full max-w-[827px]">
            <IdentitySwapGenerator />
          </div>
        </div>
      ) : (

      <div className="max-w-7xl mx-auto px-3 py-4 md:px-6 md:py-8">
        {/* Breadcrumb + Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4 text-sm">
            <Link href="/generate" className="text-[#9CA3AF] hover:text-[#171717] transition-colors">Generate</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="text-[#171717] font-medium">{getTabLabel()}</span>
          </div>
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <h1 className="text-3xl font-semibold text-[#171717] tracking-tight mb-2">{getTabLabel()}</h1>
              <p className="text-[#6B7280]">AI-powered content creation tools</p>
            </div>

            {/* Campaign Selector */}
            {userId && (
              <div className="relative">
                {selectedCampaign ? (
                  <div
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl border bg-white"
                    style={{ borderColor: selectedCampaign.color }}
                  >
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: selectedCampaign.color }}
                    />
                    <span className="text-sm font-medium text-[#171717]">{selectedCampaign.name}</span>
                    <button
                      onClick={() => {
                        setSelectedCampaign(null);
                        setCampaignBrief(null);
                      }}
                      className="p-1 hover:bg-[#F9FAFB] rounded-lg transition-all"
                    >
                      <X className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowCampaignPicker(!showCampaignPicker)}
                    className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm font-medium text-[#6B7280] hover:text-[#171717] hover:border-[rgba(34,42,53,0.12)] transition-all"
                  >
                    <FolderKanban className="h-4 w-4" />
                    Add to Campaign
                  </button>
                )}

                {/* Campaign Picker Dropdown */}
                {showCampaignPicker && !selectedCampaign && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setShowCampaignPicker(false)}
                    />
                    <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-xl shadow-lg border border-[rgba(34,42,53,0.06)] z-20 py-2 max-h-64 overflow-y-auto">
                      {campaigns.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-[#6B7280]">
                          No active campaigns.
                          <Link href="/campaigns" className="text-[#171717] font-medium hover:underline ml-1">Create one</Link>
                        </div>
                      ) : (
                        campaigns.map((campaign) => (
                          <button
                            key={campaign.id}
                            onClick={async () => {
                              setSelectedCampaign(campaign);
                              setShowCampaignPicker(false);
                              // Load campaign brief
                              const brief = await getCampaignBrief(campaign.id);
                              setCampaignBrief(brief);
                              // Pre-fill context from campaign
                              if (campaign.product_url && !productDescription) {
                                setProductDescription(`Product: ${campaign.product_url}`);
                              }
                              if (campaign.target_audience && !productDescription) {
                                setProductDescription(prev =>
                                  prev ? `${prev}\nAudience: ${campaign.target_audience}` : `Audience: ${campaign.target_audience}`
                                );
                              }
                            }}
                            className="w-full px-4 py-2.5 text-left hover:bg-[#F9FAFB] flex items-center gap-3 transition-all"
                          >
                            <div
                              className="w-3 h-3 rounded-full flex-shrink-0"
                              style={{ backgroundColor: campaign.color }}
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#171717] truncate">{campaign.name}</p>
                              {campaign.target_audience && (
                                <p className="text-xs text-[#9CA3AF] truncate">{campaign.target_audience}</p>
                              )}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Campaign Context Banner */}
          {selectedCampaign && (selectedCampaign.product_url || selectedCampaign.target_audience) && (
            <div className="mt-4 p-4 bg-white rounded-xl border border-[rgba(34,42,53,0.06)] text-sm">
              <p className="font-medium text-[#171717] mb-1">Campaign Context:</p>
              <div className="text-[#6B7280] space-y-0.5">
                {selectedCampaign.product_url && (
                  <p>Product: <a href={selectedCampaign.product_url} target="_blank" rel="noopener noreferrer" className="text-[#171717] hover:underline">{selectedCampaign.product_url}</a></p>
                )}
                {selectedCampaign.target_audience && (
                  <p>Audience: {selectedCampaign.target_audience}</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bulk Image Generator - moved to centered layout above */}


        {/* Campaign Variation Matrix */}
        {generateTab === 'matrix' && campaignBrief && (
          <div className="space-y-4">
            <div className="bg-[#FDF8F6] rounded-2xl p-5 border border-[#C15F3C]/10">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-[#171717] text-sm mb-1">
                    Campaign: {selectedCampaign?.name}
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    {campaignBrief.headlines?.length || 0} headlines × {campaignBrief.subheadlines?.length || 0} subheadlines × {campaignBrief.ctas?.length || 0} CTAs = {
                      (campaignBrief.headlines?.length || 1) *
                      (campaignBrief.subheadlines?.length || 1) *
                      (campaignBrief.ctas?.length || 1)
                    } possible combinations
                  </p>
                </div>
                <button
                  onClick={() => router.push(`/campaigns/${selectedCampaign?.id}`)}
                  className="px-4 py-2 bg-white border border-[rgba(34,42,53,0.06)] rounded-xl text-sm font-medium text-[#171717] hover:bg-[#F9FAFB] transition-all"
                >
                  Edit Brief
                </button>
              </div>
            </div>
            <VariationMatrixGenerator brief={campaignBrief} />
          </div>
        )}

        {/* Single Image Generator - moved to centered layout above */}

        {/* Video Deconstructor */}
        {generateTab === 'deconstruct' && (
          <div className="grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3">
              <VideoDeconstructor
                onPromptGenerated={(prompt) => {
                  setGeneratedPrompt(prompt);
                  setScript(prompt);
                }}
              />
            </div>
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-[#FDF8F6] rounded-2xl p-5 border border-[#C15F3C]/10">
                <h3 className="font-semibold text-[#171717] text-sm mb-3">FUMOMZI Protocol</h3>
                <p className="text-xs text-[#6B7280] mb-3">
                  Advanced frame-by-frame video analysis for precise AI reconstruction.
                </p>
                <ul className="text-xs text-[#6B7280] space-y-1.5">
                  <li>• Captures simultaneous body movements</li>
                  <li>• Hands, head, eyes, brows, mouth analysis</li>
                  <li>• Script extraction with timing</li>
                  <li>• Generates reconstruction prompts</li>
                </ul>
              </div>
              <div className="bg-[#F3F4F6] rounded-2xl p-5 border border-[rgba(34,42,53,0.06)]">
                <h3 className="font-semibold text-[#171717] text-sm mb-3">How It Works</h3>
                <ol className="text-xs text-[#374151] space-y-1.5 list-decimal list-inside">
                  <li>Paste a video URL or upload a video file</li>
                  <li>Select analysis depth (quick, standard, or detailed)</li>
                  <li>Choose focus areas (hands, face, body, etc.)</li>
                  <li>Get frame-by-frame movement breakdown</li>
                  <li>Copy the reconstruction prompt for AI video generation</li>
                </ol>
              </div>
              <div className="bg-[#F3F4F6] rounded-2xl p-5 border border-[rgba(34,42,53,0.06)]">
                <h3 className="font-semibold text-[#171717] text-sm mb-3">Best For</h3>
                <ul className="text-xs text-[#374151] space-y-1.5">
                  <li>• Recreating winning ad formats</li>
                  <li>• Analyzing competitor videos</li>
                  <li>• Learning movement patterns for AI</li>
                  <li>• Creating consistent character actions</li>
                </ul>
              </div>
            </div>
          </div>
        )}


        {/* Video Generation - moved to centered layout above */}
      </div>
      )}
      </AppLayout>
    </AuthGuard>
  );
}

