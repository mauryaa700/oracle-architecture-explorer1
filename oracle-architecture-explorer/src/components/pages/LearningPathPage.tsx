import { useState } from 'react'
import { learningPath, PASS_SCORE } from '../../data/learningPath'
import { quizzes } from '../../data/quizzes'
import { scenarioById } from '../../data/scenarios'
import { useExplorerStore } from '../../store/useExplorerStore'
import { useProgressStore } from '../../store/useProgressStore'
import { PageShell } from './PageShell'

const LEVEL_COLOR = { beginner: '#35d07f', intermediate: '#4f9dff', advanced: '#b07cff' } as const

/** Beginner → Intermediate → Advanced, with progress saved in this browser. */
export function LearningPathPage() {
  const completed = useProgressStore((s) => s.completed)
  const quizBest = useProgressStore((s) => s.quizBest)
  const resetProgress = useProgressStore((s) => s.resetProgress)
  const [confirmReset, setConfirmReset] = useState(false)
  const openScenario = useExplorerStore((s) => s.openScenario)
  const setQuizOpen = useExplorerStore((s) => s.setQuizOpen)

  const all = learningPath.flatMap((l) => l.scenarioIds)
  const isMastered = (id: string) => !!completed[id] && (quizBest[id] ?? 0) >= PASS_SCORE
  const masteredCount = all.filter(isMastered).length
  const nextUp = all.find((id) => !isMastered(id))

  return (
    <PageShell
      title="Learning path"
      intro="Follow the scenarios in order, from how a connection is made to how Oracle survives a crash. A scenario is mastered when you have played it to the end and scored at least 4 out of 5 in its quiz. Your progress is saved in this browser."
    >
      <div className="mb-8 flex flex-wrap items-center gap-6 rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <div>
          <div className="text-4xl font-bold text-white">
            {masteredCount}
            <span className="text-xl text-slate-500"> / {all.length}</span>
          </div>
          <div className="text-xs text-slate-400">scenarios mastered</div>
        </div>
        <div className="h-3 min-w-40 flex-1 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-violet-400 transition-all" style={{ width: `${(masteredCount / all.length) * 100}%` }} />
        </div>
        {nextUp && (
          <button
            type="button"
            onClick={() => openScenario(nextUp, { play: true })}
            className="rounded-md bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
          >
            Continue: {scenarioById[nextUp].title.split(' (')[0]}
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {learningPath.map((level, li) => {
          const done = level.scenarioIds.filter(isMastered).length
          const color = LEVEL_COLOR[level.id]
          return (
            <section key={level.id} className="flex flex-col rounded-xl border border-white/10 bg-[#0d1530]/80 p-5">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color }}>
                  Level {li + 1}
                </span>
                <span className="text-xs text-slate-400">
                  {done}/{level.scenarioIds.length}
                </span>
              </div>
              <h3 className="text-xl font-semibold text-white">{level.title}</h3>
              <p className="mt-1 text-sm text-slate-400">{level.description}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full" style={{ width: `${(done / level.scenarioIds.length) * 100}%`, background: color }} />
              </div>
              <ol className="mt-4 space-y-2.5">
                {level.scenarioIds.map((id) => {
                  const sc = scenarioById[id]
                  const played = !!completed[id]
                  const best = quizBest[id]
                  const mastered = isMastered(id)
                  return (
                    <li key={id} className="rounded-lg border border-white/10 bg-black/20 p-3">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                            mastered ? 'text-slate-950' : 'border border-white/20 text-slate-500'
                          }`}
                          style={mastered ? { background: color } : undefined}
                          aria-label={mastered ? 'Mastered' : 'Not mastered yet'}
                        >
                          {mastered ? '✓' : ''}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-slate-100">{sc.title}</div>
                          <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-slate-500">
                            <span className={played ? 'text-emerald-300' : ''}>{played ? 'Played ✓' : 'Not played'}</span>
                            <span className={best !== undefined && best >= PASS_SCORE ? 'text-emerald-300' : ''}>
                              Quiz: {best !== undefined ? `${best}/${quizzes[id]?.length ?? 5}` : '—'}
                            </span>
                          </div>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              onClick={() => openScenario(id, { play: true })}
                              className="rounded border border-sky-400/40 px-2 py-0.5 text-[11px] text-sky-200 hover:bg-sky-400/15"
                            >
                              {played ? 'Replay' : 'Start'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                openScenario(id)
                                setQuizOpen(true)
                              }}
                              className="rounded border border-amber-400/40 px-2 py-0.5 text-[11px] text-amber-200 hover:bg-amber-400/15"
                            >
                              Quiz
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          )
        })}
      </div>

      <div className="mt-8 text-right">
        <button
          type="button"
          onClick={() => {
            if (!confirmReset) {
              setConfirmReset(true)
              return
            }
            resetProgress()
            setConfirmReset(false)
          }}
          onBlur={() => setConfirmReset(false)}
          className={`text-xs underline-offset-2 hover:underline ${confirmReset ? 'text-red-300' : 'text-slate-500 hover:text-slate-300'}`}
        >
          {confirmReset ? 'Click again to erase all progress' : 'Reset my progress'}
        </button>
      </div>
    </PageShell>
  )
}
