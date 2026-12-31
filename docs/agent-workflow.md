# Agent workflow

Read the [shared agent workflow](https://raw.githubusercontent.com/philcon93/dev-config/main/docs/agent-workflow.md) first. This file holds only what differs in this repo.

## Screenshots

`pnpm screenshots` captures red, blue and green at 1280×800 and 390×844 into `screenshots-out/` (gitignored). This repo keeps its own capture script, because the shared `guardrails screenshots` CLI does not cover the three portal membranes. It reuses a preview server already on the configured base URL, otherwise builds and starts `vite preview`.

## Test readiness

Wait for `portalReady.current` / `data-portal-ready` after the portal mesh has rendered, then assert or send the next event.

## Flaky suites

`pnpm test:repeat` runs 5 repeats of `pnpm test:browser`.
