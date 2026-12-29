import { levaStore } from 'leva'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { cleanup, render } from 'vitest-browser-react'
import App from './App'
import { VARIANT_DEFAULTS } from './settings'
import { active, applyVariant, colors, orbit, pulses, settings, values } from './shared'
import './style.css'

beforeEach(async () => {
  await page.viewport(1200, 750)
  values.hover = 0
  applyVariant('red')
  for (const pulse of pulses) pulse.set(0, 0, 0, -100)
  levaStore.set({ variant: 'red' }, false)
})

afterEach(async () => {
  await cleanup()
  await page.viewport(1200, 750)
})

async function mountApp() {
  const screen = await render(<App />)
  await expect.poll(() => document.querySelector('canvas')?.width ?? 0).toBeGreaterThan(0)
  await expect.poll(() => values.time).toBeGreaterThan(0)
  return screen
}

function stageCentre() {
  const stage = document.querySelector('.stage')
  if (!(stage instanceof HTMLElement)) throw new Error('No stage')
  const rect = stage.getBoundingClientRect()
  return {
    stage,
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
  }
}

function sendPointer(
  type: 'pointermove' | 'pointerdown' | 'pointerup',
  shift = { x: 0, y: 0 },
) {
  const { stage, clientX, clientY } = stageCentre()
  const event = new PointerEvent(type, {
    bubbles: true,
    clientX: clientX + shift.x,
    clientY: clientY + shift.y,
    pointerType: 'mouse',
    buttons: type === 'pointerdown' ? 1 : 0,
  })
  if (type === 'pointerup') window.dispatchEvent(event)
  else stage.dispatchEvent(event)
}

it('mounts the canvas', async () => {
  await mountApp()
  const canvas = document.querySelector('canvas')
  expect(canvas).toBeInstanceOf(HTMLCanvasElement)
  expect(canvas!.width).toBeGreaterThan(0)
  expect(canvas!.height).toBeGreaterThan(0)
  expect(document.querySelector('[role="alert"]')).toBeNull()
})

it('shows the caption, switcher and panel', async () => {
  const screen = await mountApp()
  await expect.element(screen.getByRole('heading', { name: 'Portal walls' })).toBeVisible()
  await expect.element(screen.getByText(/Drag to orbit the window/)).toBeVisible()
  await expect.element(screen.getByRole('tab', { name: '1 Red' })).toBeVisible()
  await expect.element(screen.getByRole('tab', { name: '2 Blue' })).toBeVisible()
  await expect.element(screen.getByRole('tab', { name: '3 Green' })).toBeVisible()
  await expect.element(screen.getByText('Portal', { exact: true })).toBeVisible()
})

it('lets the controls change the shared settings', async () => {
  await mountApp()
  // The sliders are awkward to drag, so write the leva store the panel owns.
  levaStore.set({ 'Red.bloom': 0.1, 'Red.rimGlow': 2, 'Red.outer': '#112233' }, true)
  await expect.poll(() => settings.bloom).toBe(0.1)
  await expect.poll(() => values.rimGlow).toBe(2)
  await expect.poll(() => colors.outer.getHexString()).toBe('112233')
})

it('switches portal with the buttons and keys', async () => {
  const screen = await mountApp()
  // The canvas keeps drawing, so a normal click can wait forever for the page to settle.
  await screen.getByRole('tab', { name: '2 Blue' }).click({ force: true })
  await expect.poll(() => active.variant).toBe('blue')
  await expect.poll(() => settings.bloom).toBe(VARIANT_DEFAULTS.blue.bloom)

  window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }))
  await expect.poll(() => active.variant).toBe('green')
  await expect.element(screen.getByRole('tab', { name: '3 Green' })).toHaveAttribute('aria-selected', 'true')
})

it('raises hover while the pointer is over the portal', async () => {
  await mountApp()
  await expect
    .poll(
      () => {
        sendPointer('pointermove')
        return values.hover
      },
      { timeout: 5000 },
    )
    .toBeGreaterThan(0.2)
})

it('stores a pulse when the portal is clicked', async () => {
  await mountApp()
  await expect
    .poll(
      () => {
        sendPointer('pointerdown')
        sendPointer('pointerup')
        return pulses.some((pulse) => pulse.w > 0)
      },
      { timeout: 5000 },
    )
    .toBe(true)
})

it('does not pulse when the pointer is dragged', async () => {
  await mountApp()
  await expect
    .poll(
      () => {
        sendPointer('pointermove')
        return values.hover
      },
      { timeout: 5000 },
    )
    .toBeGreaterThan(0.2)
  for (const pulse of pulses) pulse.set(0, 0, 0, -100)
  sendPointer('pointerdown')
  sendPointer('pointermove', { x: 40, y: 0 })
  sendPointer('pointerup', { x: 40, y: 0 })
  expect(pulses.every((pulse) => pulse.w < 0)).toBe(true)
})

it('configures orbit controls with damping, no pan and clamped ranges', async () => {
  await mountApp()
  await expect.poll(() => orbit.controls).not.toBeNull()
  const controls = orbit.controls!
  expect(controls.enableDamping).toBe(true)
  expect(controls.dampingFactor).toBeLessThanOrEqual(0.08)
  expect(controls.enablePan).toBe(false)
  expect(controls.minAzimuthAngle).toBeCloseTo((-35 * Math.PI) / 180)
  expect(controls.maxAzimuthAngle).toBeCloseTo((35 * Math.PI) / 180)
  expect(controls.minPolarAngle).toBeGreaterThan(1)
  expect(controls.maxPolarAngle).toBeLessThan(2)
  expect(controls.minDistance).toBeGreaterThan(2)
  expect(controls.maxDistance).toBeLessThan(9)
  expect(controls.minDistance).toBeLessThan(controls.maxDistance)
})

it('keeps the canvas mounted at phone width', async () => {
  await page.viewport(390, 844)
  const screen = await mountApp()
  await expect.poll(() => document.querySelector('canvas')?.clientWidth ?? 0).toBeGreaterThan(300)
  await expect.element(screen.getByRole('heading', { name: 'Portal walls' })).toBeVisible()
  await expect.element(screen.getByRole('tab', { name: '1 Red' })).toBeVisible()
})
