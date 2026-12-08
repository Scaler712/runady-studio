# Security

## Reporting a problem

Please do not open a public issue for security problems. Use GitHub's private vulnerability reporting ("Report a vulnerability" on the Security tab of this repository). Include steps to reproduce and the version or commit you tested.

## Things to know when you self-host

- `SUPABASE_SERVICE_ROLE_KEY` bypasses row level security. Keep it on the server only. Never prefix it with `NEXT_PUBLIC_`.
- Provider API keys that users add in Settings are stored in the `user_api_keys` table. Row level security limits them to the key owner and workspace owners and admins. They are not encrypted at rest beyond what your Supabase project provides.
- The `Media` and `assets` storage buckets are public so generated files can be shown and passed to AI providers by URL. Do not upload anything you would not put on a public URL.
- `/api/cron/*` is protected by `CRON_SECRET`. Set a long random value if you expose the app to the internet.
- MCP tokens are Supabase session tokens. Treat them like passwords.
