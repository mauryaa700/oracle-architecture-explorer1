import { useMemo } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import type { NodeStatus } from '../../hooks/useNodeVisual'
import type { Availability } from '../../store/useExplorerStore'
import type { Vec3 } from '../../types'

/** Crisp outline of a box whose opacity follows the node status. */
const RED = new THREE.Color('#ff2d3d')

export function BoxEdges({ size, color, opacity, status, hovered, alert, availability }: { size: Vec3; color: string; opacity: number; status: NodeStatus; hovered?: boolean; alert?: boolean; availability?: Availability }) {
  const geometry = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), [size])
  const material = useMemo(() => new THREE.LineBasicMaterial({ color, transparent: true, opacity }), [color, opacity])
  const baseColor = useMemo(() => new THREE.Color(color), [color])
  useFrame((state, dt) => {
    const k = 1 - Math.exp(-dt * 9)
    let target = hovered ? 1 : status === 'dim' ? opacity * 0.3 : status === 'active' ? Math.min(1, opacity * 1.6) : opacity
    if (alert) target = 0.55 + 0.45 * Math.sin(state.clock.elapsedTime * 9)
    if (availability === 'absent') target = 0
    material.opacity += (target - material.opacity) * (availability === 'absent' ? 1 - Math.exp(-dt * 2.5) : k)
    material.visible = material.opacity > 0.005
    material.color.lerp(alert ? RED : baseColor, k)
  })
  return <lineSegments geometry={geometry} material={material} raycast={() => null} />
}
