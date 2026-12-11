import { useEffect, useRef } from 'react'
import { createStepTimeline } from '../animation/scenarioEngine'
import { packetState } from '../animation/packetState'
import { getCurrentStep, useExplorerStore } from '../store/useExplorerStore'

/**
 * Drives scenario playback. Mount once. It watches the current step and
 * builds a GSAP timeline for it; when the timeline ends and the player is
 * playing, it advances to the next step.
 */
export function useScenarioPlayer() {
  const tlRef = useRef<ReturnType<typeof createStepTimeline> | null>(null)
  const stepIndex = useExplorerStore((s) => s.stepIndex)
  const scenarioId = useExplorerStore((s) => s.scenarioId)
  const options = useExplorerStore((s) => s.options)
  const isPlaying = useExplorerStore((s) => s.isPlaying)
  const speed = useExplorerStore((s) => s.speed)

  // Build a timeline whenever the step changes. The packet always plays its
  // trip once (even when paused, e.g. after pressing Next); auto-advance only
  // happens while playing.
  useEffect(() => {
    const state = useExplorerStore.getState()
    const step = getCurrentStep(state)
    if (!step) {
      packetState.progress = 0
      return
    }
    const tl = createStepTimeline(step, state.speed, () => {
      if (useExplorerStore.getState().isPlaying) useExplorerStore.getState().next()
    })
    tl.play()
    tlRef.current = tl
    return () => {
      tl.kill()
      tlRef.current = null
    }
  }, [stepIndex, scenarioId, options])

  // Play / pause.
  useEffect(() => {
    const tl = tlRef.current
    if (!tl) return
    if (isPlaying) {
      if (tl.progress() >= 1) useExplorerStore.getState().next()
      else tl.play()
    } else {
      tl.pause()
    }
  }, [isPlaying])

  // Speed.
  useEffect(() => {
    tlRef.current?.timeScale(speed)
  }, [speed])
}
