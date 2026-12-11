import { useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useAnimatedMaterial, useNodeMaterial, useNodeVisual } from '../../hooks/useNodeVisual'
import type { OracleComponent, Vec3 } from '../../types'
import { addVec } from '../../utils/vec'
import { BoxEdges } from './BoxEdges'
import { NodeLabel } from './NodeLabel'

/**
 * Memory structures and containers:
 *  - box: a memory area (library cache, large pool...)
 *  - ring: the circular redo log buffer
 *  - platform: a translucent plate (SGA, Shared Pool, storage floor)
 *  - glass: the Oracle instance glass box (not clickable, only its label)
 */
export function MemoryBlock({ component }: { component: OracleComponent }) {
  const { id, shape, position, size, color } = component
  const { hovered, selected, status, availability, alert, handlers } = useNodeVisual(id)
  const group = useRef<THREE.Group>(null)

  const baseOpacity = shape === 'glass' ? 0.045 : shape === 'platform' ? 0.2 : 0.82
  const baseEmissive = shape === 'glass' ? 0.05 : shape === 'platform' ? 0.12 : 0.22
  const material = useNodeMaterial(color, baseOpacity, baseEmissive)
  useMemo(() => {
    if (shape === 'glass' || shape === 'platform') {
      material.depthWrite = false
      material.side = THREE.DoubleSide
    }
  }, [material, shape])
  useAnimatedMaterial(material, {
    baseOpacity,
    baseEmissive,
    status,
    hovered,
    selected,
    group: shape === 'glass' ? undefined : group,
    availability,
    alert,
  })

  let body: ReactNode
  let labelPos: Vec3 = [position[0], position[1] + size[1] / 2 + 0.45, position[2]]

  if (shape === 'ring') {
    body = <RedoRing radius={size[0]} tube={size[1]} material={material} handlers={handlers} active={status === 'active'} />
    labelPos = [position[0], position[1] + size[0] + 0.7, position[2]]
  } else if (shape === 'glass') {
    body = (
      <>
        <mesh material={material} raycast={() => null}>
          <boxGeometry args={size} />
        </mesh>
        <BoxEdges size={size} color="#a9c4ff" opacity={0.35} status={status} hovered={hovered} alert={alert} availability={availability} />
      </>
    )
  } else {
    body = (
      <>
        <mesh material={material} {...handlers}>
          <boxGeometry args={size} />
        </mesh>
        <BoxEdges size={size} color={shape === 'platform' ? color : '#cfe3ff'} opacity={shape === 'platform' ? 0.55 : 0.7} status={status} hovered={hovered} availability={availability} />
      </>
    )
  }

  if (component.labelOffset) labelPos = addVec(position, component.labelOffset)

  return (
    <>
      <group ref={group} position={position}>
        {body}
      </group>
      <NodeLabel
        id={id}
        text={component.shortName ?? component.name}
        color={color}
        position={labelPos}
        status={status}
        availability={availability}
        hovered={hovered}
        selected={selected}
        variant={component.isContainer ? 'container' : 'node'}
      />
    </>
  )
}

/** The redo log buffer drawn as a ring buffer with a moving write head. */
function RedoRing({
  radius,
  tube,
  material,
  handlers,
  active,
}: {
  radius: number
  tube: number
  material: THREE.MeshStandardMaterial
  handlers: ReturnType<typeof useNodeVisual>['handlers']
  active: boolean
}) {
  const head = useRef<THREE.Mesh>(null)
  const extras = useRef<THREE.Group>(null)
  const slots = 16
  useFrame((state) => {
    if (extras.current) extras.current.visible = material.opacity > 0.08
    if (!head.current) return
    const a = state.clock.elapsedTime * (active ? 2.4 : 0.6)
    head.current.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0)
  })
  return (
    <group {...handlers}>
      <mesh material={material}>
        <torusGeometry args={[radius, tube, 16, 48]} />
      </mesh>
      <group ref={extras}>
      {Array.from({ length: slots }, (_, i) => {
        const a = (i / slots) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * radius, Math.sin(a) * radius, 0]} rotation={[0, 0, a]} raycast={() => null}>
            <boxGeometry args={[tube * 2.3, 0.05, tube * 2.3]} />
            <meshBasicMaterial color="#0b1530" transparent opacity={0.6} />
          </mesh>
        )
      })}
      <mesh ref={head} raycast={() => null}>
        <sphereGeometry args={[tube * 0.85, 16, 16]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      </group>
    </group>
  )
}
