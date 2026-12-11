import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { packetState } from '../../animation/packetState'
import { anchorFor, buildPacketPath } from '../../animation/paths'
import { getCurrentStep, useExplorerStore } from '../../store/useExplorerStore'

/** The glowing packet (message sphere or data block cube) that travels along a step's path. */
export function DataPacket() {
  const step = useExplorerStore((s) => getCurrentStep(s))
  const group = useRef<THREE.Group>(null)
  const core = useRef<THREE.Mesh>(null)
  const path = useMemo(() => (step ? buildPacketPath(step) : null), [step])
  const color = step?.packetColor ?? '#bff3ff'
  const point = useMemo(() => new THREE.Vector3(), [])

  useFrame((state) => {
    const g = group.current
    if (!g || !step) return
    const t = state.clock.elapsedTime
    if (path) {
      path.getPointAt(Math.min(1, Math.max(0, packetState.progress)), point)
      g.position.copy(point)
    } else {
      // Stationary packet: hover above the component.
      const [x, y, z] = anchorFor(step.packetPath[0] ?? step.highlight[0], step)
      g.position.set(x, y + 0.9 + Math.sin(t * 3) * 0.15, z)
    }
    if (core.current) {
      core.current.rotation.x = t * 1.5
      core.current.rotation.y = t * 2
      const s = 1 + 0.15 * Math.sin(t * 8)
      core.current.scale.setScalar(s)
    }
  })

  if (!step) return null
  const isCube = step.packetShape === 'cube'

  return (
    <group ref={group}>
      <mesh ref={core}>
        {isCube ? <boxGeometry args={[0.42, 0.42, 0.42]} /> : <sphereGeometry args={[0.24, 24, 24]} />}
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
      <mesh raycast={() => null}>
        <sphereGeometry args={[isCube ? 0.6 : 0.45, 20, 20]} />
        <meshBasicMaterial color={color} transparent opacity={0.18} depthWrite={false} toneMapped={false} />
      </mesh>
      <pointLight color={color} intensity={6} distance={4} />
      <Html position={[0, 0.65, 0]} center zIndexRange={[30, 25]} style={{ pointerEvents: 'none' }}>
        <div
          className="oae-label whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-slate-950 shadow-lg"
          style={{ background: color, boxShadow: `0 0 18px ${color}` }}
        >
          {step.packetLabel}
        </div>
      </Html>
    </group>
  )
}
