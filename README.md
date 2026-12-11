<div align="center">

<h1>Runady</h1>

<p><b>The free, open-source AI UGC ad studio that runs on your own keys.</b><br><br>
Build an ad on a canvas: script, character, voice, video, lipsync, captions, export.<br>
Press run, and the finished video lands in your library.</p>

<p>
<a href="https://runady-kit.pages.dev"><b>Free step-by-step setup kit</b></a> &nbsp;·&nbsp;
<a href="#setup-about-10-minutes">Quick start</a> &nbsp;·&nbsp;
<a href="#connect-the-mcp-server">MCP server</a>
</p>

<sub>MIT licensed · self-hosted · your data in your own Supabase project</sub>

</div>

<br>

<p align="center"><img src="docs/media/flow.jpg" alt="The Runady canvas with the Talking Head UGC Ad workflow: product brief, character sheet, script writer, voice, lipsync and the exported video" width="100%"><br><sub>The Talking Head UGC Ad template on the canvas, shown with an example character sheet and clip.</sub></p>

## What it is

Runady is a studio for making UGC-style video and image ads with AI. You drag blocks (called nodes) onto a canvas and join them up: script, character, voice, video model, lipsync, captions, export. Then you run it and keep the results in a library.

It runs on your own machine or server, stores data in your own Supabase project, and uses your own AI provider keys. Billing is off by default, so every workspace has every feature.

## Contents

