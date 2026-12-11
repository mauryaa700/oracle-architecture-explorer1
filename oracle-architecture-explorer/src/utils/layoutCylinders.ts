import type { Vec3 } from '../types'

/** Offsets for a group of `count` cylinders (row up to 3, then 2 x 2). */
export function layoutCylinders(count: number, radius: number): Vec3[] {
  const gap = radius * 2.5
  if (count <= 3) return Array.from({ length: count }, (_, i) => [(i - (count - 1) / 2) * gap, 0, 0])
  const cols = Math.ceil(count / 2)
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols)
    const col = i % cols
    return [(col - (cols - 1) / 2) * gap, 0, (row - 0.5) * gap]
  })
}

