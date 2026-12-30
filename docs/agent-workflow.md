# Agent workflow

How to verify work in this repo. Shared lint, author, hook and CI setup lives in [philcon93/dev-config](https://github.com/philcon93/dev-config).

## Fresh cloud workspace

```bash
pnpm install
pnpm exec guardrails workspace
```

Run this before the first `pnpm check`. It installs the pnpm version this repo pins and finds a Chromium for Playwright. If it prints an `export PLAYWRIGHT_CHROMIUM_PATH=...` line, set that before running browser tests or screenshots.

## Required checks

From the repo root:

```bash
pnpm check
```

That runs lint, typecheck, tests and build. CI runs the same command through the shared checks workflow.

## Screenshots

```bash
pnpm screenshots
```

Captures red, blue and green at 1280×800 and 390×844 into `screenshots-out/` (gitignored). Reuses a preview server already on the configured base URL, otherwise builds and starts `vite preview`. Waits for `data-portal-ready` after the portal mesh has rendered. The script has a hard timeout so it cannot hang.

This repo keeps its own variant capture. The shared `guardrails screenshots` CLI does not cover the three portal membranes.

Check both widths before considering UI work done.

## Test readiness

Wait for `portalReady.current` / `data-portal-ready` after the portal mesh has rendered, then assert or send the next event. Do not retry clicks or keypresses hoping the UI will catch up.

## Live check

Tests can pass while the live site is broken. After a merge reaches production, and before saying that a change is live, open the live site and use the thing that changed.

## Flaky suites

Re-run a failing or suspect suite with the shared repeat command instead of looping by hand:

```bash
pnpm test:repeat
pnpm test:repeat 10 test
```

Default is 5 repeats of `pnpm test:browser`.
