import { Html } from '@react-three/drei'
import type { NodeStatus } from '../../hooks/useNodeVisual'
import type { Availability } from '../../store/useExplorerStore'
import { useExplorerStore } from '../../store/useExplorerStore'
import type { Vec3 } from '../../types'

interface Props {
  id: string
  text: string
  color: string
  position: Vec3
  status: NodeStatus
  availability?: Availability
  hovered: boolean
  selected: boolean
  variant?: 'node' | 'container'
}

/** Floating HTML label that always faces the camera (screen-space). Clickable. */
export function NodeLabel({ id, text, color, position, status, availability = 'normal', hovered, selected, variant = 'node' }: Props) {
  const opacity = availability === 'absent' ? 0 : (status === 'dim' || availability === 'closed') && !hovered && status !== 'active' ? 0.35 : 1
  const isContainer = variant === 'container'
  return (
    <Html position={position} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div
        className="oae-label flex flex-col items-center gap-1"
        style={{ opacity, transition: 'opacity 600ms', visibility: availability === 'absent' ? 'hidden' : 'visible' }}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            useExplorerStore.getState().select(id)
          }}
          onPointerEnter={() => useExplorerStore.getState().setHovered(id)}
          onPointerLeave={() => {
            if (useExplorerStore.getState().hoveredId === id) useExplorerStore.getState().setHovered(null)
          }}
          className={[
            'pointer-events-auto cursor-pointer whitespace-nowrap select-none rounded-md border font-medium backdrop-blur-sm transition-all duration-200',
            isContainer ? 'px-2.5 py-1 text-[12px] uppercase tracking-wider' : 'px-2 py-0.5 text-[11px]',
            hovered || selected ? 'scale-110' : '',
          ].join(' ')}
          style={{
            color: hovered || selected ? '#0b1020' : '#e8eefc',
            background: hovered || selected ? color : 'rgba(10, 16, 34, 0.72)',
            borderColor: color,
            boxShadow: status === 'active' || hovered ? `0 0 14px ${color}` : 'none',
          }}
        >
          {text}
        </button>
        {hovered && (
          <div className="pointer-events-none rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-900 shadow">
            Click to inspect
          </div>
        )}
      </div>
    </Html>
  )
}
