import { useEffect, useRef, useState, type ReactNode } from 'react'
import { componentById } from '../../data/components'
import { scenarioById } from '../../data/scenarios'
import { getActiveSteps, getCurrentStep, useExplorerStore } from '../../store/useExplorerStore'
import type { OracleComponent, Scenario, ScenarioStep } from '../../types'
import { ChevronIcon, CloseIcon } from './icons'
import { Playground } from './Playground'
import { QuizPanel } from './QuizPanel'
import { ResultTable } from './ResultTable'

const LAYER_LABEL = { client: 'Client layer', instance: 'Instance layer', storage: 'Storage layer' } as const
const FAMILY_BADGE: Record<OracleComponent['family'], string> = {
  memory: 'bg-blue-500/20 text-blue-300 border-blue-400/30',
  process: 'bg-orange-500/20 text-orange-300 border-orange-400/30',
  file: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
  client: 'bg-violet-500/20 text-violet-300 border-violet-400/30',
  container: 'bg-slate-500/20 text-slate-300 border-slate-400/30',
}
const FAMILY_LABEL: Record<OracleComponent['family'], string> = {
  memory: 'Memory',
  process: 'Process',
  file: 'File',
  client: 'Client',
  container: 'Structure',
}

/** Right-hand panel: scenario step explanation + details of the selected component. */
export function SidePanel() {
  const open = useExplorerStore((s) => s.panelOpen)
  const selectedId = useExplorerStore((s) => s.selectedId)
  const scenarioId = useExplorerStore((s) => s.scenarioId)
  const step = useExplorerStore((s) => getCurrentStep(s))
  const stepIndex = useExplorerStore((s) => s.stepIndex)
  const total = useExplorerStore((s) => getActiveSteps(s).length)
  const togglePanel = useExplorerStore((s) => s.togglePanel)
  const quizOpen = useExplorerStore((s) => s.quizOpen)
  const scenario = scenarioById[scenarioId]
  const component = selectedId ? componentById[selectedId] : null

  if (!open) {
    return (
      <button
        type="button"
        onClick={togglePanel}
        className="flex w-9 shrink-0 flex-col items-center gap-2 border-l border-white/10 bg-[#0a1024]/90 pt-3 text-slate-400 hover:text-white"
        title="Open panel"
        aria-label="Open details panel"
      >
        <ChevronIcon className="h-4 w-4 rotate-180" />
        <span className="text-[11px] tracking-widest [writing-mode:vertical-rl]">DETAILS</span>
      </button>
    )
  }

  return (
    <aside
      id="main-panel"
      tabIndex={-1}
      aria-label="Step explanation and component details"
      className="flex w-full shrink-0 flex-col border-t border-white/10 bg-[#0a1024]/92 outline-none backdrop-blur md:w-[30%] md:min-w-[320px] md:max-w-[520px] md:border-l md:border-t-0"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Details</span>
        <button
          type="button"
          onClick={togglePanel}
          className="hidden rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white md:block"
          title="Collapse panel"
          aria-label="Collapse details panel"
        >
          <ChevronIcon />
        </button>
      </div>
      <div className="scroll-thin flex-1 space-y-4 p-4 md:overflow-y-auto">
        <Playground />
        {quizOpen ? (
          <QuizPanel key={scenarioId} />
        ) : step ? (
          <StepCard scenario={scenario} step={step} index={stepIndex} total={total} />
        ) : (
          <ScenarioIntro scenario={scenario} />
        )}
        {component ? <ComponentDetails key={component.id} component={component} /> : <InspectHint />}
      </div>
    </aside>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{title}</h4>
      {children}
    </section>
  )
}

function SqlBox({ sql: example }: { sql: string }) {
  const custom = useExplorerStore((s) => s.customSql)
  const sql = custom ?? example
  return (
    <pre className="overflow-x-auto rounded-md border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-sky-200">
      <span className="text-slate-500">SQL&gt; </span>
      {sql}
    </pre>
  )
}

function ScenarioIntro({ scenario }: { scenario: Scenario }) {
  return (
    <div className="space-y-3 rounded-lg border border-sky-400/25 bg-sky-500/[0.07] p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">Scenario</div>
      <h2 className="text-lg font-semibold text-white">{scenario.title}</h2>
      <p className="text-sm leading-relaxed text-slate-300">{scenario.summary}</p>
      <SqlBox sql={scenario.sqlExample} />
      <p className="text-xs text-slate-400">
        Press <b className="text-slate-200">Play</b> (or Space) to watch it step by step, or use the switches under the 3D view to try the soft parse and
        cache hit branches.
      </p>
      <QuizButton />
    </div>
  )
}

