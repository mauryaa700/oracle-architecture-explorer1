import { useMemo } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { makeCurve, stepUsesPair } from '../../animation/paths'
import { componentById } from '../../data/components'
import { getAvailability, getCurrentStep, isComponentVisible, useExplorerStore } from '../../store/useExplorerStore'
import type { Connection } from '../../types'

/** A curved tube between two components. Lights up when the current step's packet uses it. */
export function ConnectionLine({ connection }: { connection: Connection }) {
  const visible = useExplorerStore((s) => isComponentVisible(s, connection.from) && isComponentVisible(s, connection.to))
  if (!visible) return null
  return <Tube connection={connection} />
}

function Tube({ connection }: { connection: Connection }) {
  const { from, to, arc, hiddenUntilUsed } = connection
  const gone = useExplorerStore((s) => getAvailability(s, from) === 'absent' || getAvailability(s, to) === 'absent')
  const lit = useExplorerStore((s) => stepUsesPair(getCurrentStep(s), from, to))
  const scenarioRunning = useExplorerStore((s) => s.stepIndex >= 0)
  const related = useExplorerStore((s) => s.selectedId === from || s.selectedId === to || s.hoveredId === from || s.hoveredId === to)

  const geometry = useMemo(() => {
    const curve = makeCurve(componentById[from].position, componentById[to].position, arc)
    return new THREE.TubeGeometry(curve, 48, 0.035, 8, false)
  }, [from, to, arc])

  const material = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#7aa2ff', transparent: true, opacity: 0.18, depthWrite: false }),
    [],
  )

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const k = 1 - Math.exp(-dt * 8)
    let targetOpacity = lit ? 0.75 + 0.25 * Math.sin(t * 6) : related ? 0.55 : scenarioRunning ? 0.06 : 0.2
    if (gone || (hiddenUntilUsed && !lit)) targetOpacity = 0
    material.visible = material.opacity > 0.005 || targetOpacity > 0
    material.opacity += (targetOpacity - material.opacity) * k
    material.color.lerp(lit ? LIT : related ? RELATED : IDLE, k)
  })

  return <mesh geometry={geometry} material={material} scale={1} raycast={() => null} />
}

const LIT = new THREE.Color('#e7f6ff')
const RELATED = new THREE.Color('#ffd27a')
const IDLE = new THREE.Color('#7aa2ff')
