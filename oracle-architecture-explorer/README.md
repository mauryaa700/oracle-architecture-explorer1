# Oracle Architecture Explorer

An interactive 3D website that teaches how the Oracle Database works. Learners can
rotate the architecture, click any component to learn what it does, and watch
animated scenarios where a glowing packet travels between the components step by step.

### Scenarios

| Scenario | What it shows | Switches |
| --- | --- | --- |
| How a SELECT query works | Parse (syntax, semantic, library cache), buffer cache lookup, disk read, fetch | Soft parse, Cache hit |
| How an INSERT works | Parse, find a block with free space, small undo (delete ROWID), redo, new row makes the block dirty | Soft parse, Cache hit |
| How a DELETE works | Parse, read the block, full-row undo, redo, row marked deleted (dirty block) | Soft parse, Cache hit |
| How an UPDATE works | Same parse steps, then undo (before image in the undo tablespace), redo change vectors, block turns **red (dirty)** | Soft parse, Cache hit |
| How COMMIT works | SCN assigned (HUD counter), commit record, LGWR flush to the CURRENT group, "Commit complete", **DBWn does NOT write at commit** | |
| How a CHECKPOINT works | CKPT signals DBWn, dirty block written (back to blue), CKPT updates control file + data file headers | |
| How a LOG SWITCH works | Group fills, LGWR switches (CURRENT badge moves), ARCn archives the filled group | ARCHIVELOG mode |
| Connecting to Oracle | Listener on 1521, service check, dedicated server process spawned, PGA allocated, authentication | Shared Server mode (dispatcher + shared servers, UGA in Large Pool) |
| Instance startup | SYSDBA connect, SPFILE read, NOMOUNT (SGA + processes appear), MOUNT (control files open), OPEN (data files + redo open), LREG registration | |
| Instance crash & recovery | Instance flashes red and the SGA vanishes, STARTUP, SMON roll forward (redo), OPEN, SMON roll back (undo), PMON cleanup of a dead session | |

Components that only exist in Shared Server mode use `visibleWhen: 'sharedServer'`; connections can be
`hiddenUntilUsed` so startup/recovery paths only appear while a packet travels on them.

Every step has an explanation, extra notes and a **"Why this matters"** box. A HUD in the top-left of the
3D view shows the live SCN, the CURRENT redo group / log sequence, the EMP block state and the log mode.

Built with React + Vite + TypeScript, React Three Fiber + drei, GSAP, Zustand and
Tailwind CSS. There is no backend: all content lives in typed data files.

---

## Quick start

Requires **Node.js 20.19+ or 22.12+** (Vite 8).

```bash
npm install        # install dependencies
npm run dev        # start the dev server → http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build locally
```

The production build uses relative paths, so `dist/` can be hosted on any static
host (GitHub Pages, Netlify, Vercel, S3, an Nginx folder...).

### Controls

| Action | How |
| --- | --- |
| Rotate / zoom / pan | Left-drag / scroll / right-drag |
| Inspect a component | Click it, or click its label |
| Play / pause scenario | **Play** button or <kbd>Space</kbd> |
| Previous / next step | **Prev** / **Next** or <kbd>←</kbd> / <kbd>→</kbd> |
| Jump to a step | Click it in the bottom timeline |
| Clear selection | <kbd>Esc</kbd> |
| Branches | "Simulate: statement already parsed (soft parse)" and "Simulate: block already in cache (cache hit)" switches |

### Learning features

- **SQL Playground** (top of the side panel): type a statement, `src/lib/sqlParser.ts` detects SELECT / INSERT /
  UPDATE / DELETE / COMMIT (plus STARTUP, SHUTDOWN ABORT, ALTER SYSTEM CHECKPOINT / SWITCH LOGFILE, CONNECT) and
  plays the matching scenario with your SQL shown. Unsupported SQL (DDL, MERGE, ROLLBACK, PL/SQL, SELECT without
  FROM...) gets a friendly explanation.
