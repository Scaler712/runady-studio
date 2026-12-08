# Runady

Runady is an open-source studio for making UGC-style video and image ads with AI. You build a workflow on a visual canvas (script, character, voice, video model, lipsync, captions, export), run it, and keep the results in a library. It runs on your own machine or server, stores data in your own Supabase project, and uses your own AI provider keys.

![The workflow canvas with the Talking Head UGC Ad template](docs/media/canvas.jpg)

| Templates | Example AI UGC clips |
| --- | --- |
| ![Template library](docs/media/templates.jpg) | [![AI UGC example 1](docs/media/example-ugc-1.jpg)](public/showcase/showcase-01.mp4) [![AI UGC example 2](docs/media/example-ugc-2.jpg)](public/showcase/showcase-02.mp4) |

The two example clips are AI-generated (the people in them are not real). Click a still to play the video.

## Features

What is in this repository today:

- **Workflow canvas** (`/workflows`): drag-and-drop editor with 44 node types (text, LLM, image generation, video generation, lipsync, text to speech, upscale, captions, color grade, merge, export, webhook and more). Runs in the browser or on the server.
- **In-canvas agent**: a chat panel that builds and edits workflows for you from a brief.
- **Router**: describe an ad in plain words and get a ready-to-run workflow plan.
- **Templates**: 17 workflows in the template library (`/templates`): 5 starters (Longform UGC Pipeline, Talking Head UGC Ad, Product Showcase 3 shot b-roll, Hook Tester with 5 hooks and one body, Founder Story Ad) plus 12 ad-script frameworks (PAS, AIDA, before/after, social proof, founder story, demo and others). The editor toolbar also has 14 built-in starter pipelines. `npx tsx scripts/test-templates.ts` checks every template against the node catalog, handles, model allow-lists and storable keys.
- **Video and image tools** (`/videos`, `/images`, `/apps`, `/ai-ugc`): single-purpose generators for text to video, image to video, lipsync, face swap, background removal, upscaling.
- **Characters and voices** (`/influencers`, `/library`): reusable AI personas with reference images and cloned or library voices.
- **Brand Kit** (`/brand-kit`): brand research, products, colors and copy that workflows can read.
- **Library and history** (`/library`, `/history`): every generation, collections, assets.
- **Automations** (`/automations`): run workflows on a schedule (needs a cron caller, see below).
- **Operators** (`/operators`): saved agent personas for the workspace.
- **Workspaces and team** (`/team`): multiple workspaces, invites, roles (owner, admin, editor, viewer).
- **Community** (`/community`): share results with other users of the same instance.
- **MCP server** (`src/mcp`): 49 tools so Claude Desktop, Claude Code or any MCP client can generate media and run workflows.
- **Public mini-apps** (`/a/<token>`): publish a workflow as a shareable page.
- **Billing (optional, off by default)**: Stripe plans only turn on when you set `STRIPE_SECRET_KEY`. Without it the app runs in self-hosted mode and every workspace has every feature.

## Requirements

- Node.js 20 or newer and npm
- A free Supabase project (https://supabase.com)
- API keys for the AI providers you want to use (see the table below)
- Optional: `ffmpeg` on the machine that runs the MCP server (color grade and some video steps)
- Optional: the Supabase CLI if you want to apply migrations with `supabase db push`

## Setup (about 10 minutes)

1. **Clone and install**

   ```bash
   git clone <your fork url> runady-studio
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
