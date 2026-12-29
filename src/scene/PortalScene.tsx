import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import type { Mesh } from 'three'
import { ACESFilmicToneMapping, HalfFloatType, Vector2, WebGLRenderTarget } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import Portal from '../portal/Portal'
import { BLOOM_RADIUS, BLOOM_THRESHOLD, type Variant } from '../settings'
import { camera, settings } from '../shared'
import OrbitRig from './OrbitRig'
import Room from './Room'

function Effects() {
  const { gl, scene, size, viewport } = useThree()

  const { composer, bloom } = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 })
    const composer = new EffectComposer(gl, target)
    const bloom = new UnrealBloomPass(new Vector2(1, 1), 0, BLOOM_RADIUS, BLOOM_THRESHOLD)
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    return { composer, bloom }
  }, [gl, scene])

  useEffect(() => {
    composer.setPixelRatio(viewport.dpr)
    composer.setSize(size.width, size.height)
  }, [composer, size.width, size.height, viewport.dpr])

  useEffect(
    () => () => {
      composer.passes.forEach((pass) => pass.dispose())
      composer.dispose()
    },
    [composer],
  )

  // A positive priority takes over rendering from React Three Fiber.
  useFrame(() => {
    bloom.strength = settings.bloom
    composer.render()
  }, 1)

  return null
}

export default function PortalScene({
  variant,
  onPortal,
}: {
  variant: Variant
  onPortal: (mesh: Mesh | null) => void
}) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={camera}
      gl={{ antialias: false, toneMapping: ACESFilmicToneMapping }}
      onCreated={({ gl }) => {
        gl.toneMapping = ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
      }}
    >
      <Room />
      <Portal variant={variant} meshRef={onPortal} />
      <OrbitRig />
      <Effects />
    </Canvas>
  )
}
