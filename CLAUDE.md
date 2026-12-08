# Guide for coding agents

This file is for AI coding agents (Claude Code and similar) and human contributors.

## Stack

Next.js 16 (App Router) + React 19 + TypeScript, Tailwind, Supabase (auth, Postgres, storage), Zustand + React Flow for the canvas, an MCP server in `src/mcp`.

## Commands

- `npm run dev`: app on http://localhost:3000
- `npx tsc --noEmit`: type check. Must pass before you finish.
- `npm run lint`: ESLint. Do not add new errors.
- `npm run build`: production build. Must pass with placeholder env values.
- `npm run mcp:dev`: MCP server on port 3001

## Where things live

- Pages and API routes: `src/app`, `src/app/api`
- Workflow engine: `src/lib/workflows` (`constants.ts` holds `NODE_CATALOG`, `executor.ts` runs nodes, `json-templates.ts` holds starter templates)
- Canvas UI: `src/components/workflow`
- Agent prompts: `src/lib/agent-chat` (`skills/skill.md` is the operating guide)
- Prompt skills: `src/lib/workflows/skills`
- Provider clients: `src/lib/*` (fal, kie, elevenlabs, etc.)
- Database: one baseline migration in `supabase/migrations`. Add new changes as new timestamped files; never edit the baseline after release.

## Rules

- Users bring their own provider keys. Read them with the helpers in `src/lib/api-keys.ts`; never hardcode keys.
- Billing is optional. Gate paid features with `getTier()` / `isBillingEnabled()` from `src/lib/tiers.ts`, so self-hosted installs keep every feature.
- Scope data by workspace (`workspace_id`) and rely on row level security; use the service role client only in server code that needs it.
- When you add a node type, update `NODE_CATALOG`, the executor, the config panel and, if relevant, the MCP tools.
- Keep secrets, customer names and private URLs out of the repo.
