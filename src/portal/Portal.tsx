import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { DoubleSide, ShaderMaterial, type Mesh } from 'three'
import { PORTAL_HEIGHT, PORTAL_WIDTH, type Variant } from '../settings'
import { colors, createNoiseTexture, pulses, setPortalReady, values } from '../shared'
import { fragmentShaders, vertexShader } from './shaders'

export default function Portal({
  meshRef,
  variant,
}: {
  meshRef: (mesh: Mesh | null) => void
  variant: Variant
}) {
  // All variants sample the same seeded volume. Keep it for the portal's lifetime.
  const noise = useMemo(createNoiseTexture, [])
  const material = useMemo(
    () => new ShaderMaterial({
      vertexShader,
      fragmentShader: fragmentShaders[variant],
      uniforms: {
        uNoise: { value: noise },
        uTime: { value: 0 },
        uFlow: { value: 0 },
        uDistortion: { value: 0 },
        uPattern: { value: 0 },
        uRimGlow: { value: 0 },
        uDepth: { value: 0 },
        uHover: { value: 0 },
        uOuter: { value: colors.outer },
        uInner: { value: colors.inner },
        uAccent: { value: colors.accent },
        uRim: { value: colors.rim },
        uPulses: { value: pulses },
      },
      side: DoubleSide,
    }),
    [noise, variant],
  )

  useEffect(
    () => () => {
      setPortalReady(false)
      material.dispose()
    },
    [material],
  )

  useEffect(() => () => noise.dispose(), [noise])

  useFrame(() => {
    const u = material.uniforms
    u.uTime.value = values.time
    u.uFlow.value = values.flow
    u.uDistortion.value = values.distortion
    u.uPattern.value = values.pattern
    u.uRimGlow.value = values.rimGlow
    u.uDepth.value = values.depth
    u.uHover.value = values.hover
    setPortalReady(true)
  })

  return (
    <mesh ref={meshRef} material={material} position={[0, 0.18, 0]}>
      <planeGeometry args={[PORTAL_WIDTH, PORTAL_HEIGHT]} />
    </mesh>
  )
}
