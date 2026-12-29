import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { ORBIT_TARGET, cameraDistanceForAspect } from '../settings'
import { applyOrbitSettings, camera, orbit } from '../shared'

/** Slow orbit in front of the wall. Damping is applied every frame. */
export default function OrbitRig() {
  const { gl, size } = useThree()
  const framed = useRef(cameraDistanceForAspect(1))
  const controls = useRef<OrbitControls | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const next = new OrbitControls(camera, gl.domElement)
    next.target.set(...ORBIT_TARGET)
    applyOrbitSettings(next)
    next.update()
    controls.current = next
    orbit.controls = next
    setReady(true)
    return () => {
      next.dispose()
      if (orbit.controls === next) orbit.controls = null
      controls.current = null
      setReady(false)
    }
  }, [gl])

  useEffect(() => {
    if (!ready || !controls.current) return
    const aspect = size.width / Math.max(1, size.height)
    const distance = cameraDistanceForAspect(aspect)
    const current = camera.position.distanceTo(controls.current.target)
    // Keep a zoom the user chose. Only reframe while the camera is still at the last default.
    if (Math.abs(current - framed.current) < 0.08) {
      const offset = camera.position.clone().sub(new Vector3(...ORBIT_TARGET))
      if (offset.lengthSq() < 1e-6) offset.set(0, 0, 1)
      offset.setLength(distance)
      camera.position.set(ORBIT_TARGET[0] + offset.x, ORBIT_TARGET[1] + offset.y, ORBIT_TARGET[2] + offset.z)
      controls.current?.update()
    }
    framed.current = distance
  }, [ready, size.width, size.height])

  useFrame(() => {
    const next = controls.current
    if (!next) return
    applyOrbitSettings(next)
    next.update()
  })

  return null
}
