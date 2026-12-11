import { useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { useAnimatedMaterial, useNodeMaterial, useNodeVisual } from '../../hooks/useNodeVisual'
import type { OracleComponent, Vec3 } from '../../types'
import { NodeLabel } from './NodeLabel'
import { addVec } from '../../utils/vec'

/**
 * Processes and client programs: glowing spheres (background processes),
 * a capsule (server process), a laptop (user process) and a tower (listener).
 */
export function ProcessNode({ component }: { component: OracleComponent }) {
  const { id, shape, position, size, color } = component
  const { hovered, selected, status, availability, alert, handlers } = useNodeVisual(id)
  const group = useRef<THREE.Group>(null)
  const material = useNodeMaterial(color, 0.95, 0.35)
  const halo = useNodeMaterial(color, 0.12, 0.8)
  useAnimatedMaterial(material, { baseOpacity: 0.95, baseEmissive: 0.35, status, hovered, selected, group, availability, alert })
  useAnimatedMaterial(halo, { baseOpacity: 0.12, baseEmissive: 0.8, status, hovered, selected, availability, alert })

  let labelY = 1
  let body: ReactNode = null
  if (shape === 'sphere') {
    const r = size[0]
    labelY = r + 0.55
    body = (
      <>
        <mesh material={material} {...handlers}>
          <sphereGeometry args={[r, 32, 32]} />
        </mesh>
        <mesh material={halo} scale={1.55} raycast={() => null}>
          <sphereGeometry args={[r, 24, 24]} />
        </mesh>
      </>
    )
  } else if (shape === 'capsule') {
    const [r, len] = size
    labelY = len / 2 + r + 0.6
    body = (
      <>
        <mesh material={material} {...handlers}>
          <capsuleGeometry args={[r, len, 8, 24]} />
        </mesh>
        <mesh material={halo} scale={1.4} raycast={() => null}>
          <capsuleGeometry args={[r, len, 6, 16]} />
        </mesh>
      </>
    )
  } else if (shape === 'laptop') {
    const [w, h, d] = size
    labelY = h + 0.2
    body = (
      <group {...handlers}>
        {/* base */}
        <mesh material={material} position={[0, -h / 2 + 0.06, 0]}>
          <boxGeometry args={[w, 0.12, d]} />
        </mesh>
        {/* screen, tilted back */}
        <mesh material={material} position={[0, 0.06, -d / 2 + 0.05]} rotation={[-0.25, 0, 0]}>
          <boxGeometry args={[w, h - 0.1, 0.08]} />
        </mesh>
        <mesh position={[0, 0.06, -d / 2 + 0.1]} rotation={[-0.25, 0, 0]} raycast={() => null}>
          <planeGeometry args={[w * 0.88, (h - 0.1) * 0.82]} />
          <meshBasicMaterial color="#1b1036" />
        </mesh>
        <mesh position={[0, 0.12, -d / 2 + 0.11]} rotation={[-0.25, 0, 0]} raycast={() => null}>
          <planeGeometry args={[w * 0.6, 0.08]} />
          <meshBasicMaterial color="#d2b3ff" />
        </mesh>
      </group>
    )
  } else if (shape === 'tower') {
    const [w, h, d] = size
    labelY = h / 2 + 0.75
    body = (
      <group {...handlers}>
        <mesh material={material}>
          <boxGeometry args={[w, h, d]} />
        </mesh>
        {[-0.5, -0.15, 0.2, 0.55].map((f) => (
          <mesh key={f} position={[0, f * h * 0.8, d / 2 + 0.01]} raycast={() => null}>
            <planeGeometry args={[w * 0.7, 0.06]} />
            <meshBasicMaterial color="#1b1036" />
          </mesh>
        ))}
        <mesh material={material} position={[0, h / 2 + 0.25, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.5, 8]} />
        </mesh>
        <mesh material={halo} position={[0, h / 2 + 0.55, 0]} raycast={() => null}>
          <sphereGeometry args={[0.14, 16, 16]} />
        </mesh>
      </group>
    )
  }

  const labelPos: Vec3 = [position[0], position[1] + labelY, position[2]]
  return (
    <>
      <group ref={group} position={position}>
        {body}
      </group>
      <NodeLabel
        id={id}
        text={component.shortName ?? component.name}
        color={color}
        position={component.labelOffset ? addVec(position, component.labelOffset) : labelPos}
        status={status}
        availability={availability}
        hovered={hovered}
        selected={selected}
      />
    </>
  )
}
