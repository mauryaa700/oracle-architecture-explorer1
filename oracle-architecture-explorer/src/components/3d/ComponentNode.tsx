import { isComponentVisible, useExplorerStore } from '../../store/useExplorerStore'
import type { OracleComponent } from '../../types'
import { BufferCacheGrid } from './BufferCacheGrid'
import { DiskFile } from './DiskFile'
import { MemoryBlock } from './MemoryBlock'
import { ProcessNode } from './ProcessNode'

/** Picks the right primitive for a component based on its shape. */
export function ComponentNode({ component }: { component: OracleComponent }) {
  const visible = useExplorerStore((s) => isComponentVisible(s, component.id))
  if (!visible) return null
  return <Primitive component={component} />
}

function Primitive({ component }: { component: OracleComponent }) {
  switch (component.shape) {
    case 'laptop':
    case 'tower':
    case 'capsule':
    case 'sphere':
      return <ProcessNode component={component} />
    case 'grid':
      return <BufferCacheGrid component={component} />
    case 'cylinder':
    case 'cylinders':
      return <DiskFile component={component} />
    default:
      return <MemoryBlock component={component} />
  }
}
