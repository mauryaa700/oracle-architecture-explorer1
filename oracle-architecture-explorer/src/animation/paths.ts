import * as THREE from 'three'
import { componentById } from '../data/components'
import { BUFFER_CACHE, bufferCacheBlockPosition } from '../data/layout'
import type { ScenarioStep, Vec3 } from '../types'

const v = (p: Vec3) => new THREE.Vector3(p[0], p[1], p[2])

/**
 * A gentle arc between two points. Used both for the connection tubes and for
 * the packet path, so the packet always rides exactly on the lit connection.
 */
export function makeCurve(a: Vec3, b: Vec3, arc?: number): THREE.QuadraticBezierCurve3 {
  const start = v(a)
  const end = v(b)
  const dist = start.distanceTo(end)
  const mid = start.clone().add(end).multiplyScalar(0.5)
  const bow = arc ?? 0.6 + dist * 0.08
  // Bow upwards and slightly towards the viewer so lines don't cut through boxes.
  mid.add(new THREE.Vector3(0, bow, bow * 0.35))
  return new THREE.QuadraticBezierCurve3(start, mid, end)
}

/** Where the packet should go for a component, for a given step. */
export function anchorFor(id: string, step?: ScenarioStep | null): Vec3 {
  if (id === 'bufferCache' && (step?.targetBlock || step?.effects?.block)) {
    return bufferCacheBlockPosition(BUFFER_CACHE.targetBlock)
  }
  const c = componentById[id]
  if (!c) throw new Error(`Unknown component id in scenario: ${id}`)
  return c.position
}

/** Builds the full path a packet travels for a step (null when it stays in place). */
export function buildPacketPath(step: ScenarioStep): THREE.CurvePath<THREE.Vector3> | null {
  if (step.packetPath.length < 2) return null
  const path = new THREE.CurvePath<THREE.Vector3>()
  for (let i = 0; i < step.packetPath.length - 1; i++) {
    path.add(makeCurve(anchorFor(step.packetPath[i], step), anchorFor(step.packetPath[i + 1], step)))
  }
  return path
}

/** True when a step's packet travels between the two components (either direction). */
export function stepUsesPair(step: ScenarioStep | null, from: string, to: string): boolean {
  if (!step) return false
  const p = step.packetPath
  for (let i = 0; i < p.length - 1; i++) {
    if ((p[i] === from && p[i + 1] === to) || (p[i] === to && p[i + 1] === from)) return true
  }
  return false
}
