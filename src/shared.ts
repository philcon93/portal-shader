import {
  Color,
  Data3DTexture,
  LinearFilter,
  Mesh,
  PerspectiveCamera,
  Raycaster,
  RedFormat,
  RepeatWrapping,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import {
  NOISE_SIZE,
  PORTAL_HEIGHT,
  PORTAL_WIDTH,
  PULSES,
  VARIANT_DEFAULTS,
  cameraDistanceForAspect,
  cameraZoomForAspect,
  pointerToNdc,
  type Variant,
} from './settings'

/**
 * Values the scene and the portal shaders both read. The panel writes here, and
 * each frame copies the numbers into uniforms, so React does not re-render.
 */

export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const active = { variant: 'red' as Variant }

type VariantValues = {
  speed: number
  distortion: number
  pattern: number
  rimGlow: number
  depth: number
  bloom: number
}

function copyDefaults(variant: Variant): VariantValues {
  const source = VARIANT_DEFAULTS[variant]
  return {
    speed: reducedMotion ? 0.15 : source.speed,
    distortion: source.distortion,
    pattern: source.pattern,
    rimGlow: source.rimGlow,
    depth: source.depth,
    bloom: source.bloom,
  }
}

/** Per-variant controls. The active set is copied into `values` each change. */
export const variantValues: Record<Variant, VariantValues> = {
  red: copyDefaults('red'),
  blue: copyDefaults('blue'),
  green: copyDefaults('green'),
}

export const variantColors: Record<
  Variant,
  { outer: Color; inner: Color; accent: Color; rim: Color }
> = {
  red: {
    outer: new Color(VARIANT_DEFAULTS.red.outer),
    inner: new Color(VARIANT_DEFAULTS.red.inner),
    accent: new Color(VARIANT_DEFAULTS.red.accent),
    rim: new Color(VARIANT_DEFAULTS.red.rim),
  },
  blue: {
    outer: new Color(VARIANT_DEFAULTS.blue.outer),
    inner: new Color(VARIANT_DEFAULTS.blue.inner),
    accent: new Color(VARIANT_DEFAULTS.blue.accent),
    rim: new Color(VARIANT_DEFAULTS.blue.rim),
  },
  green: {
    outer: new Color(VARIANT_DEFAULTS.green.outer),
    inner: new Color(VARIANT_DEFAULTS.green.inner),
    accent: new Color(VARIANT_DEFAULTS.green.accent),
    rim: new Color(VARIANT_DEFAULTS.green.rim),
  },
}

/** Plain numbers, copied into the active portal uniforms every frame. */
export const values = {
  time: 0,
  flow: 0,
  distortion: VARIANT_DEFAULTS.red.distortion,
  pattern: VARIANT_DEFAULTS.red.pattern,
  rimGlow: VARIANT_DEFAULTS.red.rimGlow,
  depth: VARIANT_DEFAULTS.red.depth,
  hover: 0,
}

/** Not shader uniforms: used by the clock and the bloom pass. */
export const settings = {
  speed: reducedMotion ? 0.15 : VARIANT_DEFAULTS.red.speed,
  bloom: VARIANT_DEFAULTS.red.bloom,
}

export const colors = {
  outer: new Color(VARIANT_DEFAULTS.red.outer),
  inner: new Color(VARIANT_DEFAULTS.red.inner),
  accent: new Color(VARIANT_DEFAULTS.red.accent),
  rim: new Color(VARIANT_DEFAULTS.red.rim),
}

export function applyVariant(variant: Variant) {
  active.variant = variant
  const next = variantValues[variant]
  values.distortion = next.distortion
  values.pattern = next.pattern
  values.rimGlow = next.rimGlow
  values.depth = next.depth
  settings.speed = next.speed
  settings.bloom = next.bloom
  colors.outer.copy(variantColors[variant].outer)
  colors.inner.copy(variantColors[variant].inner)
  colors.accent.copy(variantColors[variant].accent)
  colors.rim.copy(variantColors[variant].rim)
}

/** xy = where the portal was touched, in local plane space; z unused; w = when. */
export const pulses = Array.from({ length: PULSES }, () => new Vector4(0, 0, 0, -100))

/** Tiling random volume. The GPU's linear filter turns it into 3D value noise. */
export function createNoiseTexture() {
  const data = new Uint8Array(NOISE_SIZE ** 3)
  let seed = 1337
  for (let i = 0; i < data.length; i++) {
    // mulberry32: seeded, so a reload looks the same
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    data[i] = (t ^ (t >>> 14)) & 255
  }
  const texture = new Data3DTexture(data, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE)
  texture.format = RedFormat
  texture.minFilter = texture.magFilter = LinearFilter
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}

export const camera = new PerspectiveCamera(40, 1, 0.1, 40)
camera.position.set(0, 0.16, cameraDistanceForAspect(1))
camera.lookAt(0, 0.12, 0)

const raycaster = new Raycaster()
const pointer = new Vector2()
const ndc = new Vector2()
const hit = new Vector3()
const localHit = new Vector3()
const look = new Vector3(0, 0.12, 0)
let hoverTarget = 0
let nextPulse = 0
let lastPulseAt = -100
let parallaxX = 0
let parallaxY = 0
let targetParallaxX = 0
let targetParallaxY = 0
let baseDistance = cameraDistanceForAspect(1)

function hitPortal(portal: Mesh) {
  const found = raycaster.intersectObject(portal, false)[0]
  if (!found) return null
  hit.copy(found.point)
  localHit.copy(found.point)
  portal.worldToLocal(localHit)
  const inside =
    Math.abs(localHit.x) <= PORTAL_WIDTH * 0.5 && Math.abs(localHit.y) <= PORTAL_HEIGHT * 0.5
  return inside ? localHit : null
}

function addPulse(x: number, y: number, force: boolean) {
  const tooSoon = values.time - lastPulseAt < 0.18
  if (tooSoon && !force) return
  pulses[nextPulse].set(x, y, 0, values.time)
  nextPulse = (nextPulse + 1) % PULSES
  lastPulseAt = values.time
}

/** Hooks parallax, hover and pulses up to the stage that covers the canvas. */
export function attachInput(element: HTMLElement, getPortal: () => Mesh | null) {
  const setPointer = (event: PointerEvent) => {
    const rect = element.getBoundingClientRect()
    const mapped = pointerToNdc(event.clientX, event.clientY, rect)
    ndc.set(mapped.x, mapped.y)
    pointer.copy(ndc)
    targetParallaxX = mapped.x
    targetParallaxY = mapped.y
    raycaster.setFromCamera(pointer, camera)
    const portal = getPortal()
    const local = portal ? hitPortal(portal) : null
    hoverTarget = local ? 1 : 0
    return local
  }

  const onMove = (event: PointerEvent) => {
    const local = setPointer(event)
    if (local && event.buttons > 0) addPulse(local.x, local.y, false)
  }

  const onDown = (event: PointerEvent) => {
    const local = setPointer(event)
    if (local) addPulse(local.x, local.y, true)
  }

  const onLeave = () => {
    hoverTarget = 0
    targetParallaxX = 0
    targetParallaxY = 0
  }

  element.addEventListener('pointermove', onMove)
  element.addEventListener('pointerdown', onDown)
  element.addEventListener('pointerleave', onLeave)

  const resize = new ResizeObserver(() => {
    const aspect = element.clientWidth / Math.max(1, element.clientHeight)
    camera.aspect = aspect
    baseDistance = cameraDistanceForAspect(aspect)
    camera.zoom = cameraZoomForAspect()
    camera.updateProjectionMatrix()
  })
  resize.observe(element)

  return {
    update(delta: number) {
      const dt = Math.min(delta, 0.1)
      values.time += dt
      values.flow += dt * settings.speed
      values.hover += (hoverTarget - values.hover) * Math.min(1, dt * 8)

      const ease = reducedMotion ? 1 : Math.min(1, dt * 4.5)
      parallaxX += (targetParallaxX - parallaxX) * ease
      parallaxY += (targetParallaxY - parallaxY) * ease

      const drift = reducedMotion ? 0 : Math.sin(values.time * 0.17) * 0.03
      camera.position.set(parallaxX * 0.42 + drift, 0.16 + parallaxY * 0.22, baseDistance)
      camera.lookAt(look)
      camera.updateMatrixWorld()
    },
    dispose() {
      resize.disconnect()
      element.removeEventListener('pointermove', onMove)
      element.removeEventListener('pointerdown', onDown)
      element.removeEventListener('pointerleave', onLeave)
    },
  }
}