- **Quiz mode**: 5 questions per scenario in `src/data/quizzes.ts`. It opens automatically when a scenario finishes
  playing (or via "Take the quiz"). A wrong answer makes the relevant 3D component glow and flies the camera to it.
- **Learning path** page (`#learning-path`): Beginner → Intermediate → Advanced (`src/data/learningPath.ts`).
  Progress (scenarios played to the end + best quiz score) is saved in `localStorage`; a scenario is mastered
  at 4/5 or better.
- **Compare** page (`#compare`): soft vs hard parse, dedicated vs Shared Server, side by side, with buttons that
  play each side in 3D.
- **Glossary** page (`#glossary`): 64 searchable terms by category (`src/data/glossary.ts`) with "Show in 3D".

---

## Folder structure

```
src/
├── App.tsx                 Layout: top bar, 3D canvas (70%), side panel (30%), timeline
├── main.tsx                React entry point
├── index.css               Tailwind + small global styles
├── types.ts                All shared types (components, scenarios, steps...)
│
├── lib/sqlParser.ts        SQL Playground statement classifier
├── components/pages/       Learning path, Compare and Glossary pages
├── data/                   ← CONTENT. Edit these to change what is taught.
│   ├── quizzes.ts          5 questions per scenario (with a hint component)
│   ├── glossary.ts         Glossary terms
│   ├── learningPath.ts     Levels and their scenarios
│   ├── components.ts       Every 3D component: position, colour, description,
│   │                       details, init parameters, related ids, interview question.
│   │                       Also the list of connections (curved tubes).
│   ├── scenarios.ts        Scenarios as pure data + branch resolution (resolveSteps)
│   └── layout.ts           Layer heights, colour families, buffer cache grid maths
│
├── store/
│   └── useExplorerStore.ts Zustand store: selection, hover, current step,
│                           play/pause, speed, simulation switches, camera requests
│
├── animation/              ← GENERIC ENGINE (no scenario-specific code)
│   ├── scenarioEngine.ts   Builds a GSAP timeline for any step (travel + reading hold)
│   ├── paths.ts            Curves between components; packet path for a step
│   └── packetState.ts      Per-frame mutable state shared by GSAP and the scene
│
├── hooks/
│   ├── useScenarioPlayer.ts   Plays the current step, auto-advances while playing
│   ├── useNodeVisual.ts       Hover / select / active / dimmed state + glow animation
│   └── useKeyboardShortcuts.ts
│
├── components/
│   ├── 3d/                 Everything inside the <Canvas>
│   │   ├── Scene.tsx            Canvas, lights, grid floor, OrbitControls (lazy-loaded)
│   │   ├── ComponentNode.tsx    Picks the right primitive for a component's shape
│   │   ├── MemoryBlock.tsx      Memory areas, redo ring buffer, SGA plate, instance glass box
│   │   ├── BufferCacheGrid.tsx  Buffer cache as ONE instanced mesh of blocks
│   │   ├── ProcessNode.tsx      Background processes, server process, laptop, listener
│   │   ├── DiskFile.tsx         Disk-style cylinders for data/control/redo files
│   │   ├── ConnectionLine.tsx   Curved tubes that light up when used
│   │   ├── DataPacket.tsx       The glowing packet (sphere = message, cube = data block)
│   │   ├── NodeLabel.tsx        Floating, camera-facing HTML labels (drei <Html>)
│   │   ├── CameraRig.tsx        Smooth GSAP camera flights
│   │   ├── LayerLabels.tsx      Captions for the three layers
│   │   └── BoxEdges.tsx         Outline helper
│   └── ui/                 Regular React UI around the canvas
│       ├── TopBar.tsx          Scenario selector, Play/Pause/Prev/Next/Reset, speed, camera
│       ├── SidePanel.tsx       Step explanation, result table, component details
│       ├── Timeline.tsx        Step progress + simulation switches
│       ├── ResultTable.tsx, Legend.tsx, Toggle.tsx, icons.tsx
└── utils/vec.ts
```

---

## How it works

