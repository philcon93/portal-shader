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

Captures `/` at 1280×800 and 390×844 into `screenshots/` (gitignored). Reuses a server already on the configured base URL, otherwise starts Vite. Waits for the canvas ready signal. The script has a hard timeout so it cannot hang.

Check both widths before considering UI work done.

## Test readiness

Wait for a component's ready signal (canvas width, visible heading, shared clock advancing) before asserting or sending the next event. Do not retry clicks or keypresses hoping the UI will catch up.

## Flaky suites

Re-run a failing or suspect suite with the repeat script instead of looping by hand:

```bash
pnpm test:repeat
pnpm test:repeat 10 test
pnpm test:repeat 5 test:unit
```

Default is 5 repeats of `pnpm test`.
