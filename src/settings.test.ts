import { expect, it } from 'vitest'
import {
  NOISE_SIZE,
  PORTAL_HEIGHT,
  PORTAL_WIDTH,
  PULSES,
  STEPS,
  VARIANTS,
  VARIANT_DEFAULTS,
  ORBIT_DEFAULTS,
  cameraDistanceForAspect,
  cameraZoomForAspect,
  clamp,
  degreesToRadians,
  isVariant,
  pointerToNdc,
  variantFromKey,
} from './settings'

const rect = { left: 10, top: 20, width: 200, height: 100 }

it('keeps a value inside its range', () => {
  expect(clamp(1.4, 0, 1)).toBe(1)
  expect(clamp(-2, 0, 1)).toBe(0)
  expect(clamp(0.4, 0, 1)).toBe(0.4)
})

it('maps the centre of an element to the origin', () => {
  expect(pointerToNdc(110, 70, rect)).toEqual({ x: 0, y: 0 })
})

it('maps the corners to clip space', () => {
  expect(pointerToNdc(10, 20, rect)).toEqual({ x: -1, y: 1 })
  expect(pointerToNdc(210, 120, rect)).toEqual({ x: 1, y: -1 })
})

it('survives a zero-size rect', () => {
  const flat = pointerToNdc(10, 20, { left: 10, top: 20, width: 0, height: 0 })
  expect(Number.isFinite(flat.x)).toBe(true)
  expect(Number.isFinite(flat.y)).toBe(true)
})

it('pulls the camera back on a narrow screen', () => {
  expect(cameraDistanceForAspect(1.6)).toBe(4.45)
  expect(cameraDistanceForAspect(0.8)).toBe(4.75)
  expect(cameraDistanceForAspect(0.46)).toBe(6.05)
  expect(cameraDistanceForAspect(0.2)).toBe(6.05)
})

it('keeps camera zoom at 1', () => {
  expect(cameraZoomForAspect()).toBe(1)
})

it('maps keys 1, 2 and 3 to the three portals', () => {
  expect(variantFromKey('1')).toBe('red')
  expect(variantFromKey('2')).toBe('blue')
  expect(variantFromKey('3')).toBe('green')
  expect(variantFromKey('4')).toBeNull()
  expect(isVariant('blue')).toBe(true)
  expect(isVariant('gold')).toBe(false)
  expect(VARIANTS).toEqual(['red', 'blue', 'green'])
})

it('keeps each variant inside the leva ranges', () => {
  for (const variant of VARIANTS) {
    const defaults = VARIANT_DEFAULTS[variant]
    expect(defaults.speed).toBeGreaterThanOrEqual(0)
    expect(defaults.speed).toBeLessThanOrEqual(4)
    expect(defaults.distortion).toBeGreaterThanOrEqual(0)
    expect(defaults.distortion).toBeLessThanOrEqual(3)
    expect(defaults.pattern).toBeGreaterThanOrEqual(0.2)
    expect(defaults.pattern).toBeLessThanOrEqual(2.5)
    expect(defaults.rimGlow).toBeGreaterThanOrEqual(0)
    expect(defaults.rimGlow).toBeLessThanOrEqual(3)
    expect(defaults.depth).toBeGreaterThanOrEqual(0.3)
    expect(defaults.depth).toBeLessThanOrEqual(2.5)
    expect(defaults.bloom).toBeGreaterThanOrEqual(0)
    expect(defaults.bloom).toBeLessThanOrEqual(1.5)
    for (const colour of [defaults.outer, defaults.inner, defaults.accent, defaults.rim]) {
      expect(colour).toMatch(/^#[0-9a-fA-F]{6}$/)
    }
  }
})

it('keeps the orbit defaults damped, unpanned and clamped', () => {
  expect(ORBIT_DEFAULTS.dampingFactor).toBeGreaterThan(0)
  expect(ORBIT_DEFAULTS.dampingFactor).toBeLessThanOrEqual(0.08)
  expect(ORBIT_DEFAULTS.rotateSpeed).toBeLessThan(1)
  expect(ORBIT_DEFAULTS.zoomSpeed).toBeLessThan(1)
  expect(ORBIT_DEFAULTS.azimuthLimitDeg).toBe(35)
  expect(ORBIT_DEFAULTS.minPolarDeg).toBeGreaterThan(55)
  expect(ORBIT_DEFAULTS.maxPolarDeg).toBeLessThan(110)
  expect(ORBIT_DEFAULTS.minPolarDeg).toBeLessThan(ORBIT_DEFAULTS.maxPolarDeg)
  expect(ORBIT_DEFAULTS.minDistance).toBeLessThan(cameraDistanceForAspect(1.6))
  expect(ORBIT_DEFAULTS.maxDistance).toBeGreaterThan(cameraDistanceForAspect(0.46))
  expect(degreesToRadians(180)).toBeCloseTo(Math.PI)
})

it('keeps the shader constants laptop-friendly', () => {
  expect(STEPS).toBe(28)
  expect(NOISE_SIZE).toBe(64)
  expect(PULSES).toBe(6)
  expect(PORTAL_WIDTH).toBeLessThan(PORTAL_HEIGHT)
})