### The 3D scene (three layers, top to bottom)

1. **Client layer** (purple): User Process (laptop), Listener (tower), Server Process (capsule) + its PGA.
2. **Instance layer** (glass box): the SGA plate with the Shared Pool (Library Cache + Data Dictionary
   Cache), the Database Buffer Cache (grid of block cubes), the Redo Log Buffer (ring buffer), Large / Java /
   Streams pools; and the background processes as glowing spheres: ARCn, LGWR, CKPT, SMON, PMON, DBWn, MMON, RECO.
3. **Storage layer** (green): Data Files, Control Files, Online Redo Log Groups 1-3, Archived Redo Logs,
   SPFILE and Password File.

Colour families: memory = blue, processes = orange, files = green, client = purple.

### The generic scenario engine

A scenario is just data (`src/data/scenarios.ts`):

```ts
{
  id, title, summary, sqlExample, result?,
  steps: [{
    id, title, explanation, notes?,
    highlight: ['serverProcess', 'bufferCache'],   // these pulse; everything else dims to 30%
    packetPath: ['dataFiles', 'bufferCache'],      // the packet travels along this path
    packetLabel: 'data block', packetShape: 'cube', packetColor: '#56f0a0',
    cameraTarget: { position: [x, y, z], lookAt: [x, y, z] },
    whyItMatters?: 'Why a DBA should care...',
    condition?: 'cacheHit' | 'cacheMiss' | 'softParse' | 'hardParse' | 'archivelog' | 'noarchivelog',
    effects?: {                                    // world state changes, accumulated step by step
      block?: 'loaded' | 'hit' | 'dirty' | 'written',  // colour of the EMP block in the buffer cache
      scn?: 2201457, currentRedoGroup?: 2, logSequence?: 42,  // HUD + CURRENT badge
      instanceStatus?: 'MOUNTED',                  // HUD
      hide?: [...], show?: [...],                  // components vanish / appear (crash, NOMOUNT, server spawn)
      close?: [...], open?: [...],                 // files dimmed until the instance opens them
      alert?: [...], clearAlert?: [...],           // components flashing red
    },
    targetBlock?: true,                            // packet goes to the EMP block, not the cache centre
    showResult?: true,                             // show the result table
  }]
}
```

`useScenarioPlayer` reads the current step and asks `createStepTimeline` (GSAP) to move the packet
along the step's path, then hold for reading time. When the timeline finishes and the player is
playing, it advances. Connections light up automatically when the packet uses them, the camera flies
to `cameraTarget` when *Auto camera* is on, and branch steps are filtered by `resolveSteps`.

**Nothing in the engine knows about SELECT.** That is what makes new scenarios cheap.

A scenario can also set `initialState` (for example COMMIT starts with the block already dirty and
SCN 2201456). Shared steps are plain functions: `makeParseAndReadSteps()` gives the parse + block read
steps used by both SELECT and UPDATE. The simulation switches shown under the timeline are picked
automatically from the conditions a scenario uses.

### Adding a new scenario (example: instance startup)

1. Append an object to `scenarios` in `src/data/scenarios.ts`, for example steps:
   SPFILE → instance ("NOMOUNT: SGA allocated, processes started"), instance → control files ("MOUNT"),
   control files → data files and redo groups ("OPEN").
2. If a hop doesn't have a connection yet, add one to `connections` in `src/data/components.ts`
   (e.g. `{ id: 'c-x-y', from: 'x', to: 'y' }`). The packet still travels without it, but the tube
   won't light up.
3. Done. It appears in the scenario dropdown automatically.

### Adding a new component

Add an entry to `components` in `src/data/components.ts` with a `shape`
(`box`, `ring`, `sphere`, `capsule`, `cylinder`, `cylinders`, ...), a `position` and its teaching content.
The scene, labels, side panel and scenario engine pick it up automatically.

---

## Landing page, mobile and accessibility

- **Landing page** (no `#` in the URL): the full 3D architecture rotates slowly behind the headline.
  "Start Learning" opens the explorer (`#explorer`). The logo in the top bar goes back home.
