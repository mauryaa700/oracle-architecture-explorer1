import type { Vec3 } from '../types'

/** Vertical position of each layer. */
export const LAYER_Y = {
  client: 9,
  instance: 2.5,
  storage: -5.5,
} as const

/** Colour families (memory = blue, processes = orange, files = green, client = purple). */
export const FAMILY_COLORS = {
  memory: '#4f9dff',
  memoryLight: '#8cc2ff',
  memoryDeep: '#2f6fd6',
  process: '#ff9a3c',
  processLight: '#ffc07a',
  file: '#35d07f',
  fileLight: '#7fe9ae',
  client: '#b07cff',
  clientLight: '#d2b3ff',
  container: '#9fb3d9',
} as const

/** Database buffer cache grid layout (instanced cubes = blocks). */
export const BUFFER_CACHE = {
  center: [4, 3.15, -2.2] as Vec3,
  cols: 10,
  rows: 5,
  levels: 2,
  blockSize: 0.42,
  pitch: 0.54,
  /** The block that holds EMP row empno = 7839 (top level, front row, so it stays visible). */
  targetBlock: 96,
}

export function bufferCacheBlockPosition(index: number): Vec3 {
  const { center, cols, rows, levels, pitch } = BUFFER_CACHE
  const perLevel = cols * rows
  const level = Math.floor(index / perLevel)
  const rem = index % perLevel
  const row = Math.floor(rem / cols)
  const col = rem % cols
  return [
    center[0] + (col - (cols - 1) / 2) * pitch,
    center[1] + (level - (levels - 1) / 2) * pitch,
    center[2] + (row - (rows - 1) / 2) * pitch,
  ]
}

export const BUFFER_CACHE_BLOCK_COUNT = BUFFER_CACHE.cols * BUFFER_CACHE.rows * BUFFER_CACHE.levels

/** Default "overview" camera. */
export const DEFAULT_CAMERA = {
  position: [16, 11, 24] as Vec3,
  lookAt: [0, 1.5, 0] as Vec3,
}
