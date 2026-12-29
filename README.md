# Portal shader

A window in a quiet room, with a portal wall filling the opening. There are
three membranes: a molten red wall, a liquid blue wall and a green arcane veil.
Each one is a full-surface shader. None of them has a centre, a vortex or a
tunnel to look down.

![A stone window in a purple wall, filled with a cracked molten red portal](public/preview.png)

## Run it

```sh
pnpm install
pnpm dev
```

- Drag to orbit the window. The camera stays in front of the wall, with a slow
  glide and no pan. Scroll or pinch to zoom, within a short range.
- Hover the opening to brighten the rim. Click it to send a ring across the wall.
  A drag does not count as a click.
- Use the buttons, or keys 1, 2 and 3, to change portal. The leva panel has the
  same choice, a folder of controls for each variant, and the orbit limits.
- On a narrow screen the panel starts collapsed, and one doorway is shown at a
  time. Touch drag and pinch work at 390 px.

## How it is made

Built with Vite, React, TypeScript, [React Three Fiber](https://r3f.docs.pmnd.rs),
three.js and [Leva](https://github.com/pmndrs/leva).

The room is a wall, a floor and a stone frame. The portal is a plane set in the
opening. For each pixel of that plane the fragment shader builds a view ray and
marches a short way into the membrane. The sample is taken from the surface
position, so depth and parallax stay spread across the whole doorway.

The three walls share the noise helpers and then diverge:

1. **Red** is molten. Cracked plates, rising heat and a shimmer that warps the
   whole surface.
2. **Blue** is liquid. Travelling waves and caustic veins, with a second sheet
   behind the first so the water has parallax.
3. **Green** is an arcane veil. Organic cells crawl across the opening while a
   lattice of glyphs fades in and out.

Bloom and ACES tone mapping are applied afterwards.

Two details keep it fast and clean. The noise is a small 64³ texture, so each
octave costs one texture read. The march also starts at a slightly different
depth for each pixel, which hides banding between steps.

| File | What it holds |
| --- | --- |
| `src/portal/noise.ts` | Shared GLSL noise, rim and pulses |
| `src/portal/red.ts` | The molten wall |
| `src/portal/blue.ts` | The liquid membrane |
| `src/portal/green.ts` | The arcane veil |
| `src/portal/Portal.tsx` | The opening mesh, material and noise texture |
| `src/scene/Room.tsx` | The wall, floor, frame and lights |
| `src/scene/OrbitRig.tsx` | Damped orbit controls and their limits |
| `src/scene/PortalScene.tsx` | The canvas, camera and bloom |
| `src/shared.ts` | The clock, pointer, pulses and values the shaders read |
| `src/settings.ts` | Defaults and the small helpers that do not need a GPU |
| `src/App.tsx` | The switcher, caption and leva panel |

## Uniforms

Each shader module owns these inputs. The panel writes plain numbers into
`src/shared.ts`, and each frame copies them across.

| Uniform | What it does |
| --- | --- |
| `uNoise` | The 64³ noise volume |
| `uTime` | Seconds, for pulses and crackle |
| `uFlow` | Time scaled by the speed control |
| `uDistortion` | How far the noise warp pushes the surface |
| `uPattern` | Crack, caustic or glyph scale, depending on the variant |
| `uRimGlow` | Brightness of the torn rim |
| `uDepth` | How far the march travels into the membrane |
| `uHover` | 0 to 1, eased while the pointer is over the opening |
| `uOuter`, `uInner`, `uAccent`, `uRim` | The four colours |
| `uPulses` | Click rings: xy in the opening, w at the time of the click |

## Tests

```sh
pnpm check           # lint, typecheck, tests and build
pnpm test            # everything
pnpm run test:unit   # only the fast unit tests
pnpm run test:watch  # rerun as you edit
pnpm typecheck
pnpm build
pnpm screenshots     # red, blue and green at 1280×800 and 390×844
```

Lint configs, the author hook and CI come from [philcon93/dev-config](https://github.com/philcon93/dev-config).

The tests use [Vitest](https://vitest.dev) and come in two kinds:

- **Unit tests** (`*.test.ts`) cover the settings helpers, camera framing, the
  three variant names and the seeded noise volume. They run in Node.
- **Browser tests** (`*.test.tsx`) run in headless Google Chrome, which must be
  installed. They check that the canvas mounts, the caption, switcher and panel
  appear, the controls change the shared settings, the buttons and keys change
  portal, pointer hover and click reach the opening, a drag does not pulse, and
  the orbit controls are damped, unpanned and clamped. They also check a 390 px
  layout.

They do not compare exact pixel colours. Headless WebGL and a real GPU will not
match, and the shaders animate every frame. `TEST_PLAN.md` has the full list.
`TEST_PLAN-guardrails.md` lists the follow-up browser-test changes.

## License

[MIT](LICENSE)