- **2D fallback** (`src/components/2d/Diagram2D.tsx`): an SVG drawing of the same diagram, built from the
  same `components.ts` / `scenarios.ts` data, with the same packet animation, highlights and click-to-inspect.
  `src/lib/renderMode.ts` picks it automatically when the screen is narrower than 768 px, WebGL is missing,
  or the GPU is a software renderer (SwiftShader / llvmpipe). The **2D view / 3D view** button overrides
  the choice and remembers it in `localStorage`. If the WebGL context is lost or the scene throws,
  an error boundary switches to 2D instead of showing a blank page.
- **Keyboard**: <kbd>Space</kbd> play/pause, <kbd>←</kbd>/<kbd>→</kbd> previous/next step, <kbd>Esc</kbd> close details.
  On the step timeline, <kbd>←</kbd>/<kbd>→</kbd>/<kbd>Home</kbd>/<kbd>End</kbd> move between steps.
  In the 2D diagram every component is focusable with <kbd>Tab</kbd> and opens with <kbd>Enter</kbd>.
  A "Skip to step details" link appears on the first <kbd>Tab</kbd>.
- **Captions**: every animation step gets a visible caption (toggle "Captions") and is announced to screen
  readers through an `aria-live` region. `prefers-reduced-motion` stops the hero rotation and camera flights.

## Deploy to Vercel

The app is a static Vite build, so no server code is needed. Routing uses `#hash` URLs, so no rewrites are
needed either. `vercel.json` sets the build settings and long-lived caching for the hashed files in `/assets`.

**Option A: from the Vercel dashboard (easiest)**

1. Push the project to a GitHub (or GitLab / Bitbucket) repository:
   ```bash
   git init && git add . && git commit -m "Oracle Architecture Explorer"
   git branch -M main
   git remote add origin https://github.com/<you>/oracle-architecture-explorer.git
   git push -u origin main
   ```
2. Go to <https://vercel.com/new>, sign in with GitHub and **Import** the repository.
3. Vercel detects **Vite**. Check: Build command `npm run build`, Output directory `dist`, Install command `npm install`.
4. Click **Deploy**. After about a minute you get a URL like `https://oracle-architecture-explorer.vercel.app`.
5. Every later `git push` to `main` redeploys automatically; pushes to other branches get preview URLs.

**Option B: from your terminal with the Vercel CLI**

```bash
npm i -g vercel        # once
vercel login           # once
vercel                 # first run links the folder and creates a preview deployment
vercel --prod          # deploy to production
```

**Custom domain**: Project → Settings → Domains → add your domain and follow the DNS instructions.

**Node version**: the build needs Node 20.19+ (set in `package.json` → `engines`); Vercel's default Node is fine.

## Performance notes

- Lighthouse-minded: the static loading screen is inline in `index.html`, so first paint does not wait
  for JavaScript. Pages, the 3D scene and the 2D diagram are separate lazy-loaded chunks.
- Device pixel ratio is capped at 1.75 and `AdaptiveDpr` lowers it while the camera moves.
- The 3D scene stops rendering (`frameloop="never"`) while another page or the 2D view is shown.
- The buffer cache (100 blocks) is drawn with a single **instanced mesh** (one draw call).
- The whole 3D bundle (three.js, R3F, drei) is **lazy-loaded** so the UI shell paints first.
- Per-frame animation (packet position, glow, pulses) runs in `useFrame` with mutable refs.
  React only re-renders when the step, hover or selection changes.
- Materials are shared per component and animated in place; no per-frame allocations.

## Known limitations / next ideas

- Natural next scenarios: ROLLBACK, read consistency for another session (undo), RMAN backup.
- TEMP is described in text but not yet modelled as a separate 3D object.
- Phones get the 2D diagram; the 3D view is designed for desktop (≥ 1280 px wide).
- Workaround in `Scene.tsx`: the first drei `<Html>` in this Canvas never reaches the DOM,
  so an empty one is mounted first.
