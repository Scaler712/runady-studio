'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ChevronRight, ChevronDown, Video, Image, Wand2, Clock,
  Sparkles, GitBranch, ScanFace, Globe, CalendarDays,
  Zap, BookOpen, CreditCard, Users, Settings, ArrowLeft,
  Palette, Megaphone, Share2, Play, Layers, Mic, Scissors,
  Search, Menu, X,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────
interface DocSection {
  id: string;
  title: string;
  icon?: React.ReactNode;
  children?: { id: string; title: string }[];
}

// ─── Table of Contents ───────────────────────────────────────
const SECTIONS: DocSection[] = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    icon: <BookOpen className="w-4 h-4" />,
    children: [
      { id: 'overview', title: 'Platform Overview' },
      { id: 'first-video', title: 'Create Your First Video' },
      { id: 'byok-explained', title: 'Bring Your Own Keys' },
    ],
  },
  {
    id: 'generation-tools',
    title: 'Generation Tools',
    icon: <Wand2 className="w-4 h-4" />,
    children: [
      { id: 'ugc-gen', title: 'UGC Video Generator' },
      { id: 'video-gen', title: 'Video Generator' },
      { id: 'image-gen', title: 'Image Generator' },
      { id: 'smart-ads', title: 'URL To Ads' },
      { id: 'image-to-video', title: 'Image to Video' },
      { id: 'bulk-image', title: 'Bulk Image Gen' },
    ],
  },
  {
    id: 'swap-tools',
    title: 'Swap Tools',
    icon: <ScanFace className="w-4 h-4" />,
    children: [
      { id: 'identity-swap', title: 'Identity Swap' },
      { id: 'motion-swap', title: 'Motion Swap' },
      { id: 'video-deconstructor', title: 'Video Deconstructor' },
    ],
  },
  {
    id: 'post-production',
    title: 'Post-Production',
    icon: <Scissors className="w-4 h-4" />,
    children: [
      { id: 'upscale', title: 'Upscale & Enhance' },
      { id: 'captions', title: 'AI Captions' },
      { id: 'lipsync-models', title: 'Lipsync Models' },
      { id: 'voice-tts', title: 'Voice & TTS' },
    ],
  },
  {
    id: 'workflows',
    title: 'Workflows',
    icon: <GitBranch className="w-4 h-4" />,
    children: [
      { id: 'workflow-basics', title: 'Workflow Basics' },
      { id: 'node-catalog', title: 'Node Catalog' },
      { id: 'scheduling', title: 'Scheduling & Automation' },
      { id: 'workflow-examples', title: 'Example Pipelines' },
    ],
  },
  {
    id: 'content-management',
    title: 'Content & Distribution',
    icon: <Share2 className="w-4 h-4" />,
    children: [
      { id: 'library', title: 'Library' },
      { id: 'community', title: 'Community' },
    ],
  },
  {
    id: 'account',
    title: 'Account & Billing',
    icon: <Settings className="w-4 h-4" />,
    children: [
      { id: 'pricing', title: 'Billing' },
      { id: 'api-providers', title: 'Supported Providers' },
      { id: 'team', title: 'Teams & Workspaces' },
      { id: 'brand-kit', title: 'Brand Kit' },
      { id: 'campaigns', title: 'Campaigns' },
      { id: 'api-keys', title: 'API Keys' },
    ],
  },
  {
    id: 'prompting',
    title: 'Prompting Guide',
    icon: <Zap className="w-4 h-4" />,
    children: [
      { id: 'prompt-basics', title: 'Prompt Fundamentals' },
      { id: 'video-prompts', title: 'Video Prompts' },
      { id: 'image-prompts', title: 'Image Prompts' },
      { id: 'model-tips', title: 'Model-Specific Tips' },
    ],
  },
];

