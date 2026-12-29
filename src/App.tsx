import { addEffect } from '@react-three/fiber'
import { Leva, useControls } from 'leva'
import { useEffect, useRef, useState } from 'react'
import type { Mesh } from 'three'
import PortalScene from './scene/PortalScene'
import { ORBIT_DEFAULTS, VARIANTS, VARIANT_DEFAULTS, isVariant, variantFromKey, type Variant } from './settings'
import {
  applyVariant,
  attachInput,
  orbitSettings,
  reducedMotion,
  variantColors,
  variantValues,
} from './shared'

const LABELS: Record<Variant, string> = {
  red: 'Red',
  blue: 'Blue',
  green: 'Green',
}

function variantFolder(variant: Variant) {
  const defaults = VARIANT_DEFAULTS[variant]
  const patternLabel = variant === 'red' ? 'cracks' : variant === 'blue' ? 'caustics' : 'glyphs'
  return {
    speed: {
      value: reducedMotion ? 0.15 : defaults.speed,
      min: 0,
      max: 4,
      step: 0.01,
    },
    distortion: { value: defaults.distortion, min: 0, max: 3, step: 0.01 },
    pattern: { value: defaults.pattern, min: 0.2, max: 2.5, step: 0.01, label: patternLabel },
    rimGlow: { value: defaults.rimGlow, min: 0, max: 3, step: 0.01, label: 'rim glow' },
    depth: { value: defaults.depth, min: 0.3, max: 2.5, step: 0.01 },
    bloom: { value: defaults.bloom, min: 0, max: 1.5, step: 0.01 },
    outer: defaults.outer,
    inner: defaults.inner,
    accent: defaults.accent,
    rim: defaults.rim,
  }
}

function usePortalControls(variant: Variant, onVariant: (variant: Variant) => void) {
  const [{ variant: selected }, set] = useControls(() => ({
    variant: {
      value: variant,
      options: [...VARIANTS],
      label: 'portal',
    },
  }))
  const seen = useRef(selected)

  const red = useControls('Red', variantFolder('red'), { collapsed: true })
  const blue = useControls('Blue', variantFolder('blue'), { collapsed: true })
  const green = useControls('Green', variantFolder('green'), { collapsed: true })

  // Only a change the panel itself made should move the portal. A stale select
  // value must not undo a button or a key.
  useEffect(() => {
    if (selected === seen.current) return
    seen.current = selected
    if (isVariant(selected) && selected !== variant) onVariant(selected)
  }, [selected, variant, onVariant])

  useEffect(() => {
    if (selected === variant) return
    seen.current = variant
    set({ variant })
  }, [variant, selected, set])

  useEffect(() => {
    const folders = { red, blue, green }
    for (const name of VARIANTS) {
      const controls = folders[name]
      variantValues[name].speed = controls.speed
      variantValues[name].distortion = controls.distortion
      variantValues[name].pattern = controls.pattern
      variantValues[name].rimGlow = controls.rimGlow
      variantValues[name].depth = controls.depth
      variantValues[name].bloom = controls.bloom
      variantColors[name].outer.set(controls.outer)
      variantColors[name].inner.set(controls.inner)
      variantColors[name].accent.set(controls.accent)
      variantColors[name].rim.set(controls.rim)
    }
    applyVariant(variant)
  }, [red, blue, green, variant])
}

export default function App() {
  const [variant, setVariant] = useState<Variant>('red')
  usePortalControls(variant, setVariant)
  const stage = useRef<HTMLDivElement>(null)
  const portal = useRef<Mesh | null>(null)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 520px)').matches)
  const [panelCollapsed, setPanelCollapsed] = useState(narrow)

  useEffect(() => {
    const query = window.matchMedia('(max-width: 520px)')
    const update = () => {
      setNarrow(query.matches)
      if (query.matches) setPanelCollapsed(true)
    }
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const orbitControls = useControls('Orbit', {
    dampingFactor: {
      value: ORBIT_DEFAULTS.dampingFactor,
      min: 0.02,
      max: 0.2,
      step: 0.005,
      label: 'damping',
    },
    rotateSpeed: { value: ORBIT_DEFAULTS.rotateSpeed, min: 0.1, max: 1.2, step: 0.01, label: 'rotate speed' },
    zoomSpeed: { value: ORBIT_DEFAULTS.zoomSpeed, min: 0.1, max: 1.2, step: 0.01, label: 'zoom speed' },
    azimuthLimitDeg: {
      value: ORBIT_DEFAULTS.azimuthLimitDeg,
      min: 10,
      max: 60,
      step: 1,
      label: 'azimuth limit',
    },
    minPolarDeg: { value: ORBIT_DEFAULTS.minPolarDeg, min: 55, max: 85, step: 1, label: 'min polar' },
    maxPolarDeg: { value: ORBIT_DEFAULTS.maxPolarDeg, min: 90, max: 110, step: 1, label: 'max polar' },
    minDistance: { value: ORBIT_DEFAULTS.minDistance, min: 2.4, max: 4.2, step: 0.05, label: 'min distance' },
    maxDistance: { value: ORBIT_DEFAULTS.maxDistance, min: 6.2, max: 9, step: 0.05, label: 'max distance' },
  }, { collapsed: true })

  useEffect(() => {
    orbitSettings.dampingFactor = orbitControls.dampingFactor
    orbitSettings.rotateSpeed = orbitControls.rotateSpeed
    orbitSettings.zoomSpeed = orbitControls.zoomSpeed
    orbitSettings.azimuthLimitDeg = orbitControls.azimuthLimitDeg
    orbitSettings.minPolarDeg = orbitControls.minPolarDeg
    orbitSettings.maxPolarDeg = orbitControls.maxPolarDeg
    orbitSettings.minDistance = orbitControls.minDistance
    orbitSettings.maxDistance = orbitControls.maxDistance
  }, [orbitControls])

  useEffect(() => {
    applyVariant(variant)
  }, [variant])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const next = variantFromKey(event.key)
      if (next) setVariant(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const input = attachInput(stage.current!, () => portal.current)
    let last = performance.now()
    const stop = addEffect(() => {
      const now = performance.now()
      input.update((now - last) / 1000)
      last = now
    })
    return () => {
      stop()
      input.dispose()
    }
  }, [])

  return (
    <main>
      <div className="stage" ref={stage}>
        <PortalScene variant={variant} onPortal={(mesh) => void (portal.current = mesh)} />
      </div>
      <div className="switcher" role="tablist" aria-label="Portal">
        {VARIANTS.map((name, index) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={variant === name}
            className={variant === name ? 'active' : undefined}
            onClick={() => setVariant(name)}
          >
            {index + 1} {LABELS[name]}
          </button>
        ))}
      </div>
      <div className="caption">
        <h1>Portal walls</h1>
        <p>Drag to orbit the window. Keys 1, 2 and 3 change the membrane.</p>
      </div>
      <Leva
        collapsed={{ collapsed: panelCollapsed, onChange: setPanelCollapsed }}
        titleBar={{ title: 'Portal', filter: false }}
      />
    </main>
  )
}
