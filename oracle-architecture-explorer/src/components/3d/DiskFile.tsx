import { useRef } from 'react'
import * as THREE from 'three'
import { useAnimatedMaterial, useNodeMaterial, useNodeVisual } from '../../hooks/useNodeVisual'
import { getWorldState, useExplorerStore } from '../../store/useExplorerStore'
import type { OracleComponent } from '../../types'
import { addVec } from '../../utils/vec'
import { layoutCylinders } from '../../utils/layoutCylinders'
import { NodeLabel } from './NodeLabel'

/** Disk-style cylinders for physical files. size = [radius, height, count]. */
export function DiskFile({ component }: { component: OracleComponent }) {
  const { id, shape, position, size, color } = component
  const { hovered, selected, status, availability, alert, handlers } = useNodeVisual(id)
  const group = useRef<THREE.Group>(null)
  const material = useNodeMaterial(color, 0.9, 0.2)
  useAnimatedMaterial(material, { baseOpacity: 0.9, baseEmissive: 0.2, status, hovered, selected, group, availability, alert })

  const isCurrentRedo = useExplorerStore((s) => component.redoGroup !== undefined && getWorldState(s).currentRedoGroup === component.redoGroup)
  const [radius, height] = size
  const count = shape === 'cylinders' ? size[2] : 1
  const offsets = layoutCylinders(count, radius)
  const depth = count > 3 ? radius * 2.5 : 0
  const labelPos = component.labelOffset ? addVec(position, component.labelOffset) : addVec(position, [0, height / 2 + 0.55, depth / 2])

  return (
    <>
      <group ref={group} position={position} {...handlers}>
        {offsets.map((o, i) => (
          <group key={i} position={o}>
            <mesh material={material}>
              <cylinderGeometry args={[radius, radius, height, 32]} />
            </mesh>
            {/* disk platter bands */}
            {[-0.25, 0.08, 0.41].map((f) => (
              <mesh key={f} position={[0, f * height, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[radius * 1.005, 0.015, 6, 40]} />
                <meshBasicMaterial color="#0d2a1c" />
              </mesh>
            ))}
            {/* top cap highlight */}
            <mesh position={[0, height / 2 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
              <ringGeometry args={[radius * 0.55, radius * 0.62, 32]} />
              <meshBasicMaterial color="#c9ffe1" transparent opacity={0.5} />
            </mesh>
          </group>
        ))}
      </group>
      <NodeLabel
        id={id}
        text={(component.shortName ?? component.name) + (isCurrentRedo ? ' · CURRENT' : '')}
        color={isCurrentRedo ? '#fde047' : color}
        position={labelPos}
        status={status}
        availability={availability}
        hovered={hovered}
        selected={selected}
      />
    </>
  )
}
