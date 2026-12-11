import { useEffect, useState } from 'react'
import { useExplorerStore } from '../../store/useExplorerStore'
import { CameraIcon } from './icons'
import { Toggle } from './Toggle'

/** View controls floating over the top-right of the diagram. */
export function CanvasControls() {
  const autoFollow = useExplorerStore((s) => s.autoFollow)
  const renderMode = useExplorerStore((s) => s.renderMode)
  const reason = useExplorerStore((s) => s.renderModeReason)
  const captions = useExplorerStore((s) => s.captions)
  const { setAutoFollow, resetCamera, setRenderMode, setCaptions } = useExplorerStore.getState()
  const is3d = renderMode === '3d'
  const [noticeOpen, setNoticeOpen] = useState(true)
  useEffect(() => {
    // The auto-2D notice is informative only, so it fades out on its own.
    const t = window.setTimeout(() => setNoticeOpen(false), 9000)
    return () => window.clearTimeout(t)
  }, [])

  return (
    <div className="absolute right-3 top-3 z-40 flex max-w-[calc(100%-1.5rem)] flex-col items-end gap-2">
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5 rounded-lg border border-white/10 bg-[#0a1024]/80 px-3 py-1.5 backdrop-blur">
        {is3d && <Toggle checked={autoFollow} onChange={setAutoFollow} label="Auto camera" title="Camera follows the action during a scenario" />}
        <Toggle checked={captions} onChange={setCaptions} label="Captions" title="Show a caption for every animation step" />
        {is3d && (
          <button
            type="button"
            onClick={resetCamera}
            className="flex h-7 items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 text-xs text-slate-200 hover:bg-white/15"
            title="Back to the overview camera"
          >
            <CameraIcon /> Reset camera
          </button>
        )}
        <button
          type="button"
          onClick={() => setRenderMode(is3d ? '2d' : '3d')}
          className="flex h-7 items-center rounded-md border border-sky-400/40 bg-sky-500/10 px-2 text-xs font-medium text-sky-100 hover:bg-sky-500/25"
          aria-label={is3d ? 'Switch to the simpler 2D diagram' : 'Switch to the 3D view'}
        >
          {is3d ? '2D view' : '3D view'}
        </button>
      </div>
      {!is3d && reason && noticeOpen && (
        <div role="status" className="flex max-w-xs items-start gap-2 rounded-md border border-amber-400/30 bg-[#2a2410]/95 px-2.5 py-1.5 text-[11px] text-amber-100">
          <span>Showing the 2D diagram because {reason}. You can try 3D with the button above.</span>
          <button type="button" onClick={() => setNoticeOpen(false)} className="text-amber-200 hover:text-white" aria-label="Dismiss notice">
            ✕
          </button>
        </div>
      )}
    </div>
  )
}
