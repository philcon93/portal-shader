import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { PointLight } from 'three'
import { PORTAL_HEIGHT, PORTAL_WIDTH } from '../settings'
import { colors, values } from '../shared'

const FRAME = 0.2
const DEPTH = 0.18
const OPEN_W = PORTAL_WIDTH
const OPEN_H = PORTAL_HEIGHT
const OUTER_W = OPEN_W + FRAME * 2
const OUTER_H = OPEN_H + FRAME * 2

function PortalLight() {
  const light = useRef<PointLight>(null)
  useFrame(() => {
    if (!light.current) return
    light.current.color.copy(colors.inner).lerp(colors.accent, 0.25)
    light.current.intensity = 1.15 + values.hover * 0.5
  })
  return <pointLight ref={light} position={[0, 0.18, 0.42]} distance={5.5} decay={2} />
}

function Box({
  position,
  size,
  color,
  roughness = 0.78,
}: {
  position: [number, number, number]
  size: [number, number, number]
  color: string
  roughness?: number
}) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={0.12} />
    </mesh>
  )
}

/** A dark wall, a stone window, and a little floor. The portal sits in the opening. */
export default function Room() {
  const y = 0.18
  const stone = '#4a4034'
  const lip = '#8a735c'
  const sill = '#3a3228'

  return (
    <>
      <color attach="background" args={['#2a2430']} />
      <ambientLight intensity={0.28} />
      <hemisphereLight args={['#3a3450', '#1a1410', 0.45]} />
      <directionalLight position={[1.4, 2.2, 2.4]} intensity={0.85} color="#e0d0bc" />
      <PortalLight />

      <mesh position={[0, 0.3, -0.08]}>
        <planeGeometry args={[14, 9]} />
        <meshBasicMaterial color="#3d3548" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.24, 1.4]}>
        <planeGeometry args={[14, 10]} />
        <meshBasicMaterial color="#2a2430" />
      </mesh>
      <mesh position={[0, -1.18, 0.02]}>
        <boxGeometry args={[14, 0.08, 0.06]} />
        <meshBasicMaterial color="#52485c" />
      </mesh>

      <Box position={[-(OPEN_W + FRAME) / 2, y, DEPTH / 2]} size={[FRAME, OUTER_H, DEPTH]} color={stone} />
      <Box position={[(OPEN_W + FRAME) / 2, y, DEPTH / 2]} size={[FRAME, OUTER_H, DEPTH]} color={stone} />
      <Box position={[0, y + (OPEN_H + FRAME) / 2, DEPTH / 2]} size={[OPEN_W, FRAME, DEPTH]} color={stone} />
      <Box position={[0, y - (OPEN_H + FRAME) / 2, DEPTH / 2]} size={[OPEN_W, FRAME, DEPTH]} color={stone} />

      <Box
        position={[-(OPEN_W + 0.045) / 2, y, DEPTH + 0.012]}
        size={[0.045, OPEN_H + 0.09, 0.035]}
        color={lip}
        roughness={0.55}
      />
      <Box
        position={[(OPEN_W + 0.045) / 2, y, DEPTH + 0.012]}
        size={[0.045, OPEN_H + 0.09, 0.035]}
        color={lip}
        roughness={0.55}
      />
      <Box
        position={[0, y + (OPEN_H + 0.045) / 2, DEPTH + 0.012]}
        size={[OPEN_W, 0.045, 0.035]}
        color={lip}
        roughness={0.55}
      />
      <Box
        position={[0, y - (OPEN_H + 0.045) / 2, DEPTH + 0.012]}
        size={[OPEN_W, 0.045, 0.035]}
        color={lip}
        roughness={0.55}
      />

      <Box
        position={[0, y - OPEN_H / 2 - FRAME - 0.055, DEPTH / 2 + 0.07]}
        size={[OUTER_W + 0.18, 0.11, DEPTH + 0.14]}
        color={sill}
      />
    </>
  )
}
