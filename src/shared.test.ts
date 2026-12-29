import { LinearFilter, RedFormat, RepeatWrapping } from 'three'
import { beforeAll, expect, it, vi } from 'vitest'
import { NOISE_SIZE, PULSES, VARIANT_DEFAULTS } from './settings'

vi.stubGlobal('window', {
  matchMedia: () => ({ matches: false }),
})

let shared: typeof import('./shared')

beforeAll(async () => {
  shared = await import('./shared')
})

it('builds a seeded 64³ noise volume', () => {
  const first = shared.createNoiseTexture()
  const second = shared.createNoiseTexture()

  expect(first.image.width).toBe(NOISE_SIZE)
  expect(first.image.height).toBe(NOISE_SIZE)
  expect(first.image.depth).toBe(NOISE_SIZE)
  expect(first.format).toBe(RedFormat)
  expect(first.minFilter).toBe(LinearFilter)
  expect(first.magFilter).toBe(LinearFilter)
  expect(first.wrapS).toBe(RepeatWrapping)
  expect(first.wrapT).toBe(RepeatWrapping)
  expect(first.wrapR).toBe(RepeatWrapping)

  const a = first.image.data as Uint8Array
  const b = second.image.data as Uint8Array
  expect(Array.from(a.slice(0, 16))).toEqual(Array.from(b.slice(0, 16)))

  first.dispose()
  second.dispose()
})

it('starts on the red portal with that variant’s defaults', () => {
  const red = VARIANT_DEFAULTS.red
  expect(shared.active.variant).toBe('red')
  expect(shared.values.distortion).toBe(red.distortion)
  expect(shared.values.pattern).toBe(red.pattern)
  expect(shared.values.rimGlow).toBe(red.rimGlow)
  expect(shared.values.depth).toBe(red.depth)
  expect(shared.settings.bloom).toBe(red.bloom)
  expect(`#${shared.colors.outer.getHexString()}`).toBe(red.outer)
  expect(`#${shared.colors.inner.getHexString()}`).toBe(red.inner)
  expect(`#${shared.colors.accent.getHexString()}`).toBe(red.accent)
  expect(`#${shared.colors.rim.getHexString()}`).toBe(red.rim)
  expect(shared.pulses).toHaveLength(PULSES)
  expect(shared.pulses.every((pulse) => pulse.w === -100)).toBe(true)
})

it('copies another variant into the active values', () => {
  shared.applyVariant('blue')
  expect(shared.active.variant).toBe('blue')
  expect(shared.settings.bloom).toBe(VARIANT_DEFAULTS.blue.bloom)
  expect(`#${shared.colors.inner.getHexString()}`).toBe(VARIANT_DEFAULTS.blue.inner)
  shared.applyVariant('red')
})
