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
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  NOISE_SIZE,
  ORBIT_DEFAULTS,
  ORBIT_TARGET,
  PORTAL_HEIGHT,
  PORTAL_WIDTH,
  PULSES,
  VARIANT_DEFAULTS,
  cameraDistanceForAspect,
  cameraZoomForAspect,
  degreesToRadians,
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
camera.position.set(0, ORBIT_TARGET[1], cameraDistanceForAspect(1))
camera.lookAt(...ORBIT_TARGET)

/** Live orbit settings. The leva panel writes here and the rig copies them across. */
export const orbitSettings = { ...ORBIT_DEFAULTS }

/** Set by the scene once the controls exist, so tests can read the live limits. */
export const orbit = { controls: null as OrbitControls | null }

/**
 * True after the portal mesh has rendered a frame. Browser tests and the
 * screenshot script wait for this instead of guessing from canvas size.
 */
export const portalReady = { current: false }

export function setPortalReady(ready: boolean) {
  if (portalReady.current === ready) return
  portalReady.current = ready
  if (typeof document === 'undefined') return
  if (ready) document.documentElement.setAttribute('data-portal-ready', 'true')
  else document.documentElement.removeAttribute('data-portal-ready')
}

export function applyOrbitSettings(controls: OrbitControls) {
  const azimuth = degreesToRadians(orbitSettings.azimuthLimitDeg)
  controls.enableDamping = true
  controls.dampingFactor = orbitSettings.dampingFactor
  controls.rotateSpeed = orbitSettings.rotateSpeed
  controls.zoomSpeed = orbitSettings.zoomSpeed
  controls.enablePan = false
  controls.minAzimuthAngle = -azimuth
  controls.maxAzimuthAngle = azimuth
  controls.minPolarAngle = degreesToRadians(orbitSettings.minPolarDeg)
  controls.maxPolarAngle = degreesToRadians(orbitSettings.maxPolarDeg)
  controls.minDistance = orbitSettings.minDistance
  controls.maxDistance = orbitSettings.maxDistance
  controls.target.set(...ORBIT_TARGET)
}

const raycaster = new Raycaster()
const pointer = new Vector2()
const ndc = new Vector2()
const hit = new Vector3()
const localHit = new Vector3()
let hoverTarget = 0
let nextPulse = 0
let lastPulseAt = -100
let press: { x: number; y: number; dragged: boolean } | null = null
const DRAG_PIXELS = 8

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

/** Hooks hover and click pulses up to the stage. Orbit owns the camera. */
export function attachInput(element: HTMLElement, getPortal: () => Mesh | null) {
  const setPointer = (event: PointerEvent) => {
    const rect = element.getBoundingClientRect()
    const mapped = pointerToNdc(event.clientX, event.clientY, rect)
    ndc.set(mapped.x, mapped.y)
    pointer.copy(ndc)
    raycaster.setFromCamera(pointer, camera)
    const portal = getPortal()
    const local = portal ? hitPortal(portal) : null
    hoverTarget = local ? 1 : 0
    return local
  }

  const onMove = (event: PointerEvent) => {
    setPointer(event)
    if (!press) return
    const dx = event.clientX - press.x
    const dy = event.clientY - press.y
    if (dx * dx + dy * dy > DRAG_PIXELS * DRAG_PIXELS) press.dragged = true
  }

  const onDown = (event: PointerEvent) => {
    press = { x: event.clientX, y: event.clientY, dragged: false }
    setPointer(event)
  }

  const onUp = (event: PointerEvent) => {
    const local = setPointer(event)
    const click = press && !press.dragged
    press = null
    if (click && local) addPulse(local.x, local.y, true)
  }

  const onCancel = () => {
    press = null
    hoverTarget = 0
  }

  const onLeave = () => {
    hoverTarget = 0
  }

  element.addEventListener('pointermove', onMove)
  element.addEventListener('pointerdown', onDown)
  element.addEventListener('pointerleave', onLeave)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)

  const resize = new ResizeObserver(() => {
    const aspect = element.clientWidth / Math.max(1, element.clientHeight)
    camera.aspect = aspect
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
    },
    dispose() {
      resize.disconnect()
      element.removeEventListener('pointermove', onMove)
      element.removeEventListener('pointerdown', onDown)
      element.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
    },
  }
}
