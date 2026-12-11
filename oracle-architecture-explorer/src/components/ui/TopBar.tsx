import { scenarios } from '../../data/scenarios'
import { useExplorerStore } from '../../store/useExplorerStore'
import type { View } from '../../store/useExplorerStore'
import { NextIcon, PauseIcon, PlayIcon, PrevIcon, ResetIcon } from './icons'

const NAV: { view: View; label: string }[] = [
  { view: 'explorer', label: '3D Explorer' },
  { view: 'learning-path', label: 'Learning path' },
  { view: 'compare', label: 'Compare' },
  { view: 'glossary', label: 'Glossary' },
]

const btn =
  'flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40'

export function TopBar() {
  const scenarioId = useExplorerStore((s) => s.scenarioId)
  const isPlaying = useExplorerStore((s) => s.isPlaying)
  const stepIndex = useExplorerStore((s) => s.stepIndex)
  const speed = useExplorerStore((s) => s.speed)
  const view = useExplorerStore((s) => s.view)
  const { setScenario, play, pause, prev, next, reset, setSpeed, goToStep, setView } = useExplorerStore.getState()

  return (
    <header className="z-10 flex flex-wrap items-center gap-3 border-b border-white/10 bg-[#0a1024]/85 px-4 py-2 backdrop-blur">
      <button
        type="button"
        onClick={() => setView('home')}
        className="mr-2 flex items-center gap-2 rounded-md text-left"
        aria-label="Oracle Architecture Explorer, go to the home page"
      >
        <img src="./favicon.svg" alt="" width={28} height={28} className="h-7 w-7" />
        <span className="text-sm font-bold tracking-wide whitespace-nowrap text-white">Oracle Architecture Explorer</span>
      </button>

      <nav className="scroll-thin flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-white/10 bg-white/[0.03] p-0.5" aria-label="Pages">
        {NAV.map((n) => (
          <button
            key={n.view}
            type="button"
            onClick={() => setView(n.view)}
            aria-current={view === n.view ? 'page' : undefined}
            className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition ${
              view === n.view ? 'bg-sky-500/25 text-sky-100' : 'text-slate-300 hover:bg-white/10 hover:text-slate-100'
            }`}
          >
            {n.label}
          </button>
        ))}
      </nav>

      {view === 'explorer' && (
        <>
      <label className="flex items-center gap-2 text-xs text-slate-400">
        Scenario
        <select
          value={scenarioId}
          onChange={(e) => setScenario(e.target.value)}
          className="h-8 max-w-64 rounded-md border border-white/10 bg-[#121a36] px-2 text-xs text-slate-100 outline-none focus:border-sky-400"
        >
          {scenarios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center gap-1.5">
        <button className={btn} onClick={prev} disabled={stepIndex <= 0} title="Previous step (←)">
          <PrevIcon /> Prev
        </button>
        {isPlaying ? (
          <button className={`${btn} border-amber-400/40 bg-amber-400/15 text-amber-200`} onClick={pause} title="Pause (Space)">
            <PauseIcon /> Pause
          </button>
        ) : (
          <button className={`${btn} border-sky-400/50 bg-sky-500/20 text-sky-100`} onClick={play} title="Play (Space)">
            <PlayIcon /> Play
          </button>
        )}
        <button className={btn} onClick={() => (stepIndex < 0 ? goToStep(0) : next())} title="Next step (→)">
          Next <NextIcon />
        </button>
        <button className={btn} onClick={reset} title="Reset scenario">
          <ResetIcon /> Reset
        </button>
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-400">
        Speed
        <input type="range" min={0.25} max={2.5} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-20" />
        <span className="w-9 tabular-nums text-slate-200">{speed.toFixed(2).replace(/\.?0+$/, '')}x</span>
      </label>

        </>
      )}
    </header>
  )
}
