/**
 * Pure helpers and defaults. The shaders and the leva panel both read these, and
 * unit tests can check them without a GPU.
 */

export const STEPS = 28
export const PULSES = 6
export const NOISE_SIZE = 64

export const PORTAL_WIDTH = 1.38
export const PORTAL_HEIGHT = 2.02

export const BLOOM_RADIUS = 0.48
export const BLOOM_THRESHOLD = 0.9

/** Orbit limits. Angles are degrees so the leva panel can show them directly. */
export const ORBIT_DEFAULTS = {
  dampingFactor: 0.06,
  rotateSpeed: 0.42,
  zoomSpeed: 0.5,
  azimuthLimitDeg: 35,
  minPolarDeg: 74,
  maxPolarDeg: 96,
  minDistance: 3.4,
  maxDistance: 7.4,
}

export const ORBIT_TARGET: [number, number, number] = [0, 0.18, 0]

export function degreesToRadians(degrees: number) {
  return (degrees * Math.PI) / 180
}

export const VARIANTS = ['red', 'blue', 'green'] as const
export type Variant = (typeof VARIANTS)[number]

export const VARIANT_DEFAULTS = {
  red: {
    speed: 1,
    distortion: 1,
    pattern: 1,
    rimGlow: 1,
    depth: 1,
    bloom: 0.28,
    outer: '#2c0503',
    inner: '#ff2d0a',
    accent: '#ffb24a',
    rim: '#ff7a32',
  },
  blue: {
    speed: 1,
    distortion: 1,
    pattern: 1,
    rimGlow: 1,
    depth: 1,
    bloom: 0.24,
    outer: '#02101f',
    inner: '#0a62d6',
    accent: '#9eecff',
    rim: '#6ad8ff',
  },
  green: {
    speed: 1,
    distortion: 1,
    pattern: 1,
    rimGlow: 1,
    depth: 1,
    bloom: 0.28,
    outer: '#052016',
    inner: '#1fbf6a',
    accent: '#e7ffb0',
    rim: '#9dffc4',
  },
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

/** Map a pointer on an element into clip space, matching three.js NDC. */
export function pointerToNdc(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
) {
  const width = Math.max(1, rect.width)
  const height = Math.max(1, rect.height)
  return {
    x: ((clientX - rect.left) / width) * 2 - 1,
    y: 1 - ((clientY - rect.top) / height) * 2,
  }
}

/** Pull the camera back on a tall, narrow screen so the doorway stays in view. */
export function cameraDistanceForAspect(aspect: number) {
  const safe = Math.max(aspect, 0.42)
  if (safe < 0.7) return 6.05
  if (safe < 1) return 4.75
  return 4.45
}

export function cameraZoomForAspect() {
  return 1
}

export function isVariant(value: string): value is Variant {
  return (VARIANTS as readonly string[]).includes(value)
}

/** Keys 1, 2 and 3 choose red, blue and green. */
export function variantFromKey(key: string): Variant | null {
  if (key === '1') return 'red'
  if (key === '2') return 'blue'
  if (key === '3') return 'green'
  return null
}
