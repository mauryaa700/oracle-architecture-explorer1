/** Shared types for the Oracle Architecture Explorer. */

export type Vec3 = [number, number, number]

/** The three vertical layers of the scene, top to bottom. */
export type Layer = 'client' | 'instance' | 'storage'

/** Colour families: memory = blue, processes = orange, files = green, client = purple. */
export type ColorFamily = 'memory' | 'process' | 'file' | 'client' | 'container'

/** Which 3D primitive is used to draw a component. */
export type ComponentShape =
  | 'laptop' // user process
  | 'tower' // listener
  | 'capsule' // server process
  | 'sphere' // background process
  | 'box' // memory area
  | 'ring' // redo log buffer (circular buffer)
  | 'grid' // database buffer cache (instanced blocks)
  | 'platform' // SGA / shared pool container plate
  | 'glass' // the Oracle instance glass box
  | 'cylinder' // a single disk file
  | 'cylinders' // a group of disk files

export interface InitParameter {
  name: string
  description: string
  example?: string
}

export interface InterviewQuestion {
  question: string
  answer: string
}

export interface OracleComponent {
  id: string
  name: string
  /** Short name used for the floating 3D label (defaults to name). */
  shortName?: string
  layer: Layer
  family: ColorFamily
  shape: ComponentShape
  /** World position of the component's centre. */
  position: Vec3
  /** Size of the shape (meaning depends on the shape). */
  size: Vec3
  /** Hex colour of the component. */
  color: string
  /** One-paragraph explanation of the component's purpose. */
  description: string
  /** What the component contains / key facts. */
  details: string[]
  /** Related initialization parameters. */
  parameters: InitParameter[]
  /** Components this one interacts with. */
  relatedIds: string[]
  interviewQuestion?: InterviewQuestion
  /** Offset of the floating label from the component position. */
  labelOffset?: Vec3
  /** Only shown when this simulation option is on (and the scenario uses it). */
  visibleWhen?: keyof SimulationOptions
  /** For online redo log groups: the group number (shows a CURRENT badge). */
  redoGroup?: number
  /** Containers can't be clicked through their mesh (only their label / plate). */
  isContainer?: boolean
}

export interface Connection {
  id: string
  from: string
  to: string
  /** How high the curve bows between the two points. */
  arc?: number
  /** Only drawn while a packet travels along it (keeps the idle view clean). */
  hiddenUntilUsed?: boolean
}

export interface CameraTarget {
  position: Vec3
  lookAt: Vec3
}

/** Simulation switches that decide which branch of a scenario is played. */
export interface SimulationOptions {
  cacheHit: boolean
  softParse: boolean
  archivelog: boolean
  sharedServer: boolean
}

export type StepCondition = 'cacheHit' | 'cacheMiss' | 'softParse' | 'hardParse' | 'archivelog' | 'noarchivelog' | 'sharedServer' | 'dedicatedServer'

/**
 * State of the scenario's target block in the buffer cache:
 * absent (not cached), present (clean, cached), loaded / hit (just read: green),
 * dirty (modified, not yet written: red), written (written by DBWn: clean again).
 */
export type BlockState = 'absent' | 'present' | 'loaded' | 'hit' | 'dirty' | 'written'

/** World state a step changes. Effects accumulate as the scenario plays. */
export interface StepEffects {
  block?: BlockState
  /** System Change Number shown in the HUD. */
  scn?: number
  /** Which online redo log group (1, 2 or 3) is CURRENT. */
  currentRedoGroup?: number
  /** Log sequence number of the current group (HUD). */
  logSequence?: number
  /** Instance status shown in the HUD (e.g. SHUTDOWN, NOMOUNT, MOUNTED, OPEN, CRASHED). */
  instanceStatus?: string
  /** Components that vanish (e.g. SGA lost in a crash) / come back. */
  hide?: string[]
  show?: string[]
  /** Files that are closed (dimmed) / opened by the instance. */
  close?: string[]
  open?: string[]
  /** Components that flash red / stop flashing. */
  alert?: string[]
  clearAlert?: string[]
}

/** Live state derived from a scenario's initial state + the effects of played steps. */
export interface ScenarioWorldState {
  block: BlockState
  scn?: number
  currentRedoGroup?: number
  logSequence?: number
  instanceStatus?: string
  /** Ids of components that are currently gone. */
  absent: string[]
  /** Ids of files that are currently closed. */
  closed: string[]
  /** Ids of components flashing red. */
  alert: string[]
}

export interface ResultTable {
  columns: string[]
  rows: string[][]
}

export interface ScenarioStep {
  id: string
  title: string
  explanation: string
  /** Extra bullet points shown under the explanation. */
  notes?: string[]
  /** Components that pulse during this step (everything else dims to 30%). */
  highlight: string[]
  /** Ordered list of component ids the data packet travels through. */
  packetPath: string[]
  packetLabel: string
  /** 'sphere' for messages, 'cube' for a data block. */
  packetShape?: 'sphere' | 'cube'
  /** Packet colour (defaults to white-cyan). */
  packetColor?: string
  cameraTarget: CameraTarget
  /** Only play this step when the condition matches the simulation options. */
  condition?: StepCondition
  /** Label shown on the timeline when the step is a branch. */
  branchLabel?: string
  /** Changes to the world state (block colour, SCN, current redo group). */
  effects?: StepEffects
  /** Make the packet start/end on the scenario's target block instead of the cache centre. */
  targetBlock?: boolean
  /** "Why this matters" note shown under the explanation. */
  whyItMatters?: string
  /** Show the query result table in the side panel. */
  showResult?: boolean
}

export interface Scenario {
  id: string
  title: string
  summary: string
  sqlExample: string
  result?: ResultTable
  /** World state before step 1 (e.g. the block is already dirty for COMMIT). */
  initialState?: Partial<ScenarioWorldState>
  steps: ScenarioStep[]
}
