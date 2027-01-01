import { levaStore } from 'leva'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'
import { cleanup, render } from 'vitest-browser-react'
import App from './App'
import { NOISE_SIZE, VARIANT_DEFAULTS } from './settings'
import { active, applyVariant, colors, orbit, portalReady, pulses, settings, values } from './shared'
import './style.css'

function resetClock() {
  values.time = 0
  values.flow = 0
}

beforeEach(async () => {
  await page.viewport(1200, 750)
  values.hover = 0
  resetClock()
  applyVariant('red')
  for (const pulse of pulses) pulse.set(0, 0, 0, -100)
  levaStore.set({ variant: 'red' }, false)
})

afterEach(async () => {
  await cleanup()
  resetClock()
  await page.viewport(1200, 750)
})

async function mountApp() {
  const screen = await render(<App />)
  await expect.poll(() => portalReady.current).toBe(true)
  await expect.poll(() => document.documentElement.getAttribute('data-portal-ready')).toBe('true')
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
  type: 'pointermove' | 'pointerdown' | 'pointerup' | 'pointercancel',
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
  if (type === 'pointerup' || type === 'pointercancel') window.dispatchEvent(event)
  else stage.dispatchEvent(event)
}

function rectsDisjoint(a: DOMRect, b: DOMRect) {
  return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom
}

function isClippedFromView(element: Element) {
  const rect = element.getBoundingClientRect()
  if (rect.width < 1 || rect.height < 1) return true
  let node: Element | null = element
  while (node) {
    const style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return true
    const parent: Element | null = node.parentElement
    if (parent) {
      const parentStyle = getComputedStyle(parent)
      const parentRect = parent.getBoundingClientRect()
      const clips =
        parentStyle.overflow === 'hidden' ||
        parentStyle.overflowY === 'hidden' ||
        parentStyle.overflowX === 'hidden'
      if (clips && (parentRect.height < 1 || rect.bottom <= parentRect.top || rect.top >= parentRect.bottom)) {
        return true
      }
    }
    node = parent
  }
  return false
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
  await expect.poll(() => settings.bloom, { timeout: 10_000 }).toBe(0.1)
  await expect.poll(() => values.rimGlow, { timeout: 10_000 }).toBe(2)
  await expect.poll(() => colors.outer.getHexString(), { timeout: 10_000 }).toBe('112233')
})

it('switches portal with the buttons and keys', async () => {
  const screen = await mountApp()
  const blue = screen.getByRole('tab', { name: '2 Blue' })
  await expect.element(blue).toBeVisible()
  const blueTab = blue.element()
  if (!(blueTab instanceof HTMLElement)) throw new Error('Missing Blue tab')
  blueTab.click()
  await expect.poll(() => active.variant).toBe('blue')
  await expect.poll(() => settings.bloom).toBe(VARIANT_DEFAULTS.blue.bloom)

  window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }))
  await expect.poll(() => active.variant).toBe('green')
  await expect.element(screen.getByRole('tab', { name: '3 Green' })).toHaveAttribute('aria-selected', 'true')
})

