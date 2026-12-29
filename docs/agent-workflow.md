# Agent workflow

How to verify work in this repo.

## Required checks

```bash
pnpm check
```

That runs lint, typecheck, tests and build. CI runs the same command.

## Screenshots

```bash
pnpm screenshots
```

Captures red, blue and green at 1280×800 and 390×844 into `screenshots-out/` (gitignored). Reuses a preview server already on the configured base URL, otherwise builds and starts `vite preview`. Waits for `data-portal-ready` after the portal mesh has rendered. The script has a hard timeout so it cannot hang.

Check both widths before considering UI work done.

## Test readiness

Wait for `portalReady.current` / `data-portal-ready` after the portal mesh has rendered, then assert or send the next event. Do not retry clicks or keypresses hoping the UI will catch up.

## Flaky suites

Re-run a failing or suspect suite with the repeat script instead of looping by hand:

```bash
pnpm test:repeat
pnpm test:repeat 10 test
pnpm test:repeat 5 test:unit
```

Default is 5 repeats of `pnpm test`.
