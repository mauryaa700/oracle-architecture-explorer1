import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { BUFFER_CACHE, BUFFER_CACHE_BLOCK_COUNT, bufferCacheBlockPosition } from '../../data/layout'
import { useAnimatedMaterial, useNodeVisual } from '../../hooks/useNodeVisual'
import { getWorldState, useExplorerStore } from '../../store/useExplorerStore'
import type { OracleComponent, Vec3 } from '../../types'
import { addVec } from '../../utils/vec'
import { BoxEdges } from './BoxEdges'
import { NodeLabel } from './NodeLabel'

/** Deterministic pseudo-random so the cache always looks the same. */
const rand = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

const COLORS = {
  clean: new THREE.Color('#3f86e8'),
  other: new THREE.Color('#5b7fe6'),
  free: new THREE.Color('#1b2a4a'),
  target: new THREE.Color('#35d07f'),
  dirtyRed: new THREE.Color('#ff3b4e'),
}

/**
 * Database Buffer Cache: one instanced mesh draws every buffer (one draw call).
 * The block used by the scenario is a separate mesh so it can glow and pulse.
 */
export function BufferCacheGrid({ component }: { component: OracleComponent }) {
  const { id, position, size, color } = component
  const { hovered, selected, status, availability, alert, handlers } = useNodeVisual(id)
  const mesh = useRef<THREE.InstancedMesh>(null)
  const target = useRef<THREE.Mesh>(null)
  const group = useRef<THREE.Group>(null)
  // White base colour so the per-instance colours show; blue emissive for the glow.
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#2f6fd6', emissiveIntensity: 0.18, transparent: true, opacity: 0.9, roughness: 0.4 }),
    [],
  )
  useAnimatedMaterial(material, { baseOpacity: 0.9, baseEmissive: 0.18, status, hovered, selected, group, availability, alert })

  // The target block is "in the cache" when: cache-hit mode, or the scenario has passed the step that loads it.
  const blockState = useExplorerStore((s) => getWorldState(s).block)

  const others = useMemo(() => {
    const list: number[] = []
    for (let i = 0; i < BUFFER_CACHE_BLOCK_COUNT; i++) if (i !== BUFFER_CACHE.targetBlock) list.push(i)
    return list
  }, [])

  useLayoutEffect(() => {
    const m = mesh.current
    if (!m) return
    const dummy = new THREE.Object3D()
    others.forEach((blockIndex, i) => {
      const [x, y, z] = bufferCacheBlockPosition(blockIndex)
      dummy.position.set(x - position[0], y - position[1], z - position[2])
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      const r = rand(blockIndex)
      m.setColorAt(i, r < 0.22 ? COLORS.free : r < 0.4 ? COLORS.other : COLORS.clean)
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [others, position])

  const targetPos = bufferCacheBlockPosition(BUFFER_CACHE.targetBlock)
  const targetMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#1b2a4a', emissive: '#35d07f', emissiveIntensity: 0, transparent: true, opacity: 0.9 }),
    [],
  )
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const k = 1 - Math.exp(-dt * 8)
    const glowing = blockState === 'loaded' || blockState === 'hit'
    const dirty = blockState === 'dirty'
    const wantColor = blockState === 'absent' ? COLORS.free : glowing ? COLORS.target : dirty ? COLORS.dirtyRed : COLORS.clean
    targetMat.color.lerp(wantColor, k)
    targetMat.emissive.lerp(dirty ? COLORS.dirtyRed : blockState === 'written' ? COLORS.clean : COLORS.target, k)
    const wantEmissive = glowing || dirty ? 0.7 + 0.4 * Math.sin(t * 5) : blockState === 'written' ? 0.35 : 0
    targetMat.emissiveIntensity += (wantEmissive - targetMat.emissiveIntensity) * k
    targetMat.opacity = material.opacity
    targetMat.visible = material.visible
    if (target.current) target.current.scale.setScalar(glowing || dirty ? 1.12 + 0.06 * Math.sin(t * 5) : 1)
  })

  const bs = BUFFER_CACHE.blockSize
  const frameSize: Vec3 = [size[0] + 0.3, size[1] + 0.3, size[2] + 0.3]
  const labelPos = component.labelOffset ? addVec(position, component.labelOffset) : addVec(position, [0, 1.2, 0])

  return (
    <>
      <group ref={group} position={position}>
        <instancedMesh ref={mesh} args={[undefined, undefined, others.length]} material={material} {...handlers}>
          <boxGeometry args={[bs, bs, bs]} />
        </instancedMesh>
        <mesh
          ref={target}
          material={targetMat}
          position={[targetPos[0] - position[0], targetPos[1] - position[1], targetPos[2] - position[2]]}
          {...handlers}
        >
          <boxGeometry args={[bs, bs, bs]} />
        </mesh>
        <BoxEdges size={frameSize} color={color} opacity={0.45} status={status} hovered={hovered} availability={availability} />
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
      />
    </>
  )
}
