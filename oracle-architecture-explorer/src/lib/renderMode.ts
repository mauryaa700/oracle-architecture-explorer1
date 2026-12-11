/**
 * Decides whether to show the full 3D scene or the lightweight 2D SVG diagram.
 * 2D is used on small screens (< 768px), when WebGL is missing, or when the
 * browser only offers a slow software renderer. The learner can switch
 * manually; that choice is remembered in this browser.
 */
export type RenderMode = '3d' | '2d'
const KEY = 'oracle-explorer-render-mode'

export function savedRenderMode(): RenderMode | null {
  try {
    const v = window.localStorage.getItem(KEY)
    return v === '3d' || v === '2d' ? v : null
  } catch {
    return null
  }
}

export function saveRenderMode(mode: RenderMode) {
  try {
    window.localStorage.setItem(KEY, mode)
  } catch {
    /* storage unavailable */
  }
}

export function webglSupport(): 'good' | 'weak' | 'none' {
  try {
    const canvas = document.createElement('canvas')
    const fast = (canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: true })) as WebGLRenderingContext | null
    if (!fast) {
      const any = canvas.getContext('webgl2') || canvas.getContext('webgl')
      return any ? 'weak' : 'none'
    }
    const info = fast.getExtension('WEBGL_debug_renderer_info')
    const renderer = info ? String(fast.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    fast.getExtension('WEBGL_lose_context')?.loseContext()
    if (/swiftshader|llvmpipe|software|basic render/i.test(renderer)) return 'weak'
    return 'good'
  } catch {
    return 'none'
  }
}

export function detectRenderMode(): { mode: RenderMode; reason: string | null } {
  const saved = savedRenderMode()
  if (saved) return { mode: saved, reason: null }
  if (window.matchMedia?.('(max-width: 767px)').matches) return { mode: '2d', reason: 'the screen is small' }
  const gl = webglSupport()
  if (gl === 'none') return { mode: '2d', reason: 'WebGL is not available in this browser' }
  if (gl === 'weak') return { mode: '2d', reason: 'this device only has slow (software) 3D graphics' }
  return { mode: '3d', reason: null }
}

export function prefersReducedMotion(): boolean {
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
