Jeev is a personal finance web app built with **Next.js** (App Router, TypeScript, Tailwind CSS). It replaced an earlier Expo/React Native iPhone app. Design for mobile-first: the main user opens it on an iPhone, added to the home screen.

## Commands

```bash
npm run dev        # start the dev server (http://localhost:3000)
npm run build      # production build
npm test           # unit tests (node:test via tsx) in tests/
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
```

Run tests, lint, and typecheck before declaring any task done.

## Layout

- `src/app/` — routes only (pages, layouts, route handlers). Keep components, hooks, and utilities outside it.
- `src/core/` — framework-free TypeScript domain logic (money, dates, SMS parsing, account matching, credit cards). Keep it free of Next.js, React, and database imports so it stays unit-testable.
- `src/backup/` — Excel backup workbook format, used to import data from the old app.

## Rules

- Secrets (database keys, AI API keys) stay on the server: use route handlers or server code, never client components or `NEXT_PUBLIC_` variables.
- Money is stored as integer minor units (`*_minor`), never floats.
- Do not reintroduce Expo, React Native, or native iOS modules.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
