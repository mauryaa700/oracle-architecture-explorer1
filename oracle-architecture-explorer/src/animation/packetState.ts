/**
 * Mutable animation state shared between the GSAP engine and the 3D scene.
 * It is deliberately NOT in React/Zustand state: it changes every frame and
 * is read inside useFrame, so keeping it out of React avoids re-renders.
 */
export const packetState = {
  /** 0 → 1 progress of the packet along the current step's path. */
  progress: 0,
}
