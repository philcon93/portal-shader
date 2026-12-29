# Test plan

Another engineer can write these tests from this plan. The app is Vite, React,
TypeScript and React Three Fiber. Follow the face-mesh-r3f split: unit tests in
Node, browser tests in headless Chrome with Vitest and Playwright.

## Setup

Add these scripts and dev dependencies, matching face-mesh-r3f:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:unit": "vitest run --project unit",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "@vitest/browser-playwright": "^5.1.2",
    "playwright": "^1.66.1",
    "vitest": "^5.1.2",
    "vitest-browser-react": "^2.3.0"
  }
}
```

`vite.config.ts` should define two Vitest projects:

- `unit`: `src/**/*.test.ts`, environment `node`
- `browser`: `src/**/*.test.tsx`, headless Chromium via
  `playwright({ launchOptions: { channel: 'chrome' } })`, viewport 1200×750,
  `fileParallelism: false`, timeout 30s

Google Chrome must be installed. Do not download a separate browser.

## Unit tests

File: `src/settings.test.ts`

These helpers are pure and do not need a GPU.

1. **`clamp` keeps a value inside its range**
   - `clamp(1.4, 0, 1)` is `1`
   - `clamp(-2, 0, 1)` is `0`
   - `clamp(0.4, 0, 1)` is `0.4`

2. **`pointerToNdc` maps the centre of an element to the origin**
   - Rect `{ left: 10, top: 20, width: 200, height: 100 }`
   - Pointer at `(110, 70)` gives `{ x: 0, y: 0 }`

3. **`pointerToNdc` maps the corners to clip space**
   - Top-left of the same rect gives `{ x: -1, y: 1 }`
   - Bottom-right gives `{ x: 1, y: -1 }`

4. **`pointerToNdc` survives a zero-size rect**
   - Width or height `0` does not produce `NaN` or `Infinity`

5. **`cameraDistanceForAspect` pulls back on a narrow screen**
   - Aspect `1.6` returns `4.45`
   - Aspect `0.8` returns `4.75`
   - Aspect `0.46` (about 390×844) returns `6.05`
   - Aspect `0.2` is treated as `0.42` and still returns `6.05`

6. **`cameraZoomForAspect` stays at 1**
   - The helper returns `1`, so a phone does not shrink the doorway twice

7. **Keys and variant names**
   - `variantFromKey('1')` is `red`, `'2'` is `blue`, `'3'` is `green`
   - `variantFromKey('4')` is `null`
   - `isVariant('blue')` is true and `isVariant('gold')` is false
   - `VARIANTS` is `['red', 'blue', 'green']`

8. **Each variant stays inside the leva ranges**
   - For red, blue and green, speed is between `0` and `4`
   - distortion is between `0` and `3`
   - pattern is between `0.2` and `2.5`
   - rimGlow is between `0` and `3`
   - depth is between `0.3` and `2.5`
   - bloom is between `0` and `1.5`
   - Each colour is a `#rrggbb` string

9. **Orbit defaults stay damped, slow and clamped**
   - `ORBIT_DEFAULTS.dampingFactor` is greater than 0 and at most `0.08`
   - rotate speed and zoom speed are both less than `1`
   - azimuth limit is `35` degrees
   - min polar is above `55` and max polar is below `110`, and min is less than max
   - min distance is less than the desktop camera distance
   - max distance is greater than the 390 px camera distance
   - `degreesToRadians(180)` is about `Math.PI`

10. **Shader constants stay laptop-friendly**
   - `STEPS` is `28`
   - `NOISE_SIZE` is `64`
   - `PULSES` is `6`
   - `PORTAL_WIDTH` is less than `PORTAL_HEIGHT`

File: `src/shared.test.ts`

11. **`createNoiseTexture` is a seeded 64³ volume**
    - Size is `64 × 64 × 64`
    - Format is red, filters are linear, wrapping repeats
    - Two calls produce the same first 16 bytes
    - Dispose both textures after the assertion

12. **Shared settings start on the red portal**
    - `active.variant` is `red`
    - `values.distortion`, `pattern`, `rimGlow` and `depth` match the red defaults
    - `settings.bloom` matches the red bloom
    - `colors.outer`, `inner`, `accent` and `rim` match the red hex values
    - `pulses` has length `PULSES`, and each `w` starts at `-100`

