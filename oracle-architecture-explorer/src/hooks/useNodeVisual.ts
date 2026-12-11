import { useMemo, type RefObject } from 'react'
import * as THREE from 'three'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { getAvailability, getWorldState, useExplorerStore, type Availability } from '../store/useExplorerStore'

export type NodeStatus = 'idle' | 'active' | 'dim'

/** Selection / hover / scenario status of one component, plus pointer handlers. */
export function useNodeVisual(id: string) {
  const hovered = useExplorerStore((s) => s.hoveredId === id || s.hintId === id)
  const selected = useExplorerStore((s) => s.selectedId === id)
  const status = useExplorerStore<NodeStatus>((s) =>
    s.activeIds === null ? 'idle' : s.activeIds.includes(id) ? 'active' : s.selectedId === id ? 'idle' : 'dim',
  )

  const availability = useExplorerStore<Availability>((s) => getAvailability(s, id))
  const alert = useExplorerStore((s) => getWorldState(s).alert.includes(id))

  const handlers = useMemo(
    () => ({
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        useExplorerStore.getState().setHovered(id)
        document.body.style.cursor = 'pointer'
      },
      onPointerOut: () => {
        if (useExplorerStore.getState().hoveredId === id) useExplorerStore.getState().setHovered(null)
        document.body.style.cursor = 'auto'
      },
      onClick: (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        useExplorerStore.getState().select(id)
      },
    }),
    [id],
  )

  return { hovered, selected, status, availability, alert, handlers }
}

/** A standard material for a node. One material is shared by all meshes of a node. */
export function useNodeMaterial(color: string, opacity: number, emissive = 0.15) {
  return useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: emissive,
      transparent: true,
      opacity,
      roughness: 0.35,
      metalness: 0.15,
    })
    m.userData.baseEmissive = new THREE.Color(color)
    return m
  }, [color, opacity, emissive])
}

interface AnimateOptions {
  baseOpacity: number
  baseEmissive?: number
  status: NodeStatus
  hovered: boolean
  selected: boolean
  /** Optional group to pulse in scale while active. */
  group?: RefObject<THREE.Object3D | null>
  /** normal / closed (dimmed file) / absent (vanished). */
  availability?: Availability
  /** Flash red (e.g. the instance during a crash). */
  alert?: boolean
}

const ALERT_RED = new THREE.Color('#ff2d3d')

/**
 * Smoothly animates glow and opacity:
 *  - hover → strong emissive glow
 *  - active scenario step → pulsing glow (+ scale pulse)
 *  - inactive during a scenario → dimmed to 30% opacity
 */
export function useAnimatedMaterial(material: THREE.MeshStandardMaterial, opts: AnimateOptions) {
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const base = opts.baseEmissive ?? 0.15
    let targetOpacity = opts.baseOpacity
    let targetEmissive = base
    let targetScale = 1

    if (opts.status === 'dim') {
      targetOpacity = opts.baseOpacity * 0.3
      targetEmissive = 0.02
    } else if (opts.status === 'active') {
      targetEmissive = 0.55 + 0.4 * Math.sin(t * 4.5)
      targetScale = 1 + 0.035 * Math.sin(t * 4.5)
    }
    if (opts.selected) targetEmissive = Math.max(targetEmissive, 0.65)
    if (opts.hovered) {
      targetEmissive = 1.1
      targetOpacity = Math.max(targetOpacity, opts.baseOpacity)
    }
    if (opts.availability === 'closed' && opts.status !== 'active' && !opts.hovered) {
      targetOpacity = opts.baseOpacity * 0.3
      targetEmissive = 0.01
    }
    if (opts.alert) {
      const flash = 0.5 + 0.5 * Math.sin(t * 9)
      targetEmissive = 0.6 + 1.4 * flash
      targetOpacity = Math.max(targetOpacity, Math.min(0.9, opts.baseOpacity + 0.12 + 0.1 * flash))
    }
    if (opts.availability === 'absent') {
      targetOpacity = 0
      targetEmissive = 0
      targetScale = 0.35
    }

    const k = 1 - Math.exp(-dt * 9)
    // Slower fade for appearing / disappearing so the learner sees it happen.
    const kFade = opts.availability === 'absent' ? 1 - Math.exp(-dt * 2.5) : k
    material.opacity += (targetOpacity - material.opacity) * kFade
    material.emissiveIntensity += (targetEmissive - material.emissiveIntensity) * k
    const baseColor = material.userData.baseEmissive as THREE.Color | undefined
    if (baseColor) material.emissive.lerp(opts.alert ? ALERT_RED : baseColor, k)
    material.visible = material.opacity > 0.005

    const g = opts.group?.current
    if (g) {
      const s = g.scale.x + (targetScale - g.scale.x) * kFade
      g.scale.setScalar(s)
    }
  })
}
