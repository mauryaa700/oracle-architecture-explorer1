import { useEffect } from 'react'
import { useExplorerStore } from '../store/useExplorerStore'

/** Space = play/pause, ← / → = previous / next step, Esc = clear selection. */
export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (tag === 'BUTTON' && e.code === 'Space')) return
      const s = useExplorerStore.getState()
      if (s.view !== 'explorer') return
      if (e.code === 'Space') {
        e.preventDefault()
        if (s.isPlaying) s.pause()
        else s.play()
      } else if (e.key === 'ArrowRight') {
        if (s.stepIndex < 0) s.goToStep(0)
        else s.next()
      } else if (e.key === 'ArrowLeft') {
        s.prev()
      } else if (e.key === 'Escape') {
        s.select(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
