# Guardrails test plan

This plan is for the next engineer. Implement these browser-test changes on a
branch from `chore/guardrails`. The app already exposes a readiness signal;
do not change the shaders.

The current suite waits on canvas size and `values.time`, resends pointer
events inside `expect.poll`, and leaves the shared clock running between tests.
Those shortcuts make the browser project flake. The changes below make each
test wait for a real first frame, fire input once, and start from a known
state.

## Readiness signal

`src/shared.ts` exports `portalReady.current`. `src/portal/Portal.tsx` sets it
to `true` after the portal mesh has rendered a frame, and back to `false` on
unmount. The same flag is mirrored on the document as
`data-portal-ready="true"` so a preview page can wait for it too.

`mountApp()` in `src/App.test.tsx` should wait for that signal before returning:

```ts
async function mountApp() {
  const screen = await render(<App />)
  await expect.poll(() => portalReady.current).toBe(true)
  return screen
}
```

Import `portalReady` from `./shared`. Keep the canvas assertions in the mount
test itself. Do not treat `values.time > 0` as readiness: the clock can tick
before the portal mesh has drawn.

Reset `portalReady` only through unmount. If a test remounts `<App />`, wait
for the signal again.

## Pointer events

Hover, click and drag tests currently dispatch events from inside
`expect.poll`. A poll retries the callback, so one test can send many
`pointermove`, `pointerdown` and `pointerup` events.

Change those tests so each event is sent once, then asserted:

1. Wait until `mountApp()` reports ready.
2. Send a single `pointermove` at the stage centre.
3. Poll only the assertion, for example `values.hover > 0.2`.
4. For a click, send one `pointerdown` and one `pointerup`, then assert that
   some pulse `w` is greater than `0`.
5. For a drag, hover once, reset pulses, then send `pointerdown`, one
   `pointermove` about 40 px away, and `pointerup`. Assert every pulse `w`
   stays at or below `0`.

`sendPointer` should stay a helper that fires one event. It should not loop.

## Reset `values.time`

`values.time` lives in module state and keeps increasing while a canvas is
mounted. `beforeEach` already resets hover, variant, pulses and the leva
store. Also set `values.time = 0` and `values.flow = 0` there, after
`cleanup()` in `afterEach` if a frame can still land.

Pulse timing uses `values.time`. A leftover clock from the previous test can
make a click look too soon or leave a stale pulse age.

## Phone layout

Keep the existing 390×844 test that the canvas, heading and `1 Red` tab stay
mounted. Add a second assertion, or a new test, at that viewport:

- The leva panel starts collapsed. The panel chrome may show the title
  `Portal`, but the variant folders and orbit sliders should not be expanded.
- The switcher and the caption do not overlap. Compare
  `getBoundingClientRect()` for `.switcher` and `.caption` and assert the
  rectangles are disjoint.

Set the viewport to 390×844 before `mountApp()`, because the app reads
`matchMedia('(max-width: 520px)')` on the first render to collapse the panel.

## Repeat script

`package.json` already has `test:repeat`, which defaults to five runs of
`pnpm test`. Point the browser flake check at the browser project:

```json
"test:repeat": "node scripts/repeat.mjs 5 test:browser"
```

or keep the generic script and document `pnpm test:repeat 5 test:browser`.
The browser suite must run five times and the script must exit non-zero on the
first failure. Do not fold `pnpm screenshots` into this script or into
`pnpm check`.

## Out of scope

- Do not add screenshot capture to the Vitest browser project.
- Do not assert exact pixel colours.
- `pnpm check` should keep running lint, typecheck, tests and build. After
  these test changes it should still pass.

## Optional tooling tests

These are extra checks for the author hook and lint bans. They are not
required for the browser-test work above.

Use a temporary git repo so tests do not rewrite this project's history. The
production `commit-authors.json` allows only
`13529653+philcon93@users.noreply.github.com`.

- Allowed author exits 0; any other email exits 1 and names the SHA and email.
- `--range origin/main..<pr-head>` inspects only commits after the merge-base.
- A GitHub-style merge commit is ignored when the range ends at the PR head
  SHA, and `--range` skips merge commits.
- `.githooks/pre-push` matches the same pass/fail results as the CLI.
- Lint fixtures for `as never`, `as unknown as`, leftover `console.log`,
  `<div>` inside `<p>`, and Stylelint `no-duplicate-selectors` should fail on
  the bad snippet and pass on the good one. Keep fixtures out of `pnpm lint`.
