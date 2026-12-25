# Vithana Gems

Gemstone catalogue and quotation site for vithanagems.com. One Next.js project holds both the site and its backend.

## Start locally

You need Node.js 24 or newer (26 LTS recommended). No accounts or secret values are needed yet.

```bash
npm install --global pnpm@12.30.1   # once
pnpm install
pnpm dev
```

Open http://localhost:3000. To avoid installing pnpm globally, replace `pnpm` with `npx pnpm@12.30.1`.

When a later part needs a service, copy `.env.example` to `.env.local` and fill in values there. Git ignores `.env.local`. Never put real values in `.env.example`.

## Checks

| Command | What it checks |
| --- | --- |
| `pnpm lint` | Code rules |
| `pnpm typecheck` | TypeScript |
| `pnpm test:unit` | `tests/unit` only |
| `pnpm test:integration` | `tests/integration` only |
| `pnpm test:e2e` | Production build, then browser tests in `tests/e2e` |
| `pnpm test:e2e:built` | Browser tests against the existing build |
| `pnpm build` | Production build |

Run `pnpm exec playwright install chromium webkit` once before the browser tests. Tests blank the service variables listed in `.env.example`; unit and integration tests also refuse connections beyond this computer.

Scope: `docs/vithana/BRIEF.md`. Progress: `docs/vithana/PROGRESS.md`.
