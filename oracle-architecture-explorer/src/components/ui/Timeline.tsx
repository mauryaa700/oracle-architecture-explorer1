import { optionsUsedBy, scenarioById } from '../../data/scenarios'
import { getActiveSteps, useExplorerStore } from '../../store/useExplorerStore'
import { Toggle } from './Toggle'

/** Bottom bar: clickable step progress + simulation switches. */
export function Timeline() {
  const scenarioId = useExplorerStore((s) => s.scenarioId)
  const options = useExplorerStore((s) => s.options)
  const stepIndex = useExplorerStore((s) => s.stepIndex)
  const steps = getActiveSteps({ scenarioId, options })
  const { goToStep, setOption } = useExplorerStore.getState()
  const used = optionsUsedBy(scenarioById[scenarioId])

  return (
    <div className="border-t border-white/10 bg-[#0a1024]/90 px-4 py-2.5 backdrop-blur" role="region" aria-label="Scenario steps">
      <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300" aria-live="off">
          {stepIndex < 0 ? 'Press Play or click a step to begin' : `Step ${stepIndex + 1} of ${steps.length}`}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-5">
          {used.includes('sharedServer') && (
            <Toggle
              checked={options.sharedServer}
              onChange={(v) => setOption('sharedServer', v)}
              label="Shared Server mode (dispatchers)"
              title="On: dispatchers + shared server processes. Off: dedicated server process per connection."
            />
          )}
          {used.includes('archivelog') && (
            <Toggle
              checked={options.archivelog}
              onChange={(v) => setOption('archivelog', v)}
              label="ARCHIVELOG mode"
              title="On: ARCn archives filled redo groups. Off: NOARCHIVELOG, filled groups are simply overwritten."
            />
          )}
          {used.includes('softParse') && (
          <Toggle
            checked={options.softParse}
            onChange={(v) => setOption('softParse', v)}
            label="Simulate: statement already parsed (soft parse)"
            title="On: the cursor is found in the library cache. Off: hard parse."
          />
          )}
          {used.includes('cacheHit') && (
          <Toggle
            checked={options.cacheHit}
            onChange={(v) => setOption('cacheHit', v)}
            label="Simulate: block already in cache (cache hit)"
            title="On: skip the disk read. Off: the block is read from the data file."
          />
          )}
        </div>
      </div>
      <ol
        className="scroll-thin flex gap-1.5 overflow-x-auto pb-1 md:overflow-visible md:pb-0"
        aria-label="Steps: use the left and right arrow keys to move between steps"
        onKeyDown={(e) => {
          // Arrow keys move focus between step buttons.
          const buttons = Array.from(e.currentTarget.querySelectorAll('button'))
          const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
          if (i < 0) return
          let j = -1
          if (e.key === 'ArrowRight') j = Math.min(buttons.length - 1, i + 1)
          if (e.key === 'ArrowLeft') j = Math.max(0, i - 1)
          if (e.key === 'Home') j = 0
          if (e.key === 'End') j = buttons.length - 1
          if (j >= 0) {
            e.preventDefault()
            e.stopPropagation()
            buttons[j].focus()
            goToStep(j)
          }
        }}
      >
        {steps.map((step, i) => {
          const done = i < stepIndex
          const current = i === stepIndex
          return (
            <li key={step.id} className="min-w-[120px] flex-1 md:min-w-0">
              <button
                type="button"
                onClick={() => goToStep(i)}
                title={step.title}
                aria-label={`Step ${i + 1} of ${steps.length}${step.branchLabel ? ` (${step.branchLabel})` : ''}: ${step.title}`}
                aria-current={current ? 'step' : undefined}
                className={[
                  'group flex w-full flex-col gap-1 rounded-md border px-2 py-1.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-300',
                  current
                    ? 'border-sky-400 bg-sky-500/20 shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                    : done
                      ? 'border-sky-700/50 bg-sky-900/20 hover:bg-sky-800/30'
                      : 'border-white/10 bg-white/[0.03] hover:bg-white/10',
                ].join(' ')}
              >
                <div className={`h-1 rounded-full ${current ? 'bg-sky-400' : done ? 'bg-sky-700' : 'bg-slate-700'}`} />
                <div className="flex items-center gap-1.5">
                  <span className={`text-[10px] font-bold ${current ? 'text-sky-300' : 'text-slate-500'}`}>{i + 1}</span>
                  {step.branchLabel && (
                    <span className="rounded bg-amber-400/20 px-1 text-[9px] font-semibold uppercase text-amber-300">{step.branchLabel}</span>
                  )}
                </div>
                <span className={`truncate text-[11px] ${current ? 'text-white' : 'text-slate-400'}`}>{step.title}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
