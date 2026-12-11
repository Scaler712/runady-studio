# Contributing

Thanks for helping with Runady. Small, focused pull requests are the easiest to review.

## Before you start

- For a bug, open an issue with steps to reproduce, what you expected and what happened.
- For a new feature or a large change, open an issue first so we can agree on the shape before you write code.
- For a security problem, do not open a public issue. See [SECURITY.md](SECURITY.md).

## Run it locally

Follow [Setup](README.md#setup-about-10-minutes) in the README. You need Node.js 20 or newer and a free Supabase project.

## Before you open a pull request

Run these and make sure they pass:

```bash
npx tsc --noEmit
npm run lint
npx tsx scripts/test-templates.ts
npm run build
```

- Keep the change to one thing. Leave unrelated formatting alone.
- Never commit keys, tokens or `.env.local`.
- If you add or change a template or a node, run the template test above.
- Say in the pull request what you changed and how you tested it.

## License

By contributing you agree that your work is released under the [MIT license](LICENSE).