- [What is in the repo](#what-is-in-the-repo)
- **Tour:** [The canvas](#the-canvas) · [Templates](#templates) · [Characters](#characters) · [Example clips](#example-clips)
- **Install:** [Requirements](#requirements) · [Setup](#setup-about-10-minutes) · [Which keys do I need?](#which-keys-do-i-need)
- **Reference:** [MCP server](#connect-the-mcp-server) · [Scheduled workflows](#scheduled-workflows) · [Scripts](#scripts) · [Project layout](#project-layout) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md)

## What is in the repo

| | |
| --- | --- |
| **Workflow canvas** (`/workflows`) | Drag-and-drop editor with 44 node types: text, LLM, image generation, video generation, lipsync, text to speech, upscale, captions, color grade, merge, export, webhook and more. Runs in the browser or on the server. |
| **In-canvas agent** | A chat panel that builds and edits workflows for you from a brief. |
| **Router** | Describe an ad in plain words and get a ready-to-run workflow plan. |
| **Templates** (`/templates`) | 17 workflows: 5 starters and 12 ad-script frameworks. The editor toolbar also has 14 built-in starter pipelines. |
| **Video and image tools** (`/videos`, `/images`, `/apps`, `/ai-ugc`) | Single-purpose generators for text to video, image to video, lipsync, face swap, background removal and upscaling. |
| **Characters and voices** (`/influencers`, `/library`) | Reusable AI personas with reference images and cloned or library voices. |
| **Brand Kit** (`/brand-kit`) | Brand research, products, colors and copy that workflows can read. |
| **Library and history** (`/library`, `/history`) | Every generation, collections and assets. |
| **Automations** (`/automations`) | Run workflows on a schedule (needs a cron caller, see [Scheduled workflows](#scheduled-workflows)). |
| **Operators** (`/operators`) | Saved agent personas for the workspace. |
| **Workspaces and team** (`/team`) | Multiple workspaces, invites and roles (owner, admin, editor, viewer). |
| **Community** (`/community`) | Share results with other users of the same instance. |
| **MCP server** (`src/mcp`) | 49 tools so Claude Desktop, Claude Code or any MCP client can generate media and run workflows. |
| **Public mini-apps** (`/a/<token>`) | Publish a workflow as a shareable page. |
| **Billing (optional, off by default)** | Stripe plans only turn on when you set `STRIPE_SECRET_KEY`. Without it the app runs in self-hosted mode and every workspace has every feature. |

## The canvas

Each node does one job and passes its result to the next. Open a template, change the brief, and run it.

<p align="center"><img src="docs/media/canvas.jpg" alt="The workflow canvas with the Talking Head UGC Ad template" width="100%"><br><sub>The same template before a run: runner, product brief, actor image, script writer, voice, lipsync, export.</sub></p>

## Templates

The template library has 5 starters (Longform UGC Pipeline, Talking Head UGC Ad, Product Showcase 3 shot b-roll, Hook Tester with 5 hooks and one body, Founder Story Ad) and 12 ad-script frameworks (PAS, AIDA, before/after, social proof, founder story, demo and others).

<p align="center"><img src="docs/media/templates.jpg" alt="The template library" width="100%"></p>

`npx tsx scripts/test-templates.ts` checks every template against the node catalog, handles, model allow-lists and storable keys.

## Characters

Save a character once with its reference images and voice, then reuse it in every workflow so the same person shows up in every ad.

<p align="center"><img src="docs/media/character-sheet.jpg" alt="An example AI character sheet: six views of the same woman, front, side and back" width="70%"><br><sub>An example AI character sheet. She is not a real person.</sub></p>

The prompts that made this creator are in [`prompts/`](prompts): the photo JSON, the six-panel sheet prompt and a one-take talking video prompt.

## Example clips

<table>
<tr>
<td width="50%"><a href="public/showcase/showcase-01.mp4"><img src="docs/media/example-ugc-1.jpg" alt="AI UGC example 1"></a></td>
<td width="50%"><a href="public/showcase/showcase-02.mp4"><img src="docs/media/example-ugc-2.jpg" alt="AI UGC example 2"></a></td>
</tr>
</table>

The two example clips are AI-generated (the people in them are not real). Click a still to open the video.

## Requirements

- Node.js 20 or newer and npm
- A free Supabase project (https://supabase.com)
- API keys for the AI providers you want to use (see the table below)
- Optional: `ffmpeg` on the machine that runs the MCP server (color grade and some video steps)
- Optional: the Supabase CLI if you want to apply migrations with `supabase db push`

## Setup (about 10 minutes)

Want every step with copy-paste blocks? Use the [free setup kit](https://runady-kit.pages.dev).

1. **Clone and install**

   ```bash
   git clone https://github.com/Scaler712/runady-studio.git
   cd runady-studio
   npm install
   ```

2. **Create a Supabase project** at https://supabase.com/dashboard. Any region, free tier is fine.

3. **Create the database.** Pick one:

   - SQL editor: open `supabase/migrations/20260101000000_runady_baseline.sql`, paste it into the Supabase SQL editor and run it once.
   - CLI:

     ```bash
     npx supabase link --project-ref <your-project-ref>
     npx supabase db push
     ```

   This creates all tables, row level security policies, helper functions, the signup trigger (profile and personal workspace) and the `Media` and `assets` storage buckets.

4. **Configure auth.** In Supabase go to Authentication > URL Configuration. Set Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to the redirect URLs. Email and password sign-in works out of the box. Turn off "Confirm email" for local testing if you do not have SMTP set up.

5. **Environment**

   ```bash
   cp .env.example .env.local
   ```

   Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` from Supabase > Project Settings > API. Everything else is optional.

6. **Run**

   ```bash
   npm run dev
   ```

   Open http://localhost:3000, sign up, then add your provider keys in **Settings > API Keys**.

## Which keys do I need?

Only Supabase is required to start the app. Provider keys are added per workspace in **Settings > API Keys** (stored in your Supabase database), except where the table says "server env".

| Feature | Provider key | Where to get it |
| --- | --- | --- |
| Sign in, data, storage | Supabase URL, anon key, service role key (server env, required) | Supabase > Project Settings > API |
| In-canvas agent, Router planner | Anthropic (server env `ANTHROPIC_API_KEY`, or the workspace Anthropic key) | https://console.anthropic.com/settings/keys |
| Scripts, hooks, product analysis, GPT Image | OpenAI | https://platform.openai.com/api-keys |
| Script generation with Claude | Anthropic | https://console.anthropic.com/settings/keys |
| Kling video models, Nano Banana images | Kie.ai | https://kie.ai |
| Seedance 2 video | PiAPI | https://piapi.ai |
| FLUX, Seedream, Veo, Hailuo, OmniHuman lipsync, many fal models | fal.ai | https://fal.ai/dashboard/keys |
| Text to speech, voice cloning | ElevenLabs | https://elevenlabs.io/app/settings/api-keys |
| MiniMax text to speech | MiniMax | https://www.minimax.io |
| Open-source models (Kokoro TTS and others) | Replicate | https://replicate.com/account/api-tokens |
| Captions | Mirage | https://mirage.app |
| Upscaler (WaveSpeed engine), Z-Image Turbo | WaveSpeed | https://wavespeed.ai/accesskey |
| Instagram, TikTok, YouTube scraping | Apify | https://console.apify.com/account/integrations |
| Video and image deconstruction | Google Gemini (server env `GEMINI_API_KEY`) | https://aistudio.google.com/apikey |
| YouTube transcripts | Supadata (server env `SUPADATA_API_KEY`) | https://supadata.ai |
| Shared rate limiting | Upstash Redis (server env) | https://console.upstash.com |
| Paid plans | Stripe (server env, optional) | https://dashboard.stripe.com/apikeys |

## Connect the MCP server

The MCP server exposes 49 tools (generate video and images, text to speech, lipsync, characters, voices, scripts, workflows, templates, media, brand kit, scraping).

It authenticates with your Supabase session token. In the app open **Settings > Connections** and click **Copy MCP Token**. The token expires after about an hour (Supabase default), so copy a fresh one when tools start returning auth errors.

**Claude Desktop (stdio)**. Add this to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "runady": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/runady-studio/src/mcp/server.ts", "--stdio"],
      "env": {
        "NEXT_PUBLIC_SUPABASE_URL": "https://<your-project>.supabase.co",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY": "<your anon key>",
        "NEXT_PUBLIC_APP_URL": "http://localhost:3000",
        "RUNADY_AUTH_TOKEN": "<token from Settings > Connections>"
      }
    }
  }
}
```

A copy of this file lives at `docs/claude-desktop-config.example.json`.

**Claude Code (stdio)**:

```bash
claude mcp add runady \
  -e NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co \
  -e NEXT_PUBLIC_SUPABASE_ANON_KEY=<your anon key> \
  -e NEXT_PUBLIC_APP_URL=http://localhost:3000 \
  -e RUNADY_AUTH_TOKEN=<token> \
  -- npx tsx /absolute/path/to/runady-studio/src/mcp/server.ts --stdio
```

**SSE server** (for remote clients). Run `npm run mcp:dev`; it listens on port 3001 (`MCP_PORT`). Clients connect to `http://localhost:3001/sse` with the header `Authorization: Bearer <token>`. `src/mcp/bridge.mjs` turns that SSE endpoint into stdio for clients that only speak stdio (`RUNADY_MCP_URL`, `RUNADY_MCP_TOKEN`).

The Next.js app must be running (`npm run dev`) because many tools call its API routes.

## Scheduled workflows

Automations and campaign schedules are triggered by calling `/api/cron/workflow-scheduler` and `/api/cron/campaign-scheduler` with the header `Authorization: Bearer $CRON_SECRET`. `cron-worker/` has a small Docker image that does this every few minutes. Any cron service (system cron, GitHub Actions, a hosted scheduler) works too.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app on port 3000 |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run mcp:dev` | MCP server over SSE on port 3001 |
| `npm run mcp:stdio` | MCP server over stdio (needs `RUNADY_AUTH_TOKEN`) |

## Project layout

```
src/app          Next.js pages and API routes (src/app/api)
src/components   UI, including the workflow canvas (src/components/workflow)
src/lib          Workflow engine, provider clients, Supabase helpers, agent prompts
src/mcp          MCP server, tools, resources and prompts
supabase         Baseline migration and CLI config
cron-worker      Minimal scheduler container
scripts          Maintenance and test scripts
```

## License

MIT. See [LICENSE](LICENSE).
