<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Vithana Gems

Read `docs/vithana/BRIEF.md` for scope and conventions and `docs/vithana/PROGRESS.md` for current state before changing code.

Next.js, MongoDB and Vercel Blob are the whole stack. MongoDB holds records, sign-in sessions and limits; Vercel Blob holds photographs and reports. They are the only approved outside services. Do not add another service without explaining why it is required and getting the owner's approval first. Prefer built-in features over new packages, and the simplest design that keeps behaviour and security.
