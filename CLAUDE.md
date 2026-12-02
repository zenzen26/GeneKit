# Claude rules — GeneKit

Bioinformatics quick-check toolkit, published as a static site on GitHub Pages. Plan and open decisions: `PLAN.md`.

Stack: TypeScript + Vite + React 19 + Tailwind v4 + Vitest, client-only (no server, no SSR), hash routing, GitHub Pages at `/GeneKit/`. Heavy work goes in Web Workers (not built yet).

Commands: `npm run dev`, `npm test`, `npm run build` (typecheck + build; must be clean), `npm run fixtures` (regenerate Biopython reference data; needs `.venv`).

**Start here:** [`.claude/FILE-MAP.md`](.claude/FILE-MAP.md) — "I want to change X, which file?" lookup. Check it before creating any file, and update it when you add, move or rename one.

## Always apply

@.claude/code-rules.md

## When touching CSS / Tailwind

@.claude/tailwind-rules.md

## When touching UI (components, markup, styles)

@.claude/web-ui-rules.md

Review a file against these with `/review-ui <file>`.

## When touching React

Use the project skills `vercel-react-best-practices` and `vercel-composition-patterns` (`.claude/skills/`). GeneKit is a client-only Vite SPA, so **ignore**: `server-*`, `async-api-routes`, `next/dynamic` (use `React.lazy`), `rendering-hydration-*`. Apply the `react19-*` composition rules only if the project is on React 19.

## Where the rules disagree

- `code-rules.md` says no premature optimisation; the React skill has caching/perf rules. **Resolution:** `rerender-*` and composition rules always apply. `js-*` caching and batching rules apply only to hot paths (sequence parsing, alignment, large-file streaming), which have a stated performance requirement (files up to ~500 MB–1 GB, never blocking the UI).

## Project-specific

- Every tool gets a test comparing its output to Biopython / SeqKit / EMBOSS / Primer3 reference fixtures (see `PLAN.md` §5).
- Light mode only. Black, gray and white with a few accents: one blue accent (`accent`) for links, focus and data highlights, red for errors. Primary buttons are black. No dashed or dotted borders, and no gradients. Inter for the UI, JetBrains Mono for sequences with ligatures off.
- Show the "quick checks only — use Biopython/Nextflow for big data" disclaimer in the app.
- Do not commit `PLAN.md`, `CLAUDE.md` or `.claude/` (kept local via `.gitignore`).
