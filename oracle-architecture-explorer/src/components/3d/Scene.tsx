import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, Grid, Html, OrbitControls } from '@react-three/drei'
import { components, connections } from '../../data/components'
import { DEFAULT_CAMERA, LAYER_Y } from '../../data/layout'
import { useExplorerStore } from '../../store/useExplorerStore'
import { prefersReducedMotion } from '../../lib/renderMode'
import { CameraRig } from './CameraRig'
import { ComponentNode } from './ComponentNode'
import { ConnectionLine } from './ConnectionLine'
import { DataPacket } from './DataPacket'
import { LayerLabels } from './LayerLabels'

/** The full 3D scene. Loaded lazily from App so the UI shell paints first. */
export default function Scene() {
  // Stop rendering while another page is shown.
  const active = useExplorerStore((s) => s.renderMode === '3d' && (s.view === 'explorer' || s.view === 'home'))
  const hero = useExplorerStore((s) => s.view === 'home')
  const reduced = prefersReducedMotion()
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      aria-label="Interactive 3D model of the Oracle Database architecture"
      role="img"
      performance={{ min: 0.5 }}
      onCreated={({ gl }) => {
        // If the GPU drops the context (driver reset, too many tabs), fall back to the 2D diagram.
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault()
          useExplorerStore.getState().setRenderMode('2d', 'the 3D graphics context was lost', false)
        })
      }}
      camera={{ position: DEFAULT_CAMERA.position, fov: 45, near: 0.1, far: 300 }}
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => {
        document.body.style.cursor = 'auto'
      }}
    >
      {/* Workaround: the first drei <Html> mounted in this Canvas never reaches the DOM,
          so mount an empty one first and every real label shows up. */}
      <Html>
        <span />
      </Html>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#bcd4ff', '#0b1020', 0.6]} />
      <directionalLight position={[10, 20, 12]} intensity={1.3} />
      <pointLight position={[-12, 6, 10]} intensity={40} color="#7c9cff" distance={40} />
      <pointLight position={[12, -2, 10]} intensity={30} color="#5bffb0" distance={35} />

      <Grid
        position={[0, LAYER_Y.storage - 1.3, 0]}
        args={[80, 80]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#1d2b4f"
        sectionSize={5}
        sectionThickness={1}
        sectionColor="#2c4278"
        fadeDistance={70}
        fadeStrength={1.5}
        infiniteGrid
      />

      {connections.map((c) => (
        <ConnectionLine key={c.id} connection={c} />
      ))}
      {components.map((c) => (
        <ComponentNode key={c.id} component={c} />
      ))}
      <DataPacket />
      <LayerLabels />

      <OrbitControls
        makeDefault
        target={DEFAULT_CAMERA.lookAt}
        enableDamping
        dampingFactor={0.08}
        minDistance={3}
        maxDistance={70}
        maxPolarAngle={Math.PI * 0.85}
        autoRotate={hero && !reduced}
        autoRotateSpeed={0.45}
      />
      <AdaptiveDpr pixelated />
      <CameraRig />
    </Canvas>
  )
}