13. **`applyVariant` copies another variant into the active values**
    - After `applyVariant('blue')`, the active variant, bloom and inner colour
      match the blue defaults

`shared.ts` reads `window.matchMedia` at import time. In the Node unit project,
stub `window` before importing it, or move `reducedMotion` behind a function.
Prefer stubbing:

```ts
vi.stubGlobal('window', {
  matchMedia: () => ({ matches: false }),
})
```

## Browser tests

File: `src/App.test.tsx`

Render `<App />` with `vitest-browser-react`. Import `./style.css` so the layout
matches the real page. Wait for the canvas; SwiftShader can take a few seconds.
Unmount after each test so only one canvas is alive.

1. **The canvas mounts**
   - A `canvas` element is in the document
   - Its width and height are greater than 0
   - There is no element with role `alert`

2. **The caption, switcher and panel are present**
   - Heading `Portal walls` is visible
   - The hint text `Drag to orbit the window` is visible
   - Tabs `1 Red`, `2 Blue` and `3 Green` are visible
   - The leva title `Portal` is visible

3. **The controls change the shared settings**
   - Write `Red.bloom` `0.1`, `Red.rimGlow` `2` and `Red.outer` `#112233`
     through the leva store
   - `settings.bloom` becomes `0.1`
   - `values.rimGlow` becomes `2`
   - `colors.outer.getHexString()` is `112233`

4. **The buttons and keys switch portal**
   - Click the `2 Blue` tab
   - `active.variant` becomes `blue` and `settings.bloom` matches the blue default
   - Press key `3`
   - `active.variant` becomes `green` and the Green tab is selected

5. **Pointer hover reaches the portal**
   - Dispatch `pointermove` at the centre of `.stage`
   - After a short poll, `values.hover` is greater than `0.2`

6. **A click stores a pulse**
   - Dispatch `pointerdown` and then `pointerup` at the centre of `.stage`
   - At least one entry in `pulses` has `w` greater than `0`

7. **A drag does not store a pulse**
   - After the centre of the stage hits the portal, press, move about 40 px,
     and release
   - Every pulse `w` stays at or below `0`

8. **Orbit controls are damped, unpanned and clamped**
   - After the canvas mounts, the live controls exist
   - `enableDamping` is true and `dampingFactor` is at most `0.08`
   - `enablePan` is false
   - azimuth limits are about `-35°` and `35°`
   - polar limits stay between `1` and `2` radians
   - min distance is greater than `2` and less than max distance, and max
     distance is less than `9`

9. **A phone-width layout keeps the canvas and switcher mounted**
   - Set the browser viewport to `390 × 844`
   - The canvas is still present and wider than 300 px
   - The heading `Portal walls` is still visible
   - The `1 Red` tab is still visible

Do not assert exact pixel colours. Headless WebGL and a real GPU will not match,
and the shaders animate every frame.

## Build check

```sh
pnpm typecheck
pnpm build
```

Both must exit 0. `pnpm build` runs `tsc --noEmit` and `vite build`, and writes
`dist/index.html`.

Optional smoke check after the build:

```sh
pnpm preview --host 127.0.0.1 --port 4173
```

Open the preview URL and confirm the canvas draws the window and one portal wall.

## Manual checks

These stay manual because they are about look and feel:

- Desktop: the stone frame, wall and floor read as a simple room, and the
  opening is filled by one portal wall
- Red is a cracked molten membrane, blue is a rippling liquid with caustics,
  and green is an organic veil with glyphs. They should not look like recolours
  of one pattern
- None of the three has a centre, a vortex core or a tunnel focal point. Depth
  and parallax are spread across the whole opening
- Buttons, keys 1, 2 and 3, and the leva portal select all change the wall
- Each variant keeps its own leva folder
- Drag orbits the camera slowly, and the motion glides to a stop
- The camera cannot swing behind the wall, drop under the floor, pan, or zoom
  through the frame
- Hover brightens the rim; a click sends a ring across the opening, and a drag
  does not
- 390 px width: one doorway at a time, the window is the main subject, the
  caption and switcher are readable, the leva panel starts collapsed, and touch
  drag and pinch still orbit and zoom
- The page stays near 60 fps on a laptop at the default settings