function StepCard({ scenario, step, index, total }: { scenario: Scenario; step: ScenarioStep; index: number; total: number }) {
  return (
    <div className="space-y-3 rounded-lg border border-sky-400/40 bg-sky-500/[0.09] p-4 shadow-[0_0_24px_rgba(56,189,248,0.12)]">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
        Step {index + 1} of {total}
        {step.branchLabel && <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300">{step.branchLabel}</span>}
      </div>
      <h2 className="text-base font-semibold leading-snug text-white">{step.title}</h2>
      <p className="text-sm leading-relaxed text-slate-200">{step.explanation}</p>
      {step.notes && step.notes.length > 0 && (
        <ul className="space-y-1 text-xs text-slate-300">
          {step.notes.map((n) => (
            <li key={n} className="flex gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-400" />
              {n}
            </li>
          ))}
        </ul>
      )}
      {step.whyItMatters && (
        <div className="rounded-md border border-violet-400/30 bg-violet-500/[0.08] p-3">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-violet-300">Why this matters</div>
          <p className="text-[13px] leading-relaxed text-slate-200">{step.whyItMatters}</p>
        </div>
      )}
      <SqlBox sql={scenario.sqlExample} />
      {step.showResult && scenario.result && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">Result</div>
          <ResultTable data={scenario.result} />
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {step.highlight.map((id) => (
          <ComponentChip key={id} id={id} />
        ))}
      </div>
      {index === total - 1 && <QuizButton prominent />}
    </div>
  )
}

function QuizButton({ prominent = false }: { prominent?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => useExplorerStore.getState().setQuizOpen(true)}
      className={
        prominent
          ? 'w-full rounded-md bg-amber-400 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300'
          : 'rounded-md border border-amber-400/40 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-400/15'
      }
    >
      {prominent ? 'Scenario complete: take the 5-question quiz' : 'Take the quiz'}
    </button>
  )
}

function ComponentChip({ id }: { id: string }) {
  const c = componentById[id]
  if (!c) return null
  return (
    <button
      type="button"
      onClick={() => useExplorerStore.getState().select(id)}
      onMouseEnter={() => useExplorerStore.getState().setHovered(id)}
      onMouseLeave={() => useExplorerStore.getState().setHovered(null)}
      className="rounded-full border px-2 py-0.5 text-[11px] transition hover:brightness-125"
      style={{ borderColor: `${c.color}80`, color: c.color, background: `${c.color}14` }}
    >
      {c.name.replace(/ \(.*\)$/, '')}
    </button>
  )
}

function InspectHint() {
  return (
    <div className="rounded-lg border border-dashed border-white/15 p-4 text-sm text-slate-400">
      Click any component in the 3D view (or its label) to see what it does, what it contains, related init parameters and a common interview
      question.
    </div>
  )
}

function ComponentDetails({ component }: { component: OracleComponent }) {
  const [showAnswer, setShowAnswer] = useState(false)
  const select = useExplorerStore((s) => s.select)
  const ref = useRef<HTMLDivElement>(null)
  // Bring the details into view when a new component is selected.
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [])

  return (
    <div ref={ref} className="scroll-mt-4 space-y-4 rounded-lg border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${FAMILY_BADGE[component.family]}`}>
              {FAMILY_LABEL[component.family]}
            </span>
            <span className="rounded border border-white/10 px-1.5 py-0.5 text-[10px] uppercase text-slate-400">{LAYER_LABEL[component.layer]}</span>
          </div>
          <h3 className="text-lg font-semibold text-white" style={{ textShadow: `0 0 18px ${component.color}66` }}>
            {component.name}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => select(null)}
          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          title="Close (Esc)"
          aria-label="Close component details"
        >
          <CloseIcon />
        </button>
      </div>

      <Section title="Purpose">
        <p className="text-sm leading-relaxed text-slate-200">{component.description}</p>
      </Section>

      {component.details.length > 0 && (
        <Section title="What it contains / key facts">
          <ul className="space-y-1.5 text-sm text-slate-300">
            {component.details.map((d) => (
              <li key={d} className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full" style={{ background: component.color }} />
                {d}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {component.relatedIds.length > 0 && (
        <Section title="Interacts with">
          <div className="flex flex-wrap gap-1.5">
            {component.relatedIds.map((id) => (
              <ComponentChip key={id} id={id} />
            ))}
          </div>
        </Section>
      )}

      {component.parameters.length > 0 && (
        <Section title="Related init parameters">
          <div className="space-y-2">
            {component.parameters.map((p) => (
              <div key={p.name} className="rounded-md border border-white/10 bg-black/30 p-2.5">
                <div className="font-mono text-xs font-semibold text-amber-200">{p.name}</div>
                <div className="mt-0.5 text-xs text-slate-300">{p.description}</div>
                {p.example && <div className="mt-1 break-all font-mono text-[11px] text-slate-500">{p.example}</div>}
              </div>
            ))}
          </div>
        </Section>
      )}

      {component.interviewQuestion && (
        <div className="rounded-lg border border-amber-400/30 bg-amber-400/[0.07] p-3">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-amber-300">Common interview question</div>
          <p className="text-sm font-medium text-white">{component.interviewQuestion.question}</p>
          {showAnswer ? (
            <p className="mt-2 text-sm leading-relaxed text-slate-200">{component.interviewQuestion.answer}</p>
          ) : (
            <button
              type="button"
              onClick={() => setShowAnswer(true)}
              className="mt-2 rounded-md border border-amber-400/40 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-400/15"
            >
              Think first, then show answer
            </button>
          )}
        </div>
      )}
    </div>
  )
}