// ─── Sidebar ─────────────────────────────────────────────────
function DocsSidebar({
  activeSection,
  onNavigate,
  mobileOpen,
  onCloseMobile,
}: {
  activeSection: string;
  onNavigate: (id: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    'getting-started': true,
    'generation-tools': true,
  });

  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/30 z-40 md:hidden" onClick={onCloseMobile} />
      )}
      <aside
        className={`fixed md:sticky top-0 left-0 h-screen w-64 bg-white border-r border-[rgba(34,42,53,0.06)] overflow-y-auto z-50 transition-transform md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-[rgba(34,42,53,0.06)]">
          <Link href="/dashboard" className="flex items-center gap-2 text-[13px] text-[#9CA3AF] hover:text-[#171717] transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to app
          </Link>
          <h1 className="text-[16px] font-semibold text-[#171717] mt-3">Documentation</h1>
        </div>

        <nav className="p-3">
          {SECTIONS.map((section) => (
            <div key={section.id} className="mb-1">
              <button
                onClick={() => {
                  toggleExpand(section.id);
                  onNavigate(section.id);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-[#F9FAFB] transition-colors"
              >
                <span className="text-[#9CA3AF]">{section.icon}</span>
                <span className="text-[13px] font-medium text-[#171717] flex-1">{section.title}</span>
                {section.children && (
                  <span className="text-[#D1D5DB]">
                    {expanded[section.id] ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  </span>
                )}
              </button>
              {expanded[section.id] && section.children && (
                <div className="ml-6 mt-0.5 space-y-0.5">
                  {section.children.map((child) => (
                    <button
                      key={child.id}
                      onClick={() => {
                        onNavigate(child.id);
                        onCloseMobile();
                      }}
                      className={`w-full text-left px-2 py-1 rounded-md text-[12px] transition-colors ${
                        activeSection === child.id
                          ? 'bg-[#F3F4F6] text-[#171717] font-medium'
                          : 'text-[#6B7280] hover:text-[#171717] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      {child.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}

// ─── Reusable doc components ─────────────────────────────────
function Section({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-8 mb-16">
      {children}
    </section>
  );
}

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="text-xl font-semibold text-[#171717] mb-4 tracking-tight">{children}</h2>;
}

function H3({ id, children }: { id?: string; children: React.ReactNode }) {
  return <h3 id={id} className="text-[16px] font-semibold text-[#171717] mb-3 mt-8 scroll-mt-8">{children}</h3>;
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-[14px] text-[#374151] leading-relaxed mb-4">{children}</p>;
}

function Callout({ type = 'info', children }: { type?: 'info' | 'tip' | 'warning'; children: React.ReactNode }) {
  const styles = {
    info: 'bg-blue-50 border-blue-200 text-blue-800',
    tip: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    warning: 'bg-amber-50 border-amber-200 text-amber-800',
  };
  const labels = { info: 'Note', tip: 'Pro Tip', warning: 'Important' };
  return (
    <div className={`rounded-xl border px-4 py-3 mb-4 ${styles[type]}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wider">{labels[type]}</span>
      <div className="text-[13px] mt-1 leading-relaxed">{children}</div>
    </div>
  );
}


function StepList({ steps }: { steps: string[] }) {
  return (
    <ol className="space-y-2 mb-4">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-3 text-[14px] text-[#374151]">
          <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#171717] text-white text-[12px] font-medium flex items-center justify-center">
            {i + 1}
          </span>
          <span className="pt-0.5">{step}</span>
        </li>
      ))}
    </ol>
  );
}

// ─── Main Page ───────────────────────────────────────────────
export default function DocsPage() {
  const [activeSection, setActiveSection] = useState('overview');
  const [mobileNav, setMobileNav] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  const handleNavigate = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Track active section on scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-80px 0px -70% 0px' }
    );

    const sections = document.querySelectorAll('section[id], h3[id]');
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex min-h-screen bg-white">
      <DocsSidebar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        mobileOpen={mobileNav}
        onCloseMobile={() => setMobileNav(false)}
      />

      {/* Mobile header */}
      <div className="fixed top-0 left-0 right-0 z-30 md:hidden bg-white border-b border-[rgba(34,42,53,0.06)] px-4 py-3 flex items-center justify-between">
        <button onClick={() => setMobileNav(true)} className="p-1">
          <Menu className="w-5 h-5 text-[#6B7280]" />
        </button>
        <span className="text-[14px] font-semibold text-[#171717]">Docs</span>
        <div className="w-7" />
      </div>

      {/* Content */}
      <main ref={contentRef} className="flex-1 max-w-3xl mx-auto px-6 md:px-10 py-8 md:py-12 mt-12 md:mt-0">

        {/* ═══════════════════════════════════════════════════ */}
        {/* GETTING STARTED */}
        {/* ═══════════════════════════════════════════════════ */}

        <Section id="getting-started">
          <H2>Getting Started</H2>
        </Section>

        <Section id="overview">
          <H3 id="overview">Platform Overview</H3>
          <P>
            Runady is an AI content creation platform built for marketers, creators, and agencies who need high-quality
            video and image content at scale. Generate UGC-style videos, product ads, social media content, and more
            using the latest AI models from OpenAI, Google, Runway, and others.
          </P>
          <P>
            The platform is organized into three core areas:
          </P>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
            {[
              { icon: <Wand2 className="w-4 h-4" />, title: 'Create', desc: 'Generate videos, images, and ads with 10+ AI tools' },
              { icon: <GitBranch className="w-4 h-4" />, title: 'Automate', desc: 'Build workflows that connect AI models into pipelines' },
              { icon: <Share2 className="w-4 h-4" />, title: 'Export', desc: 'Download your content in optimized formats for every platform' },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-[rgba(34,42,53,0.06)] p-4">
                <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] flex items-center justify-center mb-2 text-[#6B7280]">
                  {item.icon}
                </div>
                <p className="text-[13px] font-medium text-[#171717]">{item.title}</p>
                <p className="text-[12px] text-[#6B7280] mt-0.5">{item.desc}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="first-video">
          <H3 id="first-video">Create Your First Video</H3>
          <P>The fastest way to create a video is with the UGC Generator. Here&apos;s how:</P>
          <StepList steps={[
            'Go to Generate and select UGC Gen from the tool picker.',
            'Upload an avatar image (or choose from your saved characters). This is the face that will appear in the video.',
            'Write your script or paste existing copy. Keep it under 60 seconds for best results.',
            'Choose a voice from the voice library. You can preview voices before selecting.',
            'Select a lipsync model. We recommend Veed Fabric 1.0 for the best quality.',
            'Click Generate. Your video will be ready in 1-3 minutes.',
            'Use the post-generation actions to upscale, add captions, or share to the community.',
          ]} />
          <Callout type="tip">
            For your first video, use Sync 2.0 — it&apos;s fast and produces great quality. Once you&apos;re comfortable, try OmniHuman 1.5 for the most realistic lip movements.
          </Callout>
        </Section>

        <Section id="byok-explained">
          <H3 id="byok-explained">Bring Your Own Keys</H3>
          <P>
            Runady uses a Bring Your Own Key (BYOK) model. You connect your own API keys from providers like OpenAI, Anthropic,
            Kling, ElevenLabs, and others. Usage costs go directly to those providers at their published rates — Runady does not
            add any markup on API calls.
          </P>
          <Callout type="info">
            AI generation costs (video, image, voice) are billed directly by each provider through your own API keys. Add your keys in Settings &rarr; API Keys.
          </Callout>
        </Section>

        {/* ═══════════════════════════════════════════════════ */}
        {/* GENERATION TOOLS */}
        {/* ═══════════════════════════════════════════════════ */}

        <Section id="generation-tools">
          <H2>Generation Tools</H2>
          <P>Runady includes 10+ AI generation tools, each designed for a specific content creation workflow.</P>
        </Section>

        <Section id="ugc-gen">
          <H3 id="ugc-gen">UGC Video Generator</H3>
          <P>
            The UGC Generator is the flagship tool for creating talking-head style content. It combines an avatar image,
            a script, and a voice to produce a realistic video of your AI character speaking directly to camera.
          </P>
          <P><strong>Inputs:</strong></P>
          <ul className="list-disc list-inside text-[14px] text-[#374151] space-y-1 mb-4">
            <li><strong>Actor image</strong> — Upload a photo or select from your saved characters</li>
            <li><strong>Script</strong> — The text your character will speak (under 60s recommended)</li>
            <li><strong>Voice</strong> — Choose from ElevenLabs, MiniMax, or Kokoro voices</li>
            <li><strong>Lipsync model</strong> — Controls mouth animation quality and realism</li>
          </ul>
          <P><strong>Supported lipsync models:</strong> Lipsync.dev (free), PixVerse, Sync 2.0, Sync 2.0 Pro, Veed Fabric 1.0, OmniHuman 1.5</P>
          <Callout type="tip">
            Write scripts in a conversational tone. Short sentences work best. Start with a hook in the first 3 seconds — &quot;You won&apos;t believe what just happened&quot; performs better than &quot;Hey guys, today I want to talk about...&quot;
          </Callout>
        </Section>

        <Section id="video-gen">
          <H3 id="video-gen">Video Generator</H3>
          <P>
            The multi-model video generator supports text-to-video, image-to-video, and video-to-video across all major
            AI providers. Choose the right model for your use case.
          </P>
          <P><strong>When to use which model:</strong></P>
          <div className="space-y-2 mb-4">
            {[
              { model: 'Veo 3.1', use: 'Highest quality, includes AI-generated audio. Best for hero content.' },
              { model: 'Kling 3.0 Pro', use: 'Excellent character consistency and motion. Best for people in videos.' },
              { model: 'Runway Gen 4', use: 'Fast, affordable. Best for quick iterations and testing.' },
              { model: 'Hailuo 2.3', use: 'Good balance of quality and speed. Built-in prompt optimizer.' },
              { model: 'Seedance 1.5', use: 'Natural motion, good for dance/movement content.' },
            ].map((item) => (
              <div key={item.model} className="flex gap-3 text-[13px]">
                <span className="font-medium text-[#171717] w-32 flex-shrink-0">{item.model}</span>
                <span className="text-[#6B7280]">{item.use}</span>
              </div>
            ))}
          </div>
          <P><strong>Supported models:</strong> Kling 3.0 Standard/Pro, Veo 3.1, Veo 3.1 Fast, Runway Gen 4, Hailuo 2.3 Fast, Seedance 1.5 Pro. Costs are billed by each provider through your API keys.</P>
        </Section>

        <Section id="image-gen">
          <H3 id="image-gen">Image Generator</H3>
          <P>
            Generate AI images from text prompts with optional reference image input. Supports multiple aspect ratios
            and resolutions up to 4K.
          </P>
          <P><strong>Supported models:</strong> FLUX Schnell, GPT Image 1.5, Grok Imagine, Nano Banana, Recraft 4, Nano Banana 2, Ideogram v3, GPT Image 1, Nano Banana Pro, Recraft 4 Pro</P>
          <Callout type="tip">
            Start with FLUX Schnell for quick iterations, then use Nano Banana 2 or Recraft 4 for your final output. Include specific details about lighting, camera angle, and style in your prompts.
          </Callout>
        </Section>

        <Section id="smart-ads">
          <H3 id="smart-ads">URL To Ads</H3>
          <P>
            Paste any product URL and the AI will analyze the page, then generate multiple ad creatives with copy and images.
            Uses angle frameworks and visual styles to produce varied ad concepts.
          </P>
          <StepList steps={[
            'Paste your product URL (or describe the product manually).',
            'Select your industry and target audience.',
            'Choose angle patterns — these determine the creative approach (Problem-Solution, Lifestyle, Testimonial, etc.).',
            'Pick visual styles for the generated images.',
            'Set how many variations per angle.',
            'Generate — you\'ll get headlines, primary text, CTAs, and images for each variation.',
          ]} />
          <Callout type="tip">
            Select 2-3 different angles and 1-2 visual styles for the best variety without overwhelming results. The AI works best with live product pages that have good descriptions and images.
          </Callout>
        </Section>

        <Section id="image-to-video">
          <H3 id="image-to-video">Image to Video</H3>
          <P>
            Animate any still image using one of 6 animation presets. Great for bringing product photos, character images,
            and lifestyle shots to life.
          </P>
          <P><strong>Animation styles:</strong> Subtle Motion, Dynamic, Cinematic, Product Spin, Zoom In, Parallax</P>
          <P><strong>Duration options:</strong> 5s, 10s, 15s</P>
          <P><strong>Models:</strong> Kling 1.6 Pro, Wan Image-to-Video, Runway Gen-3</P>
        </Section>

        <Section id="bulk-image">
          <H3 id="bulk-image">Bulk Image Gen</H3>
          <P>
            Generate up to 50 images in parallel with different prompts but the same model and settings.
            Perfect for A/B testing ad creatives or producing batches of content variations.
          </P>
          <Callout type="tip">
            Use the built-in prompt templates (headshot, lifestyle, close-up, office, outdoor) as starting points,
            then customize with your product details.
          </Callout>
        </Section>

        {/* ═══════════════════════════════════════════════════ */}
        {/* SWAP TOOLS */}
        {/* ═══════════════════════════════════════════════════ */}

        <Section id="swap-tools">
          <H2>Swap Tools</H2>
        </Section>

        <Section id="identity-swap">
          <H3 id="identity-swap">Identity Swap</H3>
          <P>
            Scrape images from any Instagram profile, then generate new images with your AI avatar in the same
            poses and settings. Recreate influencer-style content with your own branded character.
          </P>
          <StepList steps={[
            'Enter an Instagram profile URL (or upload images directly).',
            'Select which images to use as reference.',
            'Load your avatar from saved characters.',
            'The AI analyzes each pose and setting, then generates your avatar in the same context.',
          ]} />
        </Section>

        <Section id="motion-swap">
          <H3 id="motion-swap">Motion Swap</H3>
          <P>
            Takes any video (from Instagram, upload, or URL) and replaces the person with your AI avatar while
            preserving the original motion and movement. Uses Kling 3.0 Elements motion control.
          </P>
          <Callout type="warning">
            Motion Swap can take up to 15 minutes due to Kling V3 cold start times. The quality is excellent but plan accordingly.
          </Callout>
        </Section>

        <Section id="video-deconstructor">
          <H3 id="video-deconstructor">Video Deconstructor</H3>
          <P>
            Analyzes any video frame-by-frame using the FUMOMZI Protocol — mapping simultaneous body movements
            (Face, Upper body, Mouth, Orientation, Movement, Zoom, Intent) at each timestamp. Outputs a complete
            reconstruction prompt for AI video generation.
          </P>
          <P><strong>Analysis options:</strong> Quick, Standard, or Detailed depth. Focus on Hands, Face, Body, Camera, Lighting, Audio, or All.</P>
          <Callout type="tip">
            Use this to analyze winning competitor ads, then recreate them with your own character and script. The FUMOMZI breakdown gives you a shot-by-shot plan.
          </Callout>
        </Section>

        {/* ═══════════════════════════════════════════════════ */}
        {/* POST-PRODUCTION */}
        {/* ═══════════════════════════════════════════════════ */}

        <Section id="post-production">
          <H2>Post-Production</H2>
        </Section>

        <Section id="upscale">
          <H3 id="upscale">Upscale & Enhance</H3>
          <P>
            After generating content, use the post-generation action bar to enhance it. Available on every generator result.
          </P>
          <P><strong>Available:</strong> ESRGAN Upscale (2x/4x), Topaz AI Upscale, Video Enhancement (WaveSpeed). Costs are billed by each provider through your API keys.</P>
        </Section>

        <Section id="captions">
          <H3 id="captions">AI Captions</H3>
          <P>
            Add automatic captions to any video using Mirage AI. Captions are generated from the audio track using
            Whisper transcription, then overlaid with customizable styling.
          </P>
          <P><strong>Provider:</strong> Mirage AI (billed through your API key)</P>
          <Callout type="tip">
            Always add captions to social media videos — 85% of Facebook videos are watched without sound. Captions can increase engagement by up to 80%.
          </Callout>
        </Section>

        <Section id="lipsync-models">
          <H3 id="lipsync-models">Lipsync Models Compared</H3>
          <div className="rounded-xl border border-[rgba(34,42,53,0.06)] overflow-hidden mb-4">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="bg-[#F9FAFB]">
                  <th className="text-left px-4 py-2 font-medium text-[#6B7280]">Model</th>
                  <th className="text-left px-4 py-2 font-medium text-[#6B7280]">Input</th>
                  <th className="text-left px-4 py-2 font-medium text-[#6B7280]">Best For</th>
                  <th className="text-right px-4 py-2 font-medium text-[#6B7280]">Cost</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Lipsync.dev', 'Video', 'Testing & drafts', 'FREE'],
                  ['PixVerse', 'Video', 'Clean results, minimal artifacts', '8 cr/s'],
                  ['Sync 2.0', 'Video', 'Fast, high quality on existing video', '6 cr/s'],
                  ['Sync 2.0 Pro', 'Video', 'Best accuracy on existing video', '12 cr/s'],
                  ['Veed Fabric 1.0', 'Image', 'Recommended default, great quality', '8 cr/s'],
                  ['OmniHuman 1.5', 'Image', 'Most realistic, best expressions', '16 cr/s'],
                ].map(([model, input, best, cost], i) => (
                  <tr key={i} className="border-t border-[rgba(34,42,53,0.06)]">
                    <td className="px-4 py-2 font-medium text-[#171717]">{model}</td>
                    <td className="px-4 py-2 text-[#6B7280]">{input}</td>
                    <td className="px-4 py-2 text-[#6B7280]">{best}</td>
                    <td className="px-4 py-2 text-right text-[#6B7280] tabular-nums">{cost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="voice-tts">
          <H3 id="voice-tts">Voice & Text-to-Speech</H3>
          <P>
            Generate voiceovers from text using multiple TTS providers. Preview voices before selecting.
          </P>
          <P><strong>Supported providers:</strong> Kokoro, MiniMax, ElevenLabs Flash v2.5, ElevenLabs Multilingual. Costs are billed by each provider through your API keys.</P>
          <P>
            You can also clone voices using ElevenLabs or MiniMax. Upload a voice sample and create a custom voice
            for consistent character voiceovers.
          </P>
        </Section>

        {/* ═══════════════════════════════════════════════════ */}
        {/* WORKFLOWS */}
        {/* ═══════════════════════════════════════════════════ */}

        <Section id="workflows">
          <H2>Workflows</H2>
        </Section>

        <Section id="workflow-basics">
          <H3 id="workflow-basics">Workflow Basics</H3>
          <P>
            Workflows are visual pipelines that connect AI tools together. Think of them like Zapier or n8n, but
            built specifically for AI content production. Each node performs one action, and nodes connect to pass
            data downstream.
          </P>
          <StepList steps={[
            'Go to Workflows and click Create Workflow.',
            'Add a Runner node — this is where every workflow starts.',
            'Connect generation nodes (LLM, Image, Video, TTS, etc.).',
            'Connect outputs to inputs by dragging between node handles.',
            'Click Run to execute manually, or set up a schedule for automation.',
          ]} />
          <Callout type="info">
            You can reference outputs from any upstream node using the variable picker. For example, an LLM node&apos;s output can feed into a TTS node&apos;s script input.
          </Callout>
        </Section>

        <Section id="node-catalog">
          <H3 id="node-catalog">Node Catalog</H3>
          <P>Runady workflows include 46 node types across 6 categories:</P>
          <div className="space-y-4 mb-4">
            {[
              { cat: 'Control', nodes: 'Runner, Loop, Conditional, Delay, Webhook, Approval Gate, Chat, Group' },
              { cat: 'Input', nodes: 'Media (image/video upload), Text Note, File (PDF/TXT/DOCX)' },
              { cat: 'Scraping', nodes: 'Content Reference, YouTube Scraper, TikTok Scraper, Instagram Scraper, Web Scraper' },
              { cat: 'Generation', nodes: 'LLM, Image Gen, Video Gen, Audio/TTS, Script Generator, Smart Ads, AI Agent, UGC Generator, Clone Video, Remake Video, Identity Swap' },
              { cat: 'Processing', nodes: 'Lipsync, Face Swap, Assembly, Audio+Video merge, Voice Isolate, Voice Clone, Image Upscaler, Video Extend, Mirage AI (captions), Text Splitter' },
              { cat: 'Output', nodes: 'Export (save to library), Webhook' },
            ].map((group) => (
              <div key={group.cat}>
                <p className="text-[13px] font-medium text-[#171717]">{group.cat}</p>
                <p className="text-[13px] text-[#6B7280] mt-0.5">{group.nodes}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="scheduling">
          <H3 id="scheduling">Scheduling & Automation</H3>
          <P>
            Workflows can run on a schedule. Set up the Runner node with one of these options:
          </P>
          <ul className="list-disc list-inside text-[14px] text-[#374151] space-y-1 mb-4">
            <li><strong>Daily</strong> — Run at a specific time every day</li>
            <li><strong>Specific days</strong> — Choose which days of the week</li>
            <li><strong>Interval</strong> — Every N minutes or hours</li>
            <li><strong>Manual</strong> — Only when you click Run</li>
          </ul>
          <Callout type="tip">
            Combine a scheduled workflow with export to fully automate your content pipeline:
            generate fresh content daily without lifting a finger.
          </Callout>
        </Section>

        <Section id="workflow-examples">
          <H3 id="workflow-examples">Example Pipelines</H3>
          <P><strong>Daily UGC Pipeline (estimated ~250 cr/run):</strong></P>
          <div className="rounded-xl bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] p-4 mb-4 text-[13px] text-[#374151] font-mono">
            Runner (daily 9am) → LLM (write script) → TTS (generate voice) → UGC Generator (lipsync) → Mirage (add captions) → Export
          </div>
          <P><strong>Competitor Analysis Pipeline:</strong></P>
          <div className="rounded-xl bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] p-4 mb-4 text-[13px] text-[#374151] font-mono">
            Runner → Instagram Scraper (competitor URL) → LLM (analyze content) → Image Gen (recreate style) → Export
          </div>
          <P><strong>Bulk Ad Creative Pipeline:</strong></P>
          <div className="rounded-xl bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] p-4 mb-4 text-[13px] text-[#374151] font-mono">
            Runner → Web Scraper (product page) → Smart Ads (generate creatives) → Loop (for each creative) → Image Gen → Export
          </div>
        </Section>

        {/* ═══════════════════════════════════════════════════ */}
        {/* CONTENT MANAGEMENT */}
        {/* ═══════════════════════════════════════════════════ */}

        <Section id="content-management">
          <H2>Content & Distribution</H2>
        </Section>

        <Section id="library">
          <H3 id="library">Library</H3>
          <P>
            All generated content automatically saves to your Library. You can also upload your own media.
            Filter by type (video, image, audio), view (all, generated, uploaded), and sort by date.
          </P>
          <P>
            From the Library, you can preview, download, or delete any item. Each item shows the model used,
            prompt, and file size.
          </P>
        </Section>

        <Section id="community">
          <H3 id="community">Community</H3>
          <P>
            Share your best creations with the Runady community for inspiration. Browse what others are creating,
            like and save posts, and filter by category.
          </P>
          <P>
            <strong>Privacy controls:</strong> Content is private by default. Only you decide what to share.
            You choose whether to show your name, the prompt used, or the AI model.
          </P>
        </Section>

        {/* ═══════════════════════════════════════════════════ */}
        {/* ACCOUNT */}
        {/* ═══════════════════════════════════════════════════ */}

        <Section id="account">
          <H2>Account & Billing</H2>
        </Section>

        <Section id="pricing">
          <H3 id="pricing">Billing</H3>
          <P>
            Billing is optional and off by default. When the server has no Stripe key configured, the app runs in
            self-hosted mode and every workspace has every feature. Operators who want paid plans can set the Stripe
            environment variables described in the README.
          </P>
        </Section>

        <Section id="api-providers">
          <H3 id="api-providers">Supported Providers</H3>
          <P>Runady integrates with the following AI providers. Add your API keys in Settings &rarr; API Keys to enable each provider.</P>
          <ul className="list-disc list-inside text-[14px] text-[#374151] space-y-2 mb-4">
            <li><strong>OpenAI</strong> — GPT-4o vision/analysis, GPT Image 1/1.5</li>
            <li><strong>Anthropic</strong> — Claude for script writing, copywriting engine, video prompt engine</li>
            <li><strong>Kling (Kuaishou)</strong> — Video generation (3.0 Standard/Pro, 2.6 Pro), motion control, lipsync</li>
            <li><strong>Google (Veo)</strong> — Veo 3.1 / 3.1 Fast video generation</li>
            <li><strong>Runway</strong> — Gen 4, Aleph video generation</li>
            <li><strong>ElevenLabs</strong> — Text-to-speech (Flash, multilingual voices)</li>
            <li><strong>MiniMax</strong> — Text-to-speech, Hailuo 2.3 video</li>
            <li><strong>Kie.ai</strong> — Nano Banana image generation, Seedance video</li>
            <li><strong>Apify</strong> — Instagram scraping for Identity Swap and Video Swap</li>
            <li><strong>Mirage</strong> — AI captions overlay</li>
            <li><strong>Topaz</strong> — AI upscaling</li>
          </ul>
          <Callout type="info">
            You only need keys for the providers you want to use. Most workflows require at minimum an OpenAI or Anthropic key for script generation, plus one video/image provider.
          </Callout>
        </Section>

        <Section id="team">
          <H3 id="team">Teams & Workspaces</H3>
          <P>
            Workspaces support team members with role-based access: Owner, Admin, and Member.
            Invite team members by email from Settings → Workspace.
          </P>
          <P>
            All content and workflows are shared within a workspace. Each team member
            has their own login and shares the workspace&apos;s API keys and resources.
          </P>
        </Section>

        <Section id="brand-kit">
          <H3 id="brand-kit">Brand Kit</H3>
          <P>
            Store your brand identity for consistent content generation. Configure logo, colors, fonts, brand voice,
            target audience, industry, and language. Multiple brand kits supported — set one as default.
          </P>
          <P><strong>Available fonts:</strong> Inter, Roboto, Open Sans, Lato, Montserrat, Poppins, Playfair Display, Merriweather, Source Sans Pro, Raleway</P>
          <P><strong>Languages:</strong> English (US/UK), Spanish, French, German, Portuguese, Italian, Dutch, Japanese, Korean, Chinese, Arabic</P>
        </Section>

        <Section id="campaigns">
          <H3 id="campaigns">Campaigns</H3>
          <P>
            Organize content around a specific product or goal. Campaigns track daily stats (scripts, productions,
            posts), set daily quotas, and can be linked to workflows.
          </P>
          <P>
            Generate campaign briefs with headlines, subheadlines, and CTAs that power the Campaign Matrix generator
            for systematic A/B testing.
          </P>
        </Section>

        <Section id="api-keys">
          <H3 id="api-keys">API Keys</H3>
          <P>
            Connect your third-party API keys in Settings &rarr; API Keys. Each provider key enables a different set of tools.
            Keys are stored securely and scoped to your workspace.
          </P>
        </Section>

        {/* ═══════════════════════════════════════════════════ */}
        {/* PROMPTING GUIDE */}
        {/* ═══════════════════════════════════════════════════ */}

        <Section id="prompting">
          <H2>Prompting Guide</H2>
          <P>The quality of your output depends heavily on the quality of your prompts. Here&apos;s how to get the best results.</P>
        </Section>

        <Section id="prompt-basics">
          <H3 id="prompt-basics">Prompt Fundamentals</H3>
          <P>Every good prompt has these elements:</P>
          <ul className="list-disc list-inside text-[14px] text-[#374151] space-y-2 mb-4">
            <li><strong>Subject</strong> — Who or what is in the scene (a young woman, a product, a cat)</li>
            <li><strong>Action</strong> — What they&apos;re doing (walking, speaking to camera, holding a product)</li>
            <li><strong>Setting</strong> — Where it takes place (modern kitchen, outdoor cafe, studio)</li>
            <li><strong>Style</strong> — Visual treatment (cinematic, documentary, social media, editorial)</li>
            <li><strong>Technical</strong> — Camera details (close-up, medium shot, tracking shot, natural lighting)</li>
          </ul>
          <Callout type="tip">
            Be specific. &quot;A woman in a kitchen&quot; produces generic results. &quot;A 28-year-old woman with curly brown hair, wearing a cream linen apron, standing in a sunlit modern kitchen with marble countertops, medium shot, natural window light&quot; produces exactly what you want.
          </Callout>
        </Section>

        <Section id="video-prompts">
          <H3 id="video-prompts">Video Prompts</H3>
          <P>Video prompts should describe motion, not just a still frame. Include:</P>
          <ul className="list-disc list-inside text-[14px] text-[#374151] space-y-1 mb-4">
            <li>Camera movement (slowly panning left, static, dolly in)</li>
            <li>Subject movement (turns to face camera, picks up product, smiles)</li>
            <li>Temporal progression (starts with close-up, then pulls back to reveal)</li>
            <li>Mood/energy (calm and serene, energetic and fast-paced)</li>
          </ul>
          <div className="rounded-xl bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] p-4 mb-4">
            <p className="text-[11px] text-[#9CA3AF] font-medium uppercase tracking-widest mb-2">Example prompt</p>
            <p className="text-[13px] text-[#374151] leading-relaxed">
              A confident young man in a fitted black t-shirt, sitting at a clean white desk in a modern apartment.
              He looks directly into the camera and starts speaking enthusiastically, gesturing with his hands.
              Medium close-up shot, shallow depth of field, warm natural lighting from a window on the left.
              The camera slowly pushes in as he speaks. Documentary style, authentic and relatable energy.
            </p>
          </div>
        </Section>

        <Section id="image-prompts">
          <H3 id="image-prompts">Image Prompts</H3>
          <P>For images, focus on composition and detail:</P>
          <div className="rounded-xl bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] p-4 mb-4">
            <p className="text-[11px] text-[#9CA3AF] font-medium uppercase tracking-widest mb-2">Product photo prompt</p>
            <p className="text-[13px] text-[#374151] leading-relaxed">
              Minimalist product photography of a matte black smart water bottle on a white marble surface.
              Soft studio lighting with gentle shadow. Small succulent plant and a folded gray towel in the background,
              slightly out of focus. Clean, premium, editorial style. Shot with a 85mm lens, f/2.8.
            </p>
          </div>
          <div className="rounded-xl bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] p-4 mb-4">
            <p className="text-[11px] text-[#9CA3AF] font-medium uppercase tracking-widest mb-2">UGC-style selfie prompt</p>
            <p className="text-[13px] text-[#374151] leading-relaxed">
              iPhone selfie of a smiling 25-year-old woman with long dark hair, holding a skincare product next to her face.
              Bathroom mirror background with warm ring light. Authentic, unfiltered look. Instagram story aesthetic.
              Slightly imperfect framing for authenticity.
            </p>
          </div>
        </Section>

        <Section id="model-tips">
          <H3 id="model-tips">Model-Specific Tips</H3>
          <div className="space-y-4 mb-4">
            {[
              { model: 'Kling 3.0', tips: 'Best for character consistency and natural human motion. Great for multi-shot videos. The Pro version handles complex scenes better.' },
              { model: 'Veo 3.1', tips: 'Highest overall quality with AI-generated audio. Prompts can be more conversational. The Quality tier is worth the cost for hero content.' },
              { model: 'Runway Gen 4', tips: 'Fast and affordable. Good for iteration. Works well with image-to-video. Less reliable for complex human motion.' },
              { model: 'Nano Banana (images)', tips: 'Great for photorealistic portraits and product shots. Include camera lens specs for best results. Version 2 handles text in images better.' },
              { model: 'Recraft 4', tips: 'Excellent for graphic design, logos, and illustrations. The Pro version produces near-commercial-quality designs.' },
            ].map((item) => (
              <div key={item.model} className="rounded-xl border border-[rgba(34,42,53,0.06)] p-4">
                <p className="text-[13px] font-medium text-[#171717] mb-1">{item.model}</p>
                <p className="text-[13px] text-[#6B7280]">{item.tips}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* Footer */}
        <div className="border-t border-[rgba(34,42,53,0.06)] pt-8 mt-16 text-center">
          <p className="text-[13px] text-[#9CA3AF]">
            Need help? Reach out to our team or check the{' '}
            <Link href="/community" className="text-[#171717] hover:underline">Community</Link>
            {' '}for inspiration.
          </p>
        </div>

      </main>
    </div>
  );
}
