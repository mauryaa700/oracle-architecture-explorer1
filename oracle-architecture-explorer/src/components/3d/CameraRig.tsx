import { useEffect } from 'react'
import gsap from 'gsap'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { componentById } from '../../data/components'
import { DEFAULT_CAMERA } from '../../data/layout'
import { useExplorerStore } from '../../store/useExplorerStore'
import type { Vec3 } from '../../types'
import { prefersReducedMotion } from '../../lib/renderMode'

/** Camera position used to focus on a single component. */
function focusFor(id: string): { position: Vec3; lookAt: Vec3 } {
  const c = componentById[id]
  const extent = Math.max(...c.size.slice(0, 2), c.shape === 'cylinders' ? c.size[0] * 5 : 0)
  const dist = c.isContainer ? extent * 0.95 + 4 : extent * 1.8 + 6
  const dir = new THREE.Vector3(0.35, 0.5, 1).normalize().multiplyScalar(dist)
  return {
    position: [c.position[0] + dir.x, c.position[1] + dir.y, c.position[2] + dir.z],
    lookAt: c.position,
  }
}

/** Smoothly flies the camera (and the orbit target) when the store asks for it. */
export function CameraRig() {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null
  const request = useExplorerStore((s) => s.cameraRequest)

  useEffect(() => {
    if (!request || !controls) return
    let goal: { position: Vec3; lookAt: Vec3 }
    if (request.kind === 'component' && request.componentId) goal = focusFor(request.componentId)
    else if (request.kind === 'target' && request.target) goal = { position: request.target.position, lookAt: request.target.lookAt }
    else goal = DEFAULT_CAMERA

    const duration = prefersReducedMotion() ? 0.01 : 1.4
    const tl = gsap.timeline({ onUpdate: () => controls.update() })
    tl.to(camera.position, { x: goal.position[0], y: goal.position[1], z: goal.position[2], duration, ease: 'power2.inOut' }, 0)
    tl.to(controls.target, { x: goal.lookAt[0], y: goal.lookAt[1], z: goal.lookAt[2], duration, ease: 'power2.inOut' }, 0)
    return () => {
      tl.kill()
    }
  }, [request, camera, controls])

  return null
}