it('keeps one noise volume and writes readiness only on variant changes', async () => {
  // The smaller viewport avoids unnecessary software-rendering work in CI.
  await page.viewport(390, 844)
  const storage = vi.spyOn(WebGL2RenderingContext.prototype, 'texStorage3D')
  const image = vi.spyOn(WebGL2RenderingContext.prototype, 'texImage3D')
  let writes = 0
  const observer = new MutationObserver((records) => {
    writes += records.length
  })
  const frames = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    })
  const allocations = () => {
    const counts = [...storage.mock.calls, ...image.mock.calls]
    return counts.filter(([target, , , width, height, depth]) =>
      target === WebGL2RenderingContext.TEXTURE_3D &&
      width === NOISE_SIZE && height === NOISE_SIZE && depth === NOISE_SIZE,
    ).length
  }
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-portal-ready'] })
  try {
    await mountApp()
    await expect.poll(allocations).toBeGreaterThan(0)
    await frames()
    const first = allocations()
    const initialWrites = writes
    await frames()
    expect(writes).toBe(initialWrites)

    for (const [key, variant] of [['2', 'blue'], ['3', 'green']]) {
      const before = writes
      window.dispatchEvent(new KeyboardEvent('keydown', { key }))
      await expect.poll(() => active.variant).toBe(variant)
      // The selected tab changes before R3F's material commits. Wait for false → true.
      await expect.poll(() => writes, { timeout: 10_000 }).toBe(before + 2)
      await expect.poll(() => document.documentElement.dataset.portalReady).toBe('true')
      await frames()
      expect(allocations()).toBe(first)
    }

    expect(writes - initialWrites).toBe(4)
    await cleanup()
    expect(document.documentElement.dataset.portalReady).toBeUndefined()
  } finally {
    observer.disconnect()
    storage.mockRestore()
    image.mockRestore()
  }
})

it('raises hover while the pointer is over the portal', async () => {
  await mountApp()
  sendPointer('pointermove')
  await expect.poll(() => values.hover, { timeout: 5000 }).toBeGreaterThan(0.2)
})

it('stores a pulse when the portal is clicked', async () => {
  await mountApp()
  sendPointer('pointerdown')
  sendPointer('pointerup')
  await expect.poll(() => pulses.some((pulse) => pulse.w > 0)).toBe(true)
})

it('does not pulse when the pointer is dragged', async () => {
  await mountApp()
  sendPointer('pointermove')
  await expect.poll(() => values.hover, { timeout: 5000 }).toBeGreaterThan(0.2)
  for (const pulse of pulses) pulse.set(0, 0, 0, -100)
  sendPointer('pointerdown')
  sendPointer('pointermove', { x: 40, y: 0 })
  sendPointer('pointerup', { x: 40, y: 0 })
  expect(pulses.every((pulse) => pulse.w <= 0)).toBe(true)
})

it('clears a cancelled portal press and hover without emitting a pulse', async () => {
  await page.viewport(390, 844)
  await mountApp()
  sendPointer('pointerdown')
  await expect.poll(() => values.hover, { timeout: 5000 }).toBeGreaterThan(0.2)
  sendPointer('pointercancel')
  expect(pulses.every((pulse) => pulse.w === -100)).toBe(true)
  await expect.poll(() => values.hover, { timeout: 5000 }).toBeLessThan(0.1)

  // A subsequent release cannot complete the cancelled press.
  sendPointer('pointerup')
  expect(pulses.every((pulse) => pulse.w === -100)).toBe(true)

  // Two immediate, deliberate taps must still each emit a pulse.
  sendPointer('pointerdown')
  sendPointer('pointerup')
  sendPointer('pointerdown')
  sendPointer('pointerup')
  expect(pulses.filter((pulse) => pulse.w > -100)).toHaveLength(2)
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

it('starts the phone panel collapsed and keeps the switcher off the caption', async () => {
  await page.viewport(390, 844)
  const screen = await mountApp()
  await expect.element(screen.getByText('Portal', { exact: true })).toBeVisible()

  for (const label of ['Red', 'Blue', 'Green', 'Orbit', 'damping']) {
    const nodes = [...document.querySelectorAll('div, label, span')].filter(
      (node) => node.textContent?.trim() === label,
    )
    expect(nodes.length).toBeGreaterThan(0)
    expect(nodes.every((node) => isClippedFromView(node))).toBe(true)
  }

  const switcher = document.querySelector('.switcher')
  const caption = document.querySelector('.caption')
  if (!(switcher instanceof HTMLElement) || !(caption instanceof HTMLElement)) {
    throw new Error('Missing switcher or caption')
  }
  expect(rectsDisjoint(switcher.getBoundingClientRect(), caption.getBoundingClientRect())).toBe(true)
})
